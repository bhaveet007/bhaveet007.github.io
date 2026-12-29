import type { Area } from "./types";
export default {
  slug: "sorting-and-searching", title: "Sorting and searching", rail: "data", demo: "own",
  intro: "Sorting is a one-time cost that makes many later questions cheap. Which method wins depends on the shape of the data as much as its size.",
  groups: [
    { name: "Comparison sorts", topics: [
      ["Merge sort", "Always n log n and naturally stable, because equal items are taken from the left half first. Arrays need a linear buffer."],
      ["Quick sort and partition schemes", "Fast in practice through good locality, but a poor pivot makes it quadratic. Three-way partitioning protects against many equal keys."],
      ["Heap sort", "It guarantees n log n with constant extra memory, but jumps around the array, so it usually loses to quick sort on real hardware."],
      ["TimSort and introsort", "TimSort merges runs already present in the data. Introsort starts as quick sort and switches to heap sort when recursion gets too deep."],
      ["Inversion count with merge sort", "When an item from the right half goes first, it is out of order with everything left in the left half. Add that number."],
    ] },
    { name: "Sorting without comparisons", topics: [
      ["Counting sort", "Count each value and rebuild the output in order. It is linear when the value range is similar to the item count, and wasteful otherwise."],
      ["Radix sort", "Sort by one digit at a time from the lowest. Every pass must be stable, or the work of earlier passes is lost."],
      ["Bucket sort", "Spread items over ranges and sort each range. It is linear only when values are spread evenly, since one full bucket brings back the slow case."],
    ] },
    { name: "Properties that matter", topics: [
      ["Stable versus unstable sorting", "A stable sort keeps equal items in their original order, so you can sort by date and then by customer and keep both."],
      ["In-place versus out-of-place sorting", "In-place sorting saves memory but overwrites the input. Quick sort still needs stack space, logarithmic if the smaller side goes first."],
      ["Correct comparators", "A comparator must be consistent and transitive. Returning a boolean, or subtracting values that can overflow, produces wrong orders without an error."],
      ["External sorting", "When data exceeds memory, sort chunks that fit, write them out, and merge them with a heap. Sequential reads keep the disk efficient."],
    ] },
    { name: "Binary search", topics: [
      ["Binary search templates", "Choose one range convention and make sure every branch shrinks it. Compute the middle as low plus half the gap to avoid overflow."],
      ["Lower and upper bound", "Lower bound finds the first item not less than the target, upper bound the first greater. Their difference counts the duplicates."],
      ["Search in rotated arrays", "At least one half is always sorted. Check whether the target lies in it, and note that duplicates can force linear time."],
      ["Search in nearly sorted data", "If each item is at most k places from home, check a few neighbours of the middle, or sort with a heap of size k + 1."],
      ["Binary search on the answer", "If a capacity works, every larger one does too. Search the range of answers and test each guess with a simple check."],
      ["Binary search on real numbers", "Stop after a fixed number of halvings, not at equality. Floating-point ends may never meet, and a hundred rounds is plenty."],
      ["Ternary search", "It finds the peak of a function that rises and then falls. A flat stretch away from the peak can send it the wrong way."],
    ] },
    { name: "Order statistics", topics: [
      ["Kth smallest or largest", "A heap of size k suits streams and small k. For data already in memory, quickselect avoids sorting the rest."],
      ["Quickselect", "Partition as in quick sort, then continue only on the side holding the answer. Expected linear, though bad pivots make it quadratic."],
      ["Median of two sorted arrays", "Binary search the cut in the shorter array so that both left parts hold half the items and none exceeds the right parts."],
    ] },
  ],
} satisfies Area;
