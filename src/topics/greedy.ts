import type { Area } from "./types";
export default {
  slug: "greedy", title: "Greedy algorithms", rail: "data", demo: "own",
  intro: "A greedy algorithm takes the best-looking option and never reconsiders. When that can be proved safe the code is short and fast. When it cannot, the answer is wrong without warning.",
  groups: [
    { name: "Intervals and resources", topics: [
      ["Interval scheduling", "To fit the most meetings in one room, always take the one that finishes first. It leaves the most time for everything else."],
      ["Activity selection", "The same rule stops being optimal once activities have different values. The weighted version needs dynamic programming."],
      ["Meeting rooms", "The number of rooms equals the most meetings running at once. A heap of end times also tells you which room is free."],
      ["Minimum platforms and shared resources", "Sort arrivals and departures separately and sweep through both. Decide whether a platform can be reused at the same minute."],
      ["Job sequencing with deadlines", "Take jobs by highest profit and give each the latest free slot before its deadline, which keeps early slots open."],
    ] },
    { name: "Choosing in the right order", topics: [
      ["Huffman coding", "Repeatedly merge the two rarest symbols, so frequent ones get short codes. No code is the prefix of another, so decoding is unambiguous."],
      ["Greedy with heaps", "Use a heap when the best next option changes as you go. Items become available over time and the root is always the current best."],
      ["Fractional knapsack", "Taking the best value per kilogram first is optimal when items can be split. With whole items the same rule can fail badly."],
      ["Sorting by a custom exchange order", "Compare two neighbours both ways round and keep the better order. To form the largest number, compare ab with ba as text."],
    ] },
    { name: "Reach and feasibility", topics: [
      ["Circular route feasibility", "If total fuel covers total cost, a valid start exists. When the tank goes negative, no station passed so far can be the start."],
      ["Jump game patterns", "Track the furthest reachable index. For the fewest jumps, count one more each time you pass the end of the current reach."],
      ["Minimum refuelling stops", "Drive on, remembering the stations you passed. When fuel runs out, take the largest one from a heap, as if you had stopped there."],
    ] },
    { name: "Proof and failure", topics: [
      ["Exchange-argument proofs", "Take any best answer and swap its first choice for the greedy one. If nothing gets worse, repeat until the two match."],
      ["Recognising when greedy fails", "Look for small counterexamples. With coins 1, 3 and 4, greedy makes 6 from three coins when two are enough."],
    ] },
  ],
} satisfies Area;
