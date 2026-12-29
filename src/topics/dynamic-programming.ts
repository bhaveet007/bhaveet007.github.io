import type { Area } from "./types";
export default {
  slug: "dynamic-programming", title: "Dynamic programming", rail: "data", demo: "own",
  intro: "Dynamic programming solves each smaller problem once and reuses the answer. Choosing what to remember is the hard part; the code is usually short.",
  groups: [
    { name: "Foundations", topics: [
      ["Defining the state", "The state is the least you must remember for the rest of the problem to be solved. Write its meaning as a full sentence."],
      ["Transition relation", "Ask what the last decision was, and express the answer through smaller states. Every option must be covered."],
      ["Base cases", "They are the states with no decision left, often empty input. A wrong base case spreads quietly through the whole table."],
      ["Evaluation order", "Every state must be computed after those it depends on. For intervals this means going by length, not by start index."],
      ["Memoisation versus tabulation", "Memoisation visits only the states it needs but uses the call stack. Tabulation avoids recursion and makes saving memory easier."],
      ["State-space size", "Multiply the ranges of all state variables. If the product exceeds memory, find a variable that can be derived from the others."],
      ["Transition cost", "Total time is states times work per state. A running minimum or prefix sum can often make a linear transition constant."],
      ["Rebuilding the chosen solution", "Store which option won, or compare neighbours while walking back from the final state. The table alone gives just the score."],
      ["Reducing memory", "If a row needs only the previous row, keep two. You lose the ability to walk back unless you store the choices."],
      ["Overlapping subproblems and optimal substructure", "Overlap makes caching worthwhile. Optimal substructure makes it correct: a best answer must be built from best smaller answers."],
    ] },
    { name: "One-dimensional patterns", topics: [
      ["Fibonacci and staircases", "Each value needs just the previous two, so two variables replace the table. It is the smallest example of overlap."],
      ["House robber", "At each house, either skip it or add it to the best from two back. A circular street means solving two straight ones."],
      ["Kadane's algorithm as DP", "The state is the best sum ending exactly here. The final answer is the maximum over all positions, not the last value."],
      ["Longest increasing subsequence", "The simple version is quadratic. Keeping the smallest tail for each length allows binary search and n log n time."],
      ["Word break", "A prefix can be split if a shorter prefix can and the rest is a word. Bound the inner loop by the longest word."],
      ["Decode ways", "Add the count for one digit and the count for two. Zero has no code of its own, which breaks careless versions."],
      ["State machine DP", "Give each mode, such as holding or resting, its own value per day. Fees and cooldowns become arrows between the modes."],
    ] },
    { name: "Choosing items", topics: [
      ["Coin change", "Put coins in the outer loop to count combinations, and amounts in the outer loop to count orderings. The code looks nearly identical."],
      ["0/1 and unbounded knapsack", "In a single array, go down through capacities to use each item once, and up to allow reuse."],
      ["Subset sum and partition", "Track which totals are reachable. The cost depends on the target's value, so very large numbers make it impractical."],
    ] },
    { name: "Strings and grids", topics: [
      ["Longest common subsequence", "Matching characters extend the diagonal; otherwise take the better of dropping one from either side. Line-based diff tools build on this idea."],
      ["Edit distance", "Each cell is the cheapest of insert, delete and replace, or a free diagonal step on a match. Only the previous row is needed for the score."],
      ["Palindromic subsequences and substrings", "Work outwards by length. A palindrome is matching ends around a smaller palindrome, while a subsequence may drop either end."],
      ["Grid paths", "The number of ways into a cell is the sum of the ways into the cells above and left. Counts overflow quickly."],
      ["Unique paths with obstacles", "A blocked cell has zero ways. In the first row and column, everything beyond an obstacle is unreachable too."],
    ] },
    { name: "Intervals, trees and sets", topics: [
      ["Interval DP", "Solve every range by trying each split or last action inside it. This typically costs n cubed, so it suits a few hundred items."],
      ["Matrix chain multiplication", "The product is the same however you bracket it, but the work differs greatly. Choose the last multiplication and solve both sides."],
      ["Tree DP", "Each node combines answers from its children, usually as a pair for chosen and not chosen. Postorder gives the right order."],
      ["Rerooting on trees", "One pass gathers answers from below and a second passes them down from the parent. Every node becomes the root in linear time."],
      ["Bitmask DP", "A bitmask records which items are used. It cuts the travelling salesman problem from n! to about n² times 2ⁿ, enough for roughly 20 cities."],
      ["DP on DAGs", "Every dynamic program is a walk over a graph without cycles. Process nodes in topological order and combine incoming answers."],
    ] },
    { name: "Counting and expectation", topics: [
      ["Digit DP", "Build a number digit by digit, remembering whether it still equals the limit's prefix. This counts matches in huge ranges."],
      ["Probability and expected value", "Weight each next state by its probability. If a state can return to itself, solve the equation instead of recursing for ever."],
      ["Game theory and minimax", "Assume the opponent also plays well. Storing the score difference for the player to move removes the need for two tables."],
    ] },
    { name: "Speeding up transitions", topics: [
      ["Monotonic queues in DP", "When each state takes the best of a sliding range of earlier ones, a deque provides it in amortised constant time."],
      ["Convex hull trick", "If each option is a straight line and you need the lowest at x, keep just the lines on the outer edge and discard the rest."],
      ["Broken profile DP", "Fill a grid cell by cell, storing only the jagged edge as a bitmask. Cost is exponential in the shorter side alone."],
    ] },
  ],
} satisfies Area;
