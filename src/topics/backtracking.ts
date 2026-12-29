import type { Area } from "./types";
export default {
  slug: "backtracking", title: "Backtracking", rail: "data", demo: "own",
  intro: "Backtracking tries a choice, explores what follows, and undoes it. It is only practical when bad branches are cut early.",
  groups: [
    { name: "The method", topics: [
      ["Recursion tree and base cases", "Each level is one decision and each leaf a finished attempt. Undo every change on return so that sibling branches start clean."],
      ["Search-space size", "Subsets give 2ⁿ leaves and permutations n!. Work this out first, because it tells you how much pruning you will need."],
      ["Avoiding duplicate results", "Sort the input and skip a value equal to the previous one at the same depth. Filtering finished results in a set wastes the work."],
      ["Memoisation", "If different paths reach the same remaining problem, cache its answer. Once many states repeat, the search has become dynamic programming."],
    ] },
    { name: "Classic searches", topics: [
      ["Subsets and subsequences", "Each item is either in or out, giving two branches per level. Copy the current list when saving it, since it will keep changing."],
      ["Permutations and combinations", "Permutations track which items are used. Combinations pass a start index so each group is produced in one order only."],
      ["Combination sum", "Passing the same index allows reuse and the next index forbids it. With sorted candidates, stop as soon as one exceeds the remainder."],
      ["N-Queens", "Place one queen per row and track used columns and both diagonals. The checks become constant time and most branches end early."],
      ["Sudoku solver", "Fill the cell with the fewest possible digits first. That one ordering rule usually cuts more work than faster checking."],
      ["Word search", "Mark a cell while it is on the current path and clear it afterwards. For many words, a trie shares the common prefixes."],
      ["Gray code and the kth permutation", "Neither needs a search. Gray code is i XOR i/2, and factorials pick each digit of the kth permutation directly."],
    ] },
    { name: "Cutting the search", topics: [
      ["Pruning and constraint propagation", "Pruning drops a branch that already breaks a rule. Propagation uses each choice to shrink the options left elsewhere."],
      ["Branch and bound", "Keep the best answer so far and skip any branch whose most optimistic outcome is no better. Tight bounds matter more than speed."],
      ["Meet in the middle", "Split the items in two, list every result for each half, and match them. This turns 2ⁿ time into about 2^(n/2), using memory."],
      ["Iterative deepening", "Repeat a depth-first search with a growing limit. It finds the shallowest answer with little memory, and the repeats cost less than they seem."],
    ] },
  ],
} satisfies Area;
