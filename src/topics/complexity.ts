import type { Area } from "./types";
export default {
  slug: "complexity", title: "Complexity", rail: "traffic", demo: "own",
  intro: "Growth rate decides whether code that works on a laptop still works on real data. Constant factors decide the rest.",
  groups: [
    { name: "Asymptotic analysis", topics: [
      ["Big-O, Big-Theta and Big-Omega", "Big-O is an upper bound, Big-Omega a lower bound, and Big-Theta both at once. People often say O when they mean Theta."],
      ["Best, average and worst case", "These describe which input you got, not which bound you proved. Insertion sort is linear on sorted data and quadratic on reversed data."],
      ["Time versus auxiliary space", "Auxiliary space excludes the input itself. Merge sort on arrays normally needs a linear buffer, while heap sort needs a constant amount."],
      ["Input-size dimensions", "One letter is rarely enough. Use separate names for rows, vertices, edges, key length or bits, because each can grow on its own."],
      ["Nested versus sequential loops", "Loops one after another add; loops inside each other multiply. Nested loops can still be linear if the inner one never restarts."],
      ["Recursion depth and the call stack", "Every active call holds a stack frame, so a recursion that is n deep uses linear memory even without allocating anything."],
      ["Exponential and factorial growth", "Adding one item doubles 2ⁿ work and multiplies n! work by n. Faster hardware buys only a few more items."],
      ["Logarithmic algorithms", "If each step discards a fixed fraction of what remains, a billion items take about thirty halvings."],
      ["Amortised analysis", "A growing array sometimes copies everything, but doubling makes copies so rare that n appends still cost linear time in total."],
    ] },
    { name: "Common patterns", topics: [
      ["Hash tables: expected versus worst case", "Lookup is constant on average with a good hash. If every key collides, it falls to linear, or logarithmic where buckets become trees."],
      ["Comparison sorting in O(n log n)", "There are n! possible orders and each comparison splits them in two at best, so no comparison sort can beat this bound."],
      ["Binary search in O(log n)", "It needs constant-time access to the middle. On a linked list, reaching the middle costs linear time and the benefit goes."],
      ["Heap operations in O(log n)", "Push and pop move one item along a single root-to-leaf path. Reading the top is constant, but finding any other value is linear."],
      ["Graph traversal in O(V + E)", "Each vertex is expanded once and each edge examined once or twice. With an adjacency matrix the cost becomes V squared."],
      ["Trie operations in O(L)", "Cost depends on key length and not on how many keys are stored. Pointer-heavy nodes can still make it slower than hashing."],
      ["Union-Find in near-constant time", "Path compression with union by rank gives an inverse Ackermann bound, which stays below five for any input that fits in a computer."],
      ["Dynamic programming: states times transitions", "Count distinct states, multiply by the work done in each, and you have the running time. Reducing either one helps."],
      ["Sliding windows in O(n)", "The code has a loop inside a loop, but the left edge only moves forward, so each item enters and leaves once."],
    ] },
    { name: "Practical performance", topics: [
      ["Constant factors", "Big-O hides them, yet they decide small cases. Library sorts switch to insertion sort for short runs for exactly this reason."],
      ["Cache locality", "Memory is fetched in lines, commonly 64 bytes, so scanning an array often beats chasing pointers even at the same operation count."],
      ["Allocation and garbage collection", "Many short-lived objects cost time to create and later to collect. Reusing a buffer in a hot loop often helps more than new logic."],
      ["Recursion overhead", "Each call saves registers and a return address. The larger danger is depth, since a long chain can overflow the stack."],
      ["Memory limits", "An algorithm that spills into swap can be thousands of times slower than its analysis suggests. Work out bytes per item early."],
      ["Input and output costs", "One network round trip can equal millions of additions, so batching calls usually beats improving the code between them."],
      ["Data structure overhead", "A map entry can take several times the memory of its key and value. A sorted array is smaller and often fast enough."],
      ["When growth rate matters in production", "It matters when input grows with customers or with time. A quadratic step over a list capped at fifty is rarely worth changing."],
    ] },
    { name: "Recurrences and quick estimates", topics: [
      ["Master theorem and recurrences", "For T(n) = aT(n/b) + f(n), compare f(n) with n to the power log_b a. The larger side sets the total, with a log factor on ties."],
      ["Space cost of recursion versus iteration", "Rewriting recursion as a loop saves memory only if the pending work disappears. Otherwise you have moved the stack onto the heap."],
      ["Reading a target from the constraints", "Assume very roughly a hundred million simple steps a second, then divide by the input size to see which growth rates fit."],
    ] },
  ],
} satisfies Area;
