import type { Area } from "./types";
export default {
  slug: "heaps", title: "Heaps", rail: "data", demo: "own",
  intro: "A heap keeps only the next item in order, and that is why it is cheap. It sits behind schedulers, shortest paths and merging many sorted streams.",
  groups: [
    { name: "How a heap works", topics: [
      ["Min heap and max heap", "Every parent comes before its children, so the best item is at the root. Siblings are in no particular order."],
      ["Heap construction and heapify", "Sift down from the last parent to the root. Pushing items one at a time also works but costs n log n at worst."],
      ["Why building a heap is linear", "Half the nodes are leaves and move nowhere, a quarter move one level at most, and that series adds up to a constant per node."],
      ["Heap versus balanced tree", "A heap is smaller and faster for the minimum alone. A balanced tree also gives ordered scans, searches and removal of any key."],
    ] },
    { name: "Streaming patterns", topics: [
      ["Top K items", "Keep a min heap of size k and replace its root when something larger arrives. Memory stays at k however long the stream is."],
      ["K-way merge", "Hold the head of each sorted list in the heap. Each output costs log k, which is how external sorts and LSM compaction merge files."],
      ["Running median", "A max heap holds the lower half and a min heap the upper. Keep their sizes within one and the median is at the roots."],
      ["The two-heap pattern", "Use two heaps when a question sits at the boundary between small and large values. Move roots across to restore the balance."],
      ["Smallest range covering k lists", "Hold one item from each list and track the maximum. Only advancing the smallest item can possibly shrink the range."],
    ] },
    { name: "Scheduling and priorities", topics: [
      ["Scheduling by priority", "Order timers by due time and sleep until the root is due. Add a sequence number so that equal priorities stay in arrival order."],
      ["Dijkstra's algorithm", "The heap gives the closest unsettled vertex. If no edge is negative, its distance is final the moment it is popped."],
      ["Indexed priority queues", "A map from item to heap position allows a priority to change in place. Every swap must update the map as well."],
      ["Lazy deletion", "Mark an item as removed and discard it when it reaches the root. This avoids searching the heap but lets dead entries take up memory."],
      ["Handling stale entries", "Push a new entry instead of updating the old one, then skip any popped entry whose value no longer matches the current record."],
    ] },
  ],
} satisfies Area;
