import { test, expect } from "@playwright/test";

const button = (page, name) => page.getByRole("button", { name, exact: true });
const run = page => button(page, "Run case").click();
const editor = page => page.getByLabel("Python solution code");

async function choose(page, name) {
  await button(page, "Open problem library").click();
  await page.getByLabel("Search problems").fill(name);
  await page.locator(".catalog button").first().click();
}

test.beforeEach(async ({page}) => {
  await page.goto("/");
});

test("grades all cases, pauses, watches a variable and jumps to an exact raw event", async ({page}) => {
  await button(page, "Breakpoint on line 5").click();
  await button(page, "Run all (3)").click();
  await expect(page.getByRole("status")).toContainText("3/3 passed");
  await page.getByTitle("Play", {exact:true}).click();
  await expect(page.locator(".active-line")).toHaveText("5");
  await expect(page.getByTitle("Play", {exact:true})).toBeVisible();
  await page.getByLabel("Watch variable").selectOption("r");
  await button(page, "Next change →").click();
  await expect(page.locator(".watch code")).toHaveText("2");
  await button(page, "Events").click();
  await page.locator(".log-row").nth(2).click();
  await expect(page.getByLabel("Trace step")).toHaveValue("2");
  await expect(page.locator(".mode-group .selected")).toHaveText("Raw");
  await page.getByLabel("Expected output").fill("[4,5]");
  await expect(page.locator(".timeline")).toHaveCount(0);
  await run(page);
  await expect(page.getByRole("status")).toContainText("Fail");
  await expect(page.getByRole("status")).toContainText("[1, 2]");
});

test("keeps separate drafts, notes and cases after a reload or a problem switch", async ({page}) => {
  await button(page, "Practice").click();
  await editor(page).fill("def test(x): return x");
  await button(page, "+ Add case").click();
  await page.getByLabel("Testcase input").fill("11");
  await page.getByLabel("My notes").fill("Look for the invariant");
  await button(page, "Mark reviewed").click();
  await button(page, "Example").click();
  await expect(editor(page)).toHaveValue(/class Solution/);
  await button(page, "Practice").click();
  await choose(page, "Min stack");
  await button(page, "Run all (3)").click();
  await expect(page.getByRole("status")).toContainText("3/3 passed");
  await choose(page, "167");
  await page.reload();
  await expect(editor(page)).toHaveValue("def test(x): return x");
  await expect(page.getByLabel("Testcase input")).toHaveValue("11");
  await expect(page.getByLabel("My notes")).toHaveValue("Look for the invariant");
  await expect(button(page, "✓ Reviewed")).toBeVisible();
});

test("stops a busy worker, restarts it and preserves stdout and error lines", async ({page}) => {
  await editor(page).fill("def f(numbers, target): return target");
  await run(page);
  await expect(page.getByRole("status")).toContainText("Fail");
  await editor(page).fill("while True: pass");
  await run(page);
  await button(page, "■ Stop run").click();
  await editor(page).fill("def f(numbers, target):\n    print('before failure')\n    return 1/0");
  await run(page);
  await expect(page.getByRole("status")).toContainText("ZeroDivisionError");
  await expect(page.locator(".error-line")).toHaveText("3");
  await page.locator(".workspace-tabs button").filter({hasText:"Console"}).click();
  await expect(page.locator(".console")).toContainText("before failure");
});

test("draws the active node in a tree with duplicate values and tracks linked pointers", async ({page}) => {
  await choose(page, "543");
  await page.getByLabel("Testcase input").fill("root = [4,4,4]");
  await run(page);
  await expect(page.locator(".tree-render circle")).toHaveCount(3);
  await button(page, "Events").click();
  await page.locator(".log-row").filter({hasText:"dfs · if not node"}).nth(1).click();
  await expect(page.locator(".tree-node-active")).toHaveCount(1);
  await choose(page, "141");
  await run(page);
  await expect(page.getByRole("status")).toContainText("Pass");
  await page.getByTitle("Next step").click();
  await page.getByTitle("Next step").click();
  await expect(page.locator(".pointer-tags")).toContainText(["headslowfast"]);
});

test("mobile in-place checks and edits do not overflow or display an older run", async ({page}) => {
  await page.setViewportSize({width:390, height:844});
  await choose(page, "283");
  await button(page, "Run all (3)").click();
  await expect(page.getByRole("status")).toContainText("3/3 passed");
  await expect(page.getByRole("status")).toContainText("[1, 3, 12, 0, 0]");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await run(page);
  await editor(page).fill("def f(x): return 1");
  await expect(page.locator(".outcome")).toHaveText("Run this case to step through your code.");
  await expect(page.locator(".active-line")).toHaveCount(0);
});
