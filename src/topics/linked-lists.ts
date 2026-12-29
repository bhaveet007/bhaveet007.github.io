import type { Area } from "./types";
export default {
  slug: "linked-lists", title: "Linked lists", rail: "data", demo: "own",
  intro: "A linked list can insert or remove at a known position by changing a few pointers. That makes it a poor general container and an excellent part inside caches, queues and allocators.",
  groups: [
    { name: "Structure and safety", topics: [
      ["Singly and doubly linked lists", "A back pointer lets you remove a node without searching for its predecessor. It costs extra memory and twice the pointer updates."],
      ["Dummy and sentinel nodes", "A permanent node before the head means insertion and removal never have a special first case. Return dummy.next at the end."],
      ["Pointer invariants and null handling", "Save the next pointer before overwriting it. In a doubly linked list, a.next.prev should equal a after every operation."],
    ] },
    { name: "Rearranging nodes", topics: [
      ["Reversing a list or a sublist", "Walk once, pointing each node at the previous one. For a sublist, remember the node before it and the first node reversed."],
      ["Merging sorted lists", "Take the smaller head each time and attach the remainder once one list ends. No new nodes are needed, only relinking."],
      ["Reordering a list", "Find the middle, reverse the second half, then weave the halves together. Cut the first half off, or you create a cycle."],
      ["Reversing in groups of k", "Check that k nodes remain before reversing. Join each reversed group to the previous tail, and leave a short final group alone."],
      ["Merge sort on lists", "Splitting uses a middle walk and merging only relinks nodes, so it avoids the buffer that array merge sort needs."],
    ] },
    { name: "Finding things in one pass", topics: [
      ["Detecting a cycle and its entry", "A fast pointer that meets a slow one proves a cycle. Restart one from the head at equal speed and they meet at the entry."],
      ["Finding the middle node", "Move one pointer twice as fast as the other. With an even length, the loop condition decides which of the two middles you get."],
      ["Removing the nth node from the end", "Start one pointer n nodes ahead and move both together. A dummy head covers the case where the first node is removed."],
      ["Intersection of two lists", "Switch each pointer to the other list's head at the end. Both then travel equal distances and meet at the shared node or at null."],
    ] },
    { name: "Building on lists", topics: [
      ["Cloning a list with random pointers", "Map each old node to its copy, then fill in the links. Interleaving copies between originals removes the need for the map."],
      ["Adding numbers stored as lists", "With the lowest digit first, addition runs along the list naturally. Keep going while either list or the carry remains."],
      ["Skip lists", "Extra express lanes chosen by coin flips give expected logarithmic search. They are simpler than balanced trees and ease concurrent updates."],
    ] },
  ],
} satisfies Area;
