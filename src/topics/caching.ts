import type { Area } from "./types";

export default {
  slug: "caching", title: "Caching", rail: "data",
  intro: "A cache trades freshness for speed. Most of the difficulty lies in what happens when an entry is missing, wrong, or wanted by everyone at once.",
  demo: { href: "/#redis", label: "Run the cache lab" },
  groups: [
    { name: "Reading and writing", topics: [
      ["Cache-aside", "The application reads the cache, falls back to the database and fills the entry. A slow reader can write back an old value after an update."],
      ["Read-through and write-through", "The cache itself loads misses and passes writes to the store synchronously. Simpler callers, but each write waits for both."],
      ["Write-back", "Acknowledge once the cache has the write and flush later. Fast and good at merging repeated writes, but a crash loses what was not flushed."],
      ["Refresh-ahead", "Reload popular entries shortly before they expire so readers never wait. Work is wasted on entries nobody asks for again."],
      ["Cache-key design", "Include everything that changes the answer, such as tenant, locale and schema version. A missing part serves the wrong data; an extra one lowers the hit rate."],
      ["Cache warming", "Load likely keys before sending traffic to a new node. An empty cache after a deploy can push full load onto the database."],
      ["Negative caching", "Store the fact that something does not exist, with a short TTL, so repeated lookups of missing keys do not reach the database."],
    ] },
    { name: "Freshness", topics: [
      ["TTL and expiry", "The TTL is the longest staleness you accept if invalidation fails. Add random spread so keys written together do not expire together."],
      ["Cache invalidation", "Deleting the key after the database commit is safer than updating it, because two concurrent updates can land in the cache in the wrong order."],
      ["Stale reads", "Decide per field how old is acceptable. A profile photo can lag by minutes; a balance used to approve a payment should not come from a cache."],
      ["Lease-based invalidation", "In Facebook's Memcache design, a miss hands out a token and an invalidation cancels it, so a slow reader cannot store an outdated value."],
      ["Multi-layer cache consistency", "An entry removed from Redis may live on in process memory and the CDN. Keep inner layers' TTLs very short or broadcast invalidations."],
      ["HTTP caching with ETag and Cache-Control", "Cache-Control says how long to reuse a response. An ETag lets the client revalidate and get an empty 304 if nothing changed."],
    ] },
    { name: "Under pressure", topics: [
      ["Eviction with LRU, LFU, FIFO and random", "LRU favours recent use, and one large scan can flush it. LFU keeps popular items but needs ageing to forget old favourites."],
      ["W-TinyLFU admission", "Before admitting a new item, compare its estimated frequency with the item it would evict. A small sketch holds the counts cheaply."],
      ["Cache stampede and request coalescing", "When a hot key expires, let one request rebuild it while the rest wait or take the stale value. Otherwise all hit the database."],
      ["Probabilistic early expiration", "Each reader may refresh a little early, with rising probability as expiry nears, so one of them usually rebuilds without any lock."],
      ["Hot keys", "One key can exceed a single node's capacity, and adding nodes does not help. Copy it under several names or hold it in process memory."],
    ] },
    { name: "Running a cache fleet", topics: [
      ["CPU, process, distributed and CDN caches", "Each layer out is larger and slower: nanoseconds in the CPU, about a millisecond across a data centre, tens over the internet."],
      ["Consistent hashing for cache nodes", "Adding a node to N moves about 1/(N+1) of the keys, where hash modulo N would move nearly all and empty the cache."],
      ["Redis clustering and replication", "Keys map to 16,384 slots spread over primaries. Replication is asynchronous, so a failover can lose writes that were already acknowledged."],
      ["Cache failure behaviour", "If the cache goes down, the database may not survive the full load. Cap the fall-through traffic and test this case on purpose."],
      ["Privacy and tenant isolation in caches", "Put the tenant in every key and mark personal responses private, or a shared cache will eventually show one user's data to another."],
    ] },
  ],
} satisfies Area;
