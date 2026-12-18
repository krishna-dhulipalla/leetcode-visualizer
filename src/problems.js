const DEFAULT_CODE = `from typing import List

class Solution:
    def minEatingSpeed(self, piles: List[int], h: int) -> int:
        left, right = 1, max(piles)
        ans = right

        while left <= right:
            mid = (left + right) // 2
            totalTime = 0
            for pile in piles:
                totalTime += (pile + mid - 1) // mid
            if totalTime <= h:
                ans = mid
                right = mid - 1
            else:
                left = mid + 1

        return ans
`;

const DEFAULT_TESTCASE = `piles = [3,6,7,11]
h = 8`;

const DEFAULT_EXPECTED_OUTPUT = "4";

const examples = [
  {
    id: "koko",
    title: "875. Koko Eating Bananas",
    visualType: "default",
    code: DEFAULT_CODE,
    testcase: DEFAULT_TESTCASE,
    expectedOutput: DEFAULT_EXPECTED_OUTPUT
  },
  {
    id: "two-sum-ii",
    title: "167. Two Sum II",
    visualType: "pointers",
    code: `class Solution:
    def twoSum(self, numbers, target):
        l, r = 0, len(numbers) - 1
        while l < r:
            total = numbers[l] + numbers[r]
            if total == target:
                return [l + 1, r + 1]
            if total < target:
                l += 1
            else:
                r -= 1
        return []
`,
    testcase: `numbers = [2,7,11,15]
target = 9`,
    expectedOutput: "[1, 2]"
  },
  {
    id: "valid-parentheses",
    title: "20. Valid Parentheses",
    visualType: "default",
    code: `class Solution:
    def isValid(self, s: str) -> bool:
        pairs = {")": "(", "}": "{", "]": "["}
        stack = []
        for char in s:
            if char in pairs.values():
                stack.append(char)
            elif not stack or stack[-1] != pairs[char]:
                return False
            else:
                stack.pop()
        return not stack
`,
    testcase: `s = "({[]})"`,
    expectedOutput: "true"
  },
  {
    id: "merge-intervals",
    title: "56. Merge Intervals",
    visualType: "default",
    code: `class Solution:
    def merge(self, intervals):
        intervals.sort()
        merged = []
        for start, end in intervals:
            if not merged or merged[-1][1] < start:
                merged.append([start, end])
            else:
                merged[-1][1] = max(merged[-1][1], end)
        return merged
`,
    testcase: `intervals = [[1,3],[2,6],[8,10],[15,18]]`,
    expectedOutput: "[[1, 6], [8, 10], [15, 18]]"
  },
  {
    id: "binary-search",
    title: "704. Binary Search",
    visualType: "pointers",
    code: `class Solution:
    def search(self, nums, target):
        l, r = 0, len(nums) - 1
        while l <= r:
            mid = (l + r) // 2
            if nums[mid] == target:
                return mid
            if nums[mid] < target:
                l = mid + 1
            else:
                r = mid - 1
        return -1
`,
    testcase: `nums = [-1,0,3,5,9,12]
target = 9`,
    expectedOutput: "4"
  },
  {
    id: "max-subarray",
    title: "53. Maximum Subarray",
    visualType: "default",
    code: `class Solution:
    def maxSubArray(self, nums):
        best = nums[0]
        cur = 0
        for num in nums:
            cur = max(num, cur + num)
            best = max(best, cur)
        return best
`,
    testcase: `nums = [-2,1,-3,4,-1,2,1,-5,4]`,
    expectedOutput: "6"
  },
  {
    id: "climbing-stairs",
    title: "70. Climbing Stairs",
    visualType: "dp",
    code: `class Solution:
    def climbStairs(self, n: int) -> int:
        dp = [[0] for _ in range(n + 1)]
        dp[0][0] = 1
        if n:
            dp[1][0] = 1
        for i in range(2, n + 1):
            dp[i][0] = dp[i - 1][0] + dp[i - 2][0]
        return dp[n][0]
`,
    testcase: `n = 5`,
    expectedOutput: "8"
  },
  {
    id: "house-robber",
    title: "198. House Robber",
    visualType: "dp",
    code: `class Solution:
    def rob(self, nums):
        dp = [[0] for _ in range(len(nums) + 1)]
        for i in range(1, len(nums) + 1):
            dp[i][0] = max(dp[i - 1][0], (dp[i - 2][0] if i > 1 else 0) + nums[i - 1])
        return dp[len(nums)][0]
`,
    testcase: `nums = [2,7,9,3,1]`,
    expectedOutput: "12"
  },
  {
    id: "longest-substring",
    title: "3. Longest Substring",
    visualType: "window",
    code: `class Solution:
    def lengthOfLongestSubstring(self, s: str) -> int:
        seen = set()
        left = 0
        best = 0
        for right, char in enumerate(s):
            while char in seen:
                seen.remove(s[left])
                left += 1
            seen.add(char)
            best = max(best, right - left + 1)
        return best
`,
    testcase: `s = "abcabcbb"`,
    expectedOutput: "3"
  },
  {
    id: "diameter-tree",
    title: "543. Diameter of Binary Tree",
    visualType: "tree",
    code: `class Solution:
    def diameterOfBinaryTree(self, root: Optional[TreeNode]) -> int:
        ans = 0

        def dfs(node):
            nonlocal ans
            if not node:
                return 0
            left = dfs(node.left)
            right = dfs(node.right)
            ans = max(ans, left + right)
            return 1 + max(left, right)

        dfs(root)
        return ans
`,
    testcase: `root = [1,null,2,3,4,5]`,
    expectedOutput: "3"
  },
  {
    id: "linked-list-cycle",
    title: "141. Linked List Cycle",
    visualType: "linked",
    code: `class Solution:
    def hasCycle(self, head: Optional[ListNode]) -> bool:
        slow = head
        fast = head
        while fast and fast.next:
            slow = slow.next
            fast = fast.next.next
            if slow is fast:
                return True
        return False
`,
    testcase: `head = [3,2,0,-4]
pos = 1`,
    expectedOutput: "true"
  },
  {
    id: "number-islands",
    title: "200. Number of Islands",
    visualType: "grid",
    code: `class Solution:
    def numIslands(self, grid) -> int:
        if not grid:
            return 0
        rows, cols = len(grid), len(grid[0])
        seen = set()
        islands = 0

        def dfs(r, c):
            if r < 0 or c < 0 or r == rows or c == cols:
                return
            if grid[r][c] == "0" or (r, c) in seen:
                return
            seen.add((r, c))
            dfs(r + 1, c)
            dfs(r - 1, c)
            dfs(r, c + 1)
            dfs(r, c - 1)

        for r in range(rows):
            for c in range(cols):
                if grid[r][c] == "1" and (r, c) not in seen:
                    islands += 1
                    dfs(r, c)
        return islands
`,
    testcase: `grid = [["1","1","0"],["0","1","0"],["1","0","1"]]`,
    expectedOutput: "3"
  },
  {
    id: "two-sum", title: "1. Two Sum",
    code: `class Solution:
    def twoSum(self, nums, target):
        seen = {}
        for i, num in enumerate(nums):
            complement = target - num
            if complement in seen:
                return [seen[complement], i]
            seen[num] = i
        return []
`,
    testcase: "nums = [3, 2, 4], target = 6", expectedOutput: "[1,2]"
  },
  {
    id: "move-zeroes", title: "283. Move Zeroes", visualType: "pointers", compareArg: "nums",
    code: `class Solution:
    def moveZeroes(self, nums):
        write = 0
        for read in range(len(nums)):
            if nums[read] != 0:
                nums[write], nums[read] = nums[read], nums[write]
                write += 1
`,
    testcase: "nums = [0,1,0,3,12]", expectedOutput: "[1,3,12,0,0]"
  },
  {
    id: "reverse-linked-list", title: "206. Reverse Linked List", visualType: "linked",
    code: `class Solution:
    def reverseList(self, head: Optional[ListNode]) -> Optional[ListNode]:
        prev = None
        while head:
            following = head.next
            head.next = prev
            prev = head
            head = following
        return prev
`,
    testcase: "head = [1,2,3,4]", expectedOutput: "[4,3,2,1]"
  },
  {
    id: "min-stack", title: "155. Min Stack",
    code: `class MinStack:
    def __init__(self):
        self.stack = []

    def push(self, val):
        minimum = min(val, self.getMin()) if self.stack else val
        self.stack.append((val, minimum))

    def pop(self):
        self.stack.pop()

    def top(self):
        return self.stack[-1][0]

    def getMin(self):
        return self.stack[-1][1]
`,
    testcase: '["MinStack","push","push","getMin","pop","top"]\n[[],[3],[-2],[],[],[]]',
    expectedOutput: "[null,null,null,-2,null,3]",
    starter: `class MinStack:
    def __init__(self):
        pass

    def push(self, val):
        pass

    def pop(self):
        pass

    def top(self):
        pass

    def getMin(self):
        pass
`
  },
  {
    id: "subsets", unordered: true, title: "78. Subsets",
    code: `class Solution:
    def subsets(self, nums):
        result, path = [], []

        def search(start):
            result.append(path.copy())
            for i in range(start, len(nums)):
                path.append(nums[i])
                search(i + 1)
                path.pop()

        search(0)
        return result
`,
    testcase: "nums = [1,2,3]", expectedOutput: "[[],[1],[1,2],[1,2,3],[1,3],[2],[2,3],[3]]"
  },
  {
    id: "first-bad-version", title: "278. First Bad Version",
    code: `class Solution:
    def firstBadVersion(self, n):
        left, right = 1, n
        while left < right:
            mid = (left + right) // 2
            if isBadVersion(mid):
                right = mid
            else:
                left = mid + 1
        return left
`,
    testcase: "n = 7, bad = 4", expectedOutput: "4"
  },
  {
    id: "coin-change", title: "322. Coin Change", visualType: "dp",
    code: `class Solution:
    def coinChange(self, coins, amount):
        dp = [0] + [amount + 1] * amount
        for i in range(1, amount + 1):
            for coin in coins:
                if coin <= i:
                    dp[i] = min(dp[i], 1 + dp[i - coin])
        return dp[amount] if dp[amount] <= amount else -1
`,
    testcase: "coins = [1,2,5], amount = 11", expectedOutput: "3"
  },
  {
    id: "daily-temperatures", title: "739. Daily Temperatures",
    code: `class Solution:
    def dailyTemperatures(self, temperatures):
        stack = []
        waits = [0] * len(temperatures)
        for i, temp in enumerate(temperatures):
            while stack and temp > temperatures[stack[-1]]:
                day = stack.pop()
                waits[day] = i - day
            stack.append(i)
        return waits
`,
    testcase: "[73,74,75,71,69,72,76,73]", expectedOutput: "[1,1,4,2,1,1,0,0]"
  }
];

// Each walkthrough has a prediction prompt, a hint, and two more test cases.
const lessons = {
  "two-sum-ii": [
    "Two pointers", "Medium", "Find two entries in a sorted array whose sum is the target. Return their 1-based positions.",
    "The first pair sums to 17, above 9. Which end can you rule out?",
    "Even the smallest partner makes 15 too large. Move the right pointer left. If a sum is too small, discard the left endpoint instead.",
    "O(n)", "O(1)", ["[-3,0,2,4], 1", "[1,4]"], ["[3,3], 6", "[1,2]"]
  ],
  koko: [
    "Binary search", "Medium", "Find the smallest whole number of bananas per hour that finishes every pile in h hours. Each hour covers just one pile.",
    "If a speed works, what can you say about all faster speeds?",
    "Search speeds from 1 to the largest pile. Round the hours up for each pile separately. After a feasible speed, keep searching lower.",
    "O(n log max(piles))", "O(1)", ["[30,11,23,4,20], 5", "30"], ["[9], 5", "2"]
  ],
  "valid-parentheses": [
    "Stack", "Easy", "Check whether every opening bracket closes in the right order.",
    "Would counting the opening and closing brackets catch ([)]?",
    "The most recent opening bracket has to close first. Reject an unmatched closer and check for leftover openers at the end.",
    "O(n)", "O(n)", ['"([)]"', "false"], ['"("', "false"]
  ],
  "merge-intervals": [
    "Sorting", "Medium", "Combine overlapping intervals, including intervals that touch at one endpoint.",
    "After sorting, which interval can the next one still extend?",
    "Compare the next start with the last merged end. Use the larger end so a contained interval cannot shorten the result.",
    "O(n log n)", "O(n)", ["[[1,4],[4,7]]", "[[1,7]]"], ["[[2,3],[1,8]]", "[[1,8]]"]
  ],
  "binary-search": [
    "Binary search", "Easy", "Find the zero-based index of a target in a sorted array or return -1.",
    "What must happen to the middle index after an unsuccessful comparison?",
    "The middle value has already been checked. Exclude it when moving either boundary and allow the final one-element interval.",
    "O(log n)", "O(1)", ["[1], 1", "0"], ["[-1,0,3,5], 2", "-1"]
  ],
  "max-subarray": [
    "Dynamic programming", "Medium", "Find the largest sum of a nonempty contiguous slice.",
    "When does a previous prefix make the next sum worse?",
    "At each number choose between starting fresh and extending the previous slice. Keep a separate best sum for the whole array.",
    "O(n)", "O(1)", ["[-5,-1,-6]", "-1"], ["[5]", "5"]
  ],
  "climbing-stairs": [
    "Dynamic programming", "Easy", "Count the ways to climb n stairs using steps of size one or two.",
    "Which two stairs could lead to the current one?",
    "A final step comes from i − 1 or i − 2. Add those counts. There is one way to stay on the ground.",
    "O(n)", "O(n)", ["1", "1"], ["3", "3"]
  ],
  "house-robber": [
    "Dynamic programming", "Medium", "Maximize the total value selected from an array without choosing adjacent items.",
    "If you select the current house, which previous total is still usable?",
    "Compare the best total through the previous house with the current value plus the best total two positions back.",
    "O(n)", "O(n)", ["[5]", "5"], ["[2,1,1,2]", "4"]
  ],
  "longest-substring": [
    "Sliding window", "Medium", "Find the length of the longest substring with no repeated characters.",
    "How far must the left boundary move when a character repeats?",
    "Remove characters from the left until the duplicate leaves the window. Add the new character before measuring the length.",
    "O(n)", "O(distinct characters)", ['""', "0"], ['"abba"', "2"]
  ],
  "diameter-tree": [
    "Tree recursion", "Easy", "Find the greatest number of edges between two nodes of a binary tree.",
    "What should a recursive call return if the path can only extend up one branch?",
    "Combine both child heights when updating the diameter. Return only the taller branch plus one to the parent.",
    "O(n)", "O(height)", ["[1]", "0"], ["[1,2,3,4,5]", "3"]
  ],
  "linked-list-cycle": [
    "Fast and slow pointers", "Easy", "Detect whether following next pointers eventually revisits a node. The tail links to index pos or ends at -1.",
    "How can you tell two pointers are at the same node when values repeat?",
    "Move one pointer twice as fast. Check object identity. A fast pointer reaching the end proves there is no cycle.",
    "O(n)", "O(1)", ["[1,1], -1", "false"], ["[9], 0", "true"]
  ],
  "number-islands": [
    "Grid DFS", "Medium", "Count groups of land cells marked 1. Only horizontal and vertical neighbors connect.",
    "Why mark a cell before visiting its neighbors?",
    "A neighbor can lead straight back. Mark the cell first, flood its connected land, and count only new starting cells.",
    "O(rows × cols)", "O(rows × cols)", ['[["1","0"],["0","1"]]', "2"], ['[["0"]]', "0"]
  ],
  "two-sum": [
    "Hash map", "Easy", "Return two distinct zero-based indices whose values add up to the target.",
    "Why look up a complement before saving the current number?",
    "The map should contain only earlier positions. Checking first prevents the current index from matching itself.",
    "O(n) average", "O(n)", ["[3,3], 6", "[0,1]"], ["[-4,3,0,8], 4", "[0,3]"]
  ],
  "move-zeroes": [
    "Two pointers", "Easy", "Move zeros to the end in place. Preserve the order of the other numbers. The checker reads nums after the call.",
    "Which index should receive the next nonzero value?",
    "Keep a write pointer at the first free slot. Only advance it after placing a nonzero value.",
    "O(n)", "O(1)", ["[0]", "[0]"], ["[1,0,2,0]", "[1,2,0,0]"]
  ],
  "reverse-linked-list": [
    "Linked list", "Easy", "Reverse the links in a singly linked list and return the new head.",
    "What do you need to save before overwriting a next pointer?",
    "Save the following node first. Point the current node back to the reversed part, then advance both pointers.",
    "O(n)", "O(1)", ["[7]", "[7]"], ["[1,2]", "[2,1]"]
  ],
  "min-stack": [
    "Stack design", "Medium", "Implement push, pop, top and getMin. Each operation must take constant time.",
    "How can pop restore a previous minimum without scanning the stack?",
    "Store each value together with the minimum up to that position. Removing a pair exposes the old minimum.",
    "O(1) per operation", "O(n)", ['["MinStack","push","top"]\n[[],[0],[]]', "[null,null,0]"],
    ['["MinStack","push","push","pop","getMin"]\n[[],[2],[2],[],[]]', "[null,null,null,null,2]"]
  ],
  subsets: [
    "Backtracking", "Medium", "List all subsets of distinct numbers, including the empty subset. You can return the subsets in any order.",
    "What happens if every result points to the same mutable path?",
    "Copy the path when recording it. Recurse only on later indices and undo each append on return.",
    "O(n × 2ⁿ)", "O(n) plus output", ["[0]", "[[],[0]]"], ["[1,2]", "[[],[1],[1,2],[2]]"]
  ],
  "first-bad-version": [
    "Binary search", "Easy", "Find the earliest failing version between 1 and n. The runner uses bad to simulate isBadVersion.",
    "Why keep the midpoint when it fails?",
    "The midpoint might be the very first failure. Keep it as the upper bound. After a success, move past it.",
    "O(log n)", "O(1)", ["n=1, bad=1", "1"], ["n=9, bad=9", "9"]
  ],
  "coin-change": [
    "Dynamic programming", "Medium", "Use unlimited copies of each coin to reach the amount in as few coins as possible. Return -1 if impossible.",
    "Which smaller amount remains after taking one coin?",
    "Start with zero coins for amount 0. For each usable coin, try adding one to the best count for the remaining amount.",
    "O(coins × amount)", "O(amount)", ["[2], 3", "-1"], ["[1], 0", "0"]
  ],
  "daily-temperatures": [
    "Monotonic stack", "Medium", "For each day, find how many days until a strictly warmer temperature. Use zero if none follows.",
    "Why store indices instead of just temperatures?",
    "The difference between two indices gives the wait. Pop colder days until the stack top is at least as warm as today.",
    "O(n)", "O(n)", ["[70,70]", "[0,0]"], ["[80,75,79]", "[0,1,0]"]
  ]
};

export const problems = examples.map(({ testcase, expectedOutput, ...example }) => {
  const [topic, difficulty, goal, question, hint, time, space, ...extra] = lessons[example.id];
  const header = example.code.split("\n").findIndex(line => line.trim().startsWith("def "));
  const starter = example.starter || example.code.split("\n").slice(0, header + 1).join("\n") + "\n        pass\n";
  return {
    visualType: "default", ...example, topic, difficulty, goal, question, hint, time, space, starter,
    cases: [{ testcase, expectedOutput }, ...extra.map(([testcase, expectedOutput]) => ({ testcase, expectedOutput }))]
  };
});

export const custom = {
  id: "custom", title: "My own solution", visualType: "default",
  code: "def solve(nums):\n    return sum(nums)\n",
  cases: [{ testcase: "[1, 2, 3]", expectedOutput: "6" }]
};
