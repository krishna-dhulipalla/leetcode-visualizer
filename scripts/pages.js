import { problems } from "../src/problems.js";
import { problemPath } from "../src/problemPaths.js";

const site = "https://krishna-dhulipalla.github.io/leetcode-visualizer/";
const name = "LeetCode Visualizer";
const home = [
  "LeetCode Visualizer | Free Step-by-Step Python Debugger",
  "Practice 20 LeetCode problems in your browser. Step through Python, watch variables and recursion, test your own solutions and share a visualization for free."
];

const lessons = {
  "two-sum": [
    "Two Sum Python Visualizer | LeetCode 1",
    "Trace the Two Sum hash map in Python. Watch each complement lookup and see why checking before inserting handles duplicate values correctly."
  ],
  "two-sum-ii": [
    "Two Sum II Visualizer | Two Pointers in Python",
    "Move two pointers through a sorted array, compare each sum with the target and trace how the Python solution returns the two 1-based indices."
  ],
  "binary-search": [
    "Binary Search Step by Step | Python Visualizer",
    "Step through LeetCode 704 in Python. Track the left, middle and right indices and see when to discard half the array or return -1."
  ],
  "linked-list-cycle": [
    "Linked List Cycle Animation | Slow and Fast Pointers",
    "Play the Python solution to LeetCode 141. Follow slow and fast pointers through a cycle and try a list with repeated values but no cycle."
  ],
  koko: [
    "Koko Eating Bananas | Binary Search Visualizer",
    "Find Koko’s minimum eating speed by tracing a binary search in Python. Watch the hours for each pile and see which speeds meet the deadline."
  ],
  "valid-parentheses": [
    "Valid Parentheses | Python Stack Visualizer",
    "Watch brackets enter and leave a stack in Python. See why a crossed pair fails even when the counts match, and test your own strings."
  ],
  "merge-intervals": [
    "Merge Intervals Step by Step | Python Visualizer",
    "Sort intervals and watch the merged list change. Explore overlapping ranges, touching endpoints and a range fully contained in another."
  ],
  "max-subarray": [
    "Maximum Subarray | Kadane’s Algorithm Visualizer",
    "Trace Kadane’s algorithm in Python. Compare the running sum with the best sum and see when to start a new subarray, including on all-negative input."
  ],
  "climbing-stairs": [
    "Climbing Stairs | Python Dynamic Programming Visualizer",
    "Follow the Python DP table for LeetCode 70. See how the last two step counts combine, then try a different staircase height."
  ],
  "house-robber": [
    "House Robber | Dynamic Programming in Python",
    "Step through the House Robber DP table. Compare taking and skipping each house, and watch how the solution avoids choosing adjacent values."
  ],
  "longest-substring": [
    "Longest Substring Without Repeating Characters | Sliding Window",
    "Visualize the sliding window in Python. Watch the left pointer move and the set change as repeated characters enter the substring."
  ],
  "diameter-tree": [
    "Diameter of Binary Tree | Python Recursion Visualizer",
    "Step into each recursive call, track subtree heights and see how the longest path through a node differs from the height it returns."
  ],
  "number-islands": [
    "Number of Islands | Interactive Grid DFS Visualizer",
    "Watch depth-first search mark visited cells in a grid. Trace the recursive Python calls and see why diagonally connected land counts separately."
  ],
  "move-zeroes": [
    "Move Zeroes Visualizer | In-Place Python Solution",
    "Follow the read and write pointers in Python, watch swaps preserve the order of nonzero values and check the modified array after the function runs."
  ],
  "reverse-linked-list": [
    "Reverse Linked List | Python Pointer Animation",
    "Watch a Python loop reverse one link at a time. Follow the previous, current and next nodes and see why the next node must be saved before each update."
  ],
  "min-stack": [
    "Min Stack Visualizer | Python Class Operations",
    "Trace push, pop, top and getMin in a Python Min Stack. Inspect the stored pairs and see how removing an element restores the previous minimum."
  ],
  subsets: [
    "Subsets | Python Backtracking Visualizer",
    "Watch Python build the power set. Step through recursive calls, compare the current path with saved subsets and see how backtracking undoes each choice."
  ],
  "first-bad-version": [
    "First Bad Version | Binary Search Step by Step",
    "Try a simulated isBadVersion API in Python and trace how binary search narrows the version range while keeping the first possible failure."
  ],
  "coin-change": [
    "Coin Change | Python DP Table Visualizer",
    "Build the minimum coin count for each amount in Python. Step through DP updates and test a target that cannot be reached with the available coins."
  ],
  "daily-temperatures": [
    "Daily Temperatures | Monotonic Stack Visualizer",
    "Trace a monotonic stack of indices in Python. Watch the waiting times update as warmer days arrive and test what happens with equal temperatures."
  ]
};

const escapeHtml = value => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const pathOf = problem => problem ? problemPath(problem) : "";
const urlOf = problem => site + pathOf(problem);
const pages = [null, ...problems];

function structuredData(problem, title, description) {
  const url = urlOf(problem);
  const app = {
    "@type": "WebApplication", "@id": site + "#app", name, url: site,
    description: home[1], applicationCategory: "EducationalApplication",
    operatingSystem: "Any", browserRequirements: "JavaScript and WebAssembly",
    isAccessibleForFree: true, offers: { "@type": "Offer", price: 0, priceCurrency: "USD" }
  };
  const page = {
    "@id": url + "#page", url, name: title, description, inLanguage: "en",
    isAccessibleForFree: true, mainEntity: { "@id": app["@id"] },
    ...(problem ? {
      "@type": ["WebPage", "LearningResource"], learningResourceType: "Interactive example",
      teaches: problem.topic, about: problem.title, isPartOf: { "@id": site + "#page" }
    } : {
      "@type": "CollectionPage",
      hasPart: problems.map(p => ({ "@type": "LearningResource", "@id": urlOf(p) + "#page", url: urlOf(p), name: p.title }))
    })
  };
  return JSON.stringify({ "@context": "https://schema.org", "@graph": [app, page] }).replaceAll("<", "\\u003c");
}

function staticContent(problem) {
  const links = problems.map(p =>
    `<li><a href="${problemPath(p)}">${escapeHtml(p.title)}</a> · ${escapeHtml(p.topic)}</li>`
  ).join("\n");
  const intro = problem ? `
    <a href="./">All Python visualizations</a>
    <h1>${escapeHtml(problem.title)}</h1>
    <p>${escapeHtml(problem.goal)}</p>
    <h2>${escapeHtml(problem.topic)} in Python</h2>
    <p>${escapeHtml(problem.question)} ${escapeHtml(problem.hint)}</p>
    <p>Time <code>${escapeHtml(problem.time)}</code> · Extra space <code>${escapeHtml(problem.space)}</code></p>
    <h2>Example input</h2><pre>${escapeHtml(problem.cases[0].testcase)}</pre>
    <h2>Expected output</h2><pre>${escapeHtml(problem.cases[0].expectedOutput)}</pre>
    <h2>Python solution</h2><pre><code>${escapeHtml(problem.code)}</code></pre>` : `
    <h1>LeetCode Visualizer</h1><p>${home[1]}</p>`;
  return `<main class="static-lesson">${intro}
    <p>Enable JavaScript to run the free interactive Python visualizer.</p>
    <nav aria-label="Problem directory"><h2>Explore Python visualizations</h2><ul>${links}</ul></nav>
  </main>`;
}

export function renderPage(template, problem) {
  const [title, description] = problem ? lessons[problem.id] : home;
  const url = urlOf(problem);
  // All Vite assets, navigation links and the worker's runtime share the project root.
  const base = problem ? "../../" : "./";
  return template.replace("<!-- metadata -->", () => `<base href="${base}">
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}">
    <link rel="canonical" href="${url}">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="${name}">
    <meta property="og:url" content="${url}">
    <meta property="og:title" content="${escapeHtml(title)}">
    <meta property="og:description" content="${escapeHtml(description)}">
    <script type="application/ld+json">${structuredData(problem, title, description)}</script>`)
    .replace('<div id="root"></div>', () =>
      `<div id="root" data-problem="${problem?.id ?? ""}">${staticContent(problem)}</div>`);
}

export function sitemap() {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map(p => `  <url><loc>${escapeHtml(urlOf(p))}</loc></url>`).join("\n")}
</urlset>
`;
}

export function lessonPages() {
  return {
    name: "lesson-pages",
    enforce: "post",
    transformIndexHtml(html, context) {
      if (!context.server) return html;
      const path = new URL(context.originalUrl || context.path, site).pathname;
      const problem = problems.find(p => path === "/" + problemPath(p) || path === "/" + problemPath(p) + "index.html");
      return renderPage(html, problem);
    },
    generateBundle(_, bundle) {
      const template = bundle["index.html"]?.source;
      if (!template?.includes("<!-- metadata -->") || !template.includes('<div id="root"></div>')) {
        this.error("Missing HTML template for static lesson pages");
      }
      bundle["index.html"].source = renderPage(template, null);
      for (const problem of problems) {
        this.emitFile({ type: "asset", fileName: problemPath(problem) + "index.html", source: renderPage(template, problem) });
      }
      this.emitFile({ type: "asset", fileName: "sitemap.xml", source: sitemap() });
    }
  };
}
