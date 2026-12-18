# LeetCode Solution Visualizer

Practice Python problems and watch your code execute in the browser. The library includes 20 problems, each with a starter, an editable example, three test cases, a hint and complexity notes.

[Open the free visualizer](https://krishna-dhulipalla.github.io/leetcode-visualizer/) or jump into a lesson.

- [Two Sum Python Visualizer](https://krishna-dhulipalla.github.io/leetcode-visualizer/problems/two-sum/)
- [Binary Search Step by Step](https://krishna-dhulipalla.github.io/leetcode-visualizer/problems/binary-search/)
- [Linked List Cycle Animation](https://krishna-dhulipalla.github.io/leetcode-visualizer/problems/linked-list-cycle/)

![Two Sum II traced with a watch on the right pointer](assets/hero.png)

## Try a problem

1. Open the problem picker in the top bar. Filter by topic, number, difficulty or review status. Choose **My own solution** to use the scratchpad.
2. Open **Practice** to start with a function signature. **Example** has a separate draft. Both modes use the same test cases and run settings.
3. Choose **Run case** or **Run all**. A batch opens the first error or mismatch. Select any completed case to explore its trace.
4. Use **Trace** to play or step. Click line numbers to pause playback at those lines. Watch a variable and jump between changes. Use **Events** to search by line, function or changed variable. **Console** shows print output.
5. In **Guide**, record your own explanation and mark the problem reviewed when you feel confident.

The app saves drafts, cases, settings, notes, theme and review status to this browser's local storage. Clearing site data removes them. Traces live in memory. **Clear traces** keeps your work. **Restore** replaces the active editor draft, test cases and run settings after confirmation.

## Share a visualization

Run a built-in example, pause at a step and choose **Share** → **Copy link**. Opening the link replays the example at that step. You can also share an example before running it.

For edits or the scratchpad, select **Include my Python code and current test case** to share your version. Anyone with the link can read the code, input, expected output and run settings. Remove private information first. Notes and other cases stay local. The link opens a temporary copy and asks before running shared code. Choose **Open my draft** to return to your saved work.

## Inputs and checking

Use Python or JSON literals. Quote strings, and separate arguments with commas or newlines. These two examples call the same solution.

```text
numbers = [2, 7, 11, 15], target = 9
```

```text
[2, 7, 11, 15]
9
```

- **Entry point** defaults to the first public method defined in `Solution`, then the first public top-level function. Enter a name such as `search` or `Solution.search` to override it.
- **Check parameter** in Run settings checks an argument after the call. For Move Zeroes, use `nums`. Leave it blank to check the return value.
- **Ignore outer list order** accepts reordering while preserving duplicates and the order inside each nested list. By default, lists are compared in order. Expected output is optional. A case marked **Ran** has no expected value and is excluded from the pass count.
- **Trees and lists** accept arrays for `TreeNode` and `ListNode`. Use level order with `null` for missing children. For a cycle, set `pos` to the index reached by the tail, or -1 for no cycle.
- **Interactive puzzles** can supply `n = 7, bad = 4` for `isBadVersion` or `n = 10, pick = 6` for `guess`.
- **Design problems** take two arrays, one for operations and one for arguments. Leave the entry point blank. The first operation creates the object.

```text
["MinStack", "push", "push", "getMin", "pop", "top"]
[[], [3], [-2], [], [], []]
```

The expected output for this example is `[null, null, null, -2, null, 3]`.

## Reading a trace

**Updates** emphasizes state changes and the lines that caused them. **Flow** includes control flow. **Raw** highlights the next line Python is about to execute, plus return events. The stack shows the active invocation. Changes are compared within the same call, including during recursion. Select a visual to inspect two pointers, sliding windows, trees, linked lists, graphs, grid DFS or DP tables. Grid DFS uses `grid`, `seen` and coordinates `r` and `c`.

| Shortcut | Action |
| --- | --- |
| Ctrl / Cmd + Enter | Run one case |
| Ctrl / Cmd + Shift + Enter | Run all cases |
| Left / Right arrow outside an input | Step back or forward in Trace |
| Escape | Stop the active run |

## Running locally

Use Node.js 22.12+ and npm. Python 3.12 or 3.13 is needed for the test suite. The app itself uses the Pyodide runtime bundled from npm. The browser loads it from the same site when you first run code.

```sh
npm ci
npm run dev
```

Run the checks and test the production build with Chromium.

```sh
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

The Vite build copies the pinned runtime into the static site in `dist/`. For GitHub Pages, choose **GitHub Actions** as the deployment source. The Pages workflow publishes pushes to `main` or `master`. Pull requests run checks without publishing.

The build also generates a static HTML page for each problem and a [sitemap](https://krishna-dhulipalla.github.io/leetcode-visualizer/sitemap.xml). Add titles and descriptions for new problems in `scripts/pages.js`. If you host a fork, update the public site URL there and in `tests/pages.spec.js`. Shared examples use URL fragments and stay out of the sitemap.

## Limits

Use small, trusted Python examples. Code runs in a local Web Worker with a limited import list. The worker keeps the editor responsive and supports cancellation. It is not a security sandbox. Each case uses a fresh solution namespace. The checker is for practice and does not reproduce every LeetCode judge rule or interactive API.

You can save up to ten cases per problem. Each case allows 800 traced lines, 4 MB of snapshot data, 100,000 characters of console output and eight seconds of execution after runtime startup. Large structures can be abbreviated in the visualization. Output comparison uses the full value. Ordinary runtime errors keep earlier events and console output. Stopping the worker or hitting the wall-clock timeout discards the unfinished case.
