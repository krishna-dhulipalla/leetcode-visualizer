import { test, expect } from "@playwright/test";
import { problems } from "../src/problems.js";
import { problemPath } from "../src/problemPaths.js";

const site = "https://krishna-dhulipalla.github.io/leetcode-visualizer/";
const button = (page, name) => page.getByRole("button", {name, exact: true});

test("sitemap matches the static pages and all lessons work without JS", async ({browser, request}) => {
  const response = await request.get("/sitemap.xml");
  expect(response.ok()).toBe(true);
  const text = await response.text();
  const page = await browser.newPage({javaScriptEnabled: false});
  await page.goto("/");
  const urls = await page.evaluate(xml => {
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    return [...doc.querySelectorAll("urlset > url > loc")].map(loc => loc.textContent);
  }, text);
  expect(urls).toEqual([site, ...problems.map(p => site + problemPath(p))]);
  expect(new Set(urls).size).toEqual(21);
  expect(await page.locator("nav a").evaluateAll(links => links.map(link => link.getAttribute("href"))))
    .toEqual(problems.map(problemPath));
  const titles = new Set(), descriptions = new Set();
  for (const p of [null, ...problems]) {
    const path = p ? problemPath(p) : "";
    const response = await page.goto("/" + path);
    expect(response.status()).toBe(200);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", site + path);
    await expect(page.locator("h1")).toHaveText(p?.title ?? "LeetCode Visualizer");
    const markup = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
    const [app, lesson] = markup["@graph"];
    expect(app["@type"]).toBe("WebApplication");
    expect(app.offers.price).toBe(0);
    expect(app.isAccessibleForFree).toBe(true);
    expect(lesson.url).toBe(site + path);
    expect(lesson.name).toBe(await page.title());
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", lesson.description);
    titles.add(lesson.name);
    descriptions.add(lesson.description);
    if (p) {
      expect(lesson.teaches).toBe(p.topic);
      expect(await page.locator("pre code").textContent()).toBe(p.code);
      await expect(page.locator("main")).toContainText(p.hint);
    }
  }
  expect(titles.size).toBe(21);
  expect(descriptions.size).toBe(21);
  await page.close();
});

test("direct lesson URL wins over saved selection, including back, forward and reload", async ({page}) => {
  await page.goto("/problems/two-sum/");
  await expect(page.getByRole("heading", {level:1})).toHaveText("1. Two Sum");
  await page.getByRole("link", {name:"704. Binary Search"}).click();
  await expect(page).toHaveURL(/\/problems\/binary-search\/$/);
  await page.reload();
  await expect(page.getByLabel("Python solution code")).toHaveValue(/def search/);
  await page.goBack();
  await expect(page.getByLabel("Python solution code")).toHaveValue(/def twoSum/);
  await page.goForward();
  await expect(page.getByLabel("Python solution code")).toHaveValue(/def search/);
});

test("sharing a trace replays its built-in case without replacing recipient drafts", async ({page, context}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/problems/binary-search/");
  await button(page, "Case 3").click();
  await button(page, "Run case").click();
  await expect(page.getByRole("status")).toContainText("Pass");
  await button(page, "Raw").click();
  await page.getByTitle("Next step").click();
  await button(page, "Share").click();
  const link = await page.getByLabel("Visualization link").inputValue();
  expect(link).toContain("/problems/binary-search/#example=3&event=2&mode=raw");
  await button(page, "Copy link").click();
  await expect(page.getByText("Link copied")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(link);
  await button(page, "Close sharing").click();
  await page.getByLabel("Python solution code").fill("# private code");
  await page.goto(link);
  await expect(page.getByRole("status")).toContainText("Pass");
  await expect(page.getByLabel("Trace step")).toHaveValue("1");
  await expect(page.locator(".case-tabs [aria-pressed=true]")).toContainText("Case 3");
  await page.getByRole("link", {name:"Open my draft"}).click();
  await expect(page.getByLabel("Python solution code")).toHaveValue("# private code");
});

test("sharing edits requires opt-in, preserves Unicode and never executes a snippet on open", async ({page}) => {
  await page.setViewportSize({width: 320, height: 844});
  await page.goto("/problems/two-sum/");
  await page.getByLabel("My notes").fill("PRIVATE-NOTES");
  const code = 'def f(s):\n    print("manual only")\n    return s';
  await page.getByLabel("Python solution code").fill(code);
  await page.getByLabel("Testcase input").fill('"π + #&"');
  await page.getByLabel("Expected output").fill('"π + #&"');
  await button(page, "Share").click();
  const field = page.getByLabel("Visualization link");
  expect(await field.inputValue()).toMatch(/#example=1$/);
  const include = page.getByLabel("Include my Python code");
  await expect(include).toBeVisible();
  await include.check();
  const link = await field.inputValue();
  expect(link).not.toContain("PRIVATE-NOTES");
  const friend = await page.context().newPage();
  await friend.setViewportSize(page.viewportSize());
  await friend.goto(link + "&event=1");
  await expect(friend.getByText(/Shared code/)).toBeVisible();
  await expect(friend.getByLabel("Python solution code")).toHaveValue(code);
  await expect(friend.getByLabel("Testcase input")).toHaveValue('"π + #&"');
  await expect(friend.getByRole("status")).toContainText("Run this case");
  expect(await friend.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  friend.once("dialog", dialog => dialog.accept());
  await button(friend, "Run case").click();
  await expect(friend.getByRole("status")).toContainText("Pass");
  await friend.close();
});
