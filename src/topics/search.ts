import type { Area } from "./types";

export default {
  slug: "search", title: "Search and information retrieval", rail: "data",
  intro: "Search has to find the right few documents among millions in milliseconds, and then put the best one first. Those are two different problems.",
  demo: { href: "/builds/search-engine", label: "Try the search engine" },
  groups: [
    { name: "Building the index", topics: [
      ["Inverted indexes", "Map each term to the sorted list of documents containing it. A query then reads a few lists instead of every document."],
      ["Tokenisation and analyzers", "Text is split, lowercased and perhaps stemmed. Queries must go through a matching analyzer, or correct words will find nothing."],
      ["Distributed indexing", "Splitting by document keeps updates local but queries every shard. Splitting by term queries fewer shards and makes updates and hot terms painful."],
      ["Index refresh and segment merging", "New documents become searchable when a small segment is opened. Frequent refresh means more segments, slower queries and more merging."],
      ["Crawl freshness and deduplication with SimHash", "Revisit pages by how often they change. SimHash gives similar pages fingerprints that differ in few bits, so near copies can be dropped."],
    ] },
    { name: "Ranking", topics: [
      ["Ranking and relevance", "Usually two stages: a cheap score selects hundreds of candidates, then a costly model orders them. A document missed first cannot be recovered."],
      ["TF-IDF", "Words frequent in this document but rare overall count most. Raw counts let a repeated word dominate, which BM25 corrects."],
      ["BM25", "Adds saturation, so the tenth repeat adds little, and adjusts for document length. It is still a hard baseline to beat."],
      ["PageRank", "A page matters if important pages link to it. It is computed ahead of time, independent of the query, and link farms try to exploit it."],
      ["Learning to rank", "Train a model to order results from many features. Click data is biased towards whatever was already shown at the top."],
      ["Evaluation with precision, recall, NDCG and latency", "Precision counts junk shown, recall counts good results missed, NDCG rewards the right order. Track latency too, since slow results go unread."],
    ] },
    { name: "Understanding the query", topics: [
      ["Autocomplete", "Precompute the best completions for each prefix. Answers must beat the next keystroke, and late replies to old input must be ignored."],
      ["Prefix and fuzzy search", "Prefixes scan a range of the sorted term list. Fuzzy matching allows one or two edits, and very short words then match far too much."],
      ["Query understanding and spell correction", "Correct using what is likely in your own index, not a general dictionary, or product names get corrected into ordinary words."],
      ["Query planning", "Start from the rarest term to shrink the candidate set, and skip blocks that cannot reach the current top results."],
    ] },
    { name: "Serving at scale", topics: [
      ["Shard routing", "Routing by tenant lets a query touch one shard. One very large tenant then makes that shard hot."],
      ["Search consistency", "Replicas refresh at different moments, so results may shift between pages. Pin a session to a replica or a point-in-time view."],
      ["Caching search results", "A few queries make up much of the traffic. Personalised or permission-filtered results must include that in the key, which lowers the hit rate."],
    ] },
    { name: "Vector search", topics: [
      ["HNSW and IVF-PQ indexes", "HNSW walks a layered graph and is fast but memory-hungry. IVF-PQ searches nearby clusters of compressed vectors, giving up some recall for size."],
      ["Vector retrieval and hybrid search", "Vectors find paraphrases and keywords find exact names and codes. Using both covers what each one misses."],
      ["Reciprocal rank fusion", "Merge lists by adding 1 / (k + rank), often with k = 60. It uses positions only, so scores on different scales do not matter."],
    ] },
  ],
} satisfies Area;
