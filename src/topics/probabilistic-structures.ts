import type { Area } from "./types";
export default {
  slug: "probabilistic-structures", title: "Advanced algorithms", rail: "data", demo: "own",
  intro: "When data is too large to store or sort, a small and slightly wrong answer can be the right one. These structures make the size of that error something you choose.",
  groups: [
    { name: "Sketches and streams", topics: [
      ["Bloom filters and false positives", "A no is always right and a yes may be wrong. About ten bits per item gives roughly a one percent false positive rate."],
      ["Count-Min Sketch", "Each row hashes an item to one counter and the smallest is the estimate. Collisions only add, so it can overcount but never undercount."],
      ["HyperLogLog", "Long runs of zero bits in hashes are rare, so the longest seen hints at how many distinct items passed. Sixteen thousand registers give under one percent error."],
      ["Streaming algorithms", "They read each item once and keep little memory. Choose a summary that can be merged, so separate machines can combine results."],
      ["t-digest and quantile sketches", "Small clusters at the extremes keep p99 accurate, while the middle is stored roughly. Averaging percentiles from several servers is simply wrong."],
      ["Reservoir sampling", "Keep the first k items, then let item i replace a random one with probability k/i. Every item ends up equally likely to be kept."],
    ] },
    { name: "Trading certainty for speed", topics: [
      ["Randomised algorithms", "Las Vegas methods are always right but vary in time. Monte Carlo methods have fixed time and a small error chance that repetition reduces."],
      ["Approximation algorithms", "They come with a proven limit on how far from the best they can be. A heuristic may do well but promises nothing."],
      ["Online versus offline algorithms", "An online algorithm decides before seeing the future, as a cache does. An offline one can reorder the work, and sets the benchmark."],
    ] },
    { name: "Text and prefixes", topics: [
      ["Tries and compressed tries", "A compressed trie merges chains of single children into one edge, which saves many nodes. Routers use this form to match address prefixes."],
      ["Suffix arrays and suffix trees", "Sorting every suffix lets binary search find any substring. An array needs far less memory than a tree and does most of the same work."],
    ] },
    { name: "Range queries", topics: [
      ["Sparse and disjoint sparse tables", "A sparse table answers range minimum with two overlapping blocks in constant time. The disjoint form handles sums too, but neither allows updates."],
      ["Segment tree variants", "Dynamic trees create nodes on demand for huge ranges, and merge sort trees count values in a range. Pick the summary each node needs."],
      ["Square root decomposition and Mo's algorithm", "Split data into blocks of about root n. Mo's algorithm sorts known queries by block so the window moves less between them."],
      ["Persistent data structures", "An update copies only the path that changed and shares the rest. Old versions stay readable, which suits snapshots and undo."],
    ] },
    { name: "Geometry and location", topics: [
      ["Computational geometry basics", "The sign of a cross product says which way three points turn. Use integers where possible, since rounding breaks these tests."],
      ["Convex hull", "Sort the points and drop any that make the outline turn inwards. Sorting dominates, so the total is n log n."],
      ["Geohash, quadtree and S2 cells", "Each turns a location into a cell that an index can search. Close points may fall in different cells, so check the neighbours too."],
    ] },
    { name: "Verifying data", topics: [
      ["Merkle trees", "Each parent hashes its children, so equal roots mean equal data. Two replicas find a difference by comparing a few hashes per level."],
    ] },
  ],
} satisfies Area;
