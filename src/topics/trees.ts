import type { Area } from "./types";
export default {
  slug: "trees", title: "Trees", rail: "data", demo: "own",
  intro: "Trees keep data ordered while it changes, and database indexes are the best-known example. Most of the skill is in keeping them shallow.",
  groups: [
    { name: "Shape and traversal", topics: [
      ["Terminology and representations", "Nodes with child pointers are the usual form. A complete tree fits in an array, where the children of i sit at 2i+1 and 2i+2."],
      ["Recursive and iterative traversals", "Recursion is shorter, but its depth equals the height, so a degenerate tree can overflow the stack. An explicit stack avoids that."],
      ["Preorder, inorder, postorder and level order", "Preorder suits copying, inorder gives sorted output from a search tree, postorder suits combining child results, and level order uses a queue."],
      ["Morris traversal", "Temporary links from a predecessor back to its successor allow inorder traversal with no stack. The tree is modified while it runs."],
      ["Height, depth, diameter and balance", "Return the height from each node and combine on the way up. Recomputing height at every node turns linear work quadratic."],
    ] },
    { name: "Working with whole trees", topics: [
      ["Lowest common ancestor", "It is the first node where the two targets lie in different subtrees. In a search tree, comparing values finds it on one path."],
      ["Path sums and root-to-leaf paths", "Carry the running total down and undo the path on return. A leaf has no children, which differs from reaching null."],
      ["Serialising and restoring trees", "Preorder with explicit null markers is enough to rebuild any binary tree. Without the markers, different trees can look the same."],
      ["Building a tree from traversals", "Preorder gives the root and inorder splits left from right. A map of inorder positions keeps this linear, and values must be unique."],
      ["Symmetry and subtree checks", "Compare two nodes at once, left against right for symmetry. Subtree checks can use hashes, with a full comparison after a match."],
      ["Tree dynamic programming", "Let each node return a small summary of its subtree, such as best with and without itself, then combine in postorder."],
    ] },
    { name: "Binary search trees", topics: [
      ["Search, insert and delete", "Each step discards one subtree. Deleting a node with two children means replacing it with its inorder successor first."],
      ["Validating a search tree", "Pass down an allowed range for each node. Comparing a node only with its own children misses errors deeper down."],
      ["Kth smallest value", "Walk inorder and stop after k nodes. If this is asked often, store subtree sizes and descend directly."],
      ["Successor and predecessor", "The successor is the leftmost node of the right subtree, or the nearest ancestor you reach by going up from a left child."],
      ["AVL and red-black trees", "AVL trees stay more tightly balanced, so lookups are shorter. Red-black trees rotate less on updates, which is why many libraries choose them."],
      ["Treaps and skip lists compared", "Both use randomness instead of strict balancing rules. Treaps split and merge easily, while skip lists make ordered scans and concurrency simpler."],
    ] },
    { name: "Trees for storage", topics: [
      ["B-trees and B+ trees", "Wide nodes match disk pages, so a few reads reach any key. B+ trees keep all rows in linked leaves, making range scans cheap."],
    ] },
    { name: "Range and ancestor queries", topics: [
      ["Segment tree", "Each node stores a combined answer for a range, so queries and updates are logarithmic. Any associative operation will work."],
      ["Fenwick tree", "It answers prefix sums in very little code, using the lowest set bit to jump. Range answers need an operation that can be undone."],
      ["Lazy propagation", "Mark a whole range as pending and push the change down only when needed. Forgetting to push before reading a child gives stale answers."],
      ["Interval trees", "A tree ordered by start also stores the largest end below each node, so branches that cannot overlap are skipped."],
      ["Binary lifting", "Store ancestors at distances 1, 2, 4 and so on. Any ancestor is then a few jumps away, for n log n memory."],
      ["Euler tour and subtree queries", "Number nodes on entry and exit, and each subtree becomes one contiguous range that an array structure can query."],
      ["Heavy-light decomposition", "Follow the largest child to form long chains. Any path crosses only a logarithmic number of them, each a simple range query."],
    ] },
  ],
} satisfies Area;
