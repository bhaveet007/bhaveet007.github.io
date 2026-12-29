import type { Area } from "./types";
export default {
  slug: "hashing", title: "Hashing", rail: "data", demo: "own",
  intro: "A hash turns any key into a number, which makes lookup fast on one machine and placement predictable across many. The details are about collisions and about what happens when the table changes size.",
  groups: [
    { name: "How hash tables work", topics: [
      ["Hash functions and collisions", "Different keys can share a hash, so a table must still compare the full key. A good function spreads similar keys far apart."],
      ["Separate chaining and open addressing", "Chaining keeps colliding entries in a list per bucket. Open addressing probes nearby slots, which suits the cache but makes deletion awkward."],
      ["Load factor and resizing", "As the table fills, collisions rise, so it grows and reinserts everything. That one insert is slow, though the average stays constant."],
      ["Equality versus identity", "Keys that are equal must hash the same. In JavaScript a Map compares objects by identity, so two identical-looking objects are different keys."],
      ["Mutable keys", "Change a key after inserting it and its hash no longer matches its bucket. The entry is still there but cannot be found."],
      ["Collisions and hostile input", "If an attacker can predict the hash, they can send colliding keys and make lookups linear. Seeded hashes such as SipHash prevent this."],
      ["Cuckoo and Robin Hood hashing", "Cuckoo hashing gives each key two possible homes, so lookups check only those. Robin Hood evens out probe lengths by moving well-placed entries."],
    ] },
    { name: "Everyday uses", topics: [
      ["Frequency counting", "One pass with a map from value to count replaces a nested scan, trading linear memory for linear time."],
      ["Grouping and deduplication", "Derive a key that is equal exactly when items belong together, such as sorted letters for anagrams, and collect under it."],
      ["Pair sums and complement lookup", "For each number, check whether the value that completes the target was already seen. Look before inserting, or an item may pair with itself."],
      ["Sliding-window counts", "Keep a count per key inside the window and delete keys that reach zero, so the map size equals the number of distinct items."],
      ["Prefix sums with a hash map", "A range sums to k when two prefix totals differ by k. Counting earlier totals finds all such ranges, even with negative numbers."],
    ] },
    { name: "Designing with maps", topics: [
      ["LRU cache", "The map finds an entry and a doubly linked list keeps recency order, so both reading and evicting take constant time."],
      ["LFU cache", "Keep one recency list for each use count and track the lowest count. Old favourites can linger, so real systems let counts decay."],
      ["TTL cache", "Check expiry on read and sweep in the background as well. Adding random jitter stops many keys expiring in the same moment."],
      ["Randomised set with constant-time operations", "Store items in an array and their positions in a map. To delete, swap the last item into the gap and update its position."],
    ] },
    { name: "Hashing across machines", topics: [
      ["Consistent hashing", "Nodes and keys share a ring, and a key belongs to the next node clockwise. Adding a node moves only the keys it takes over."],
      ["Rendezvous hashing", "Score every node against the key and pick the highest. It needs no ring and balances well, but each lookup checks every node."],
    ] },
  ],
} satisfies Area;
