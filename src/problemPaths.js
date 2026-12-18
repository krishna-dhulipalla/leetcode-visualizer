// Public slugs stay stable even if the display name or internal preset ID changes.
const slugs = {
  koko: "koko-eating-bananas",
  "max-subarray": "maximum-subarray",
  "longest-substring": "longest-substring-without-repeating-characters",
  "diameter-tree": "diameter-of-binary-tree"
};

export function problemPath(problem) {
  return `problems/${slugs[problem.id] ?? problem.id}/`;
}
