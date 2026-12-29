import type { Area } from "./types";
export default {
  slug: "api-design", title: "API design", rail: "traffic",
  intro: "An API is a promise to people you may never meet. The hard parts are what happens on retries, on errors and in the third year.",
  demo: "own",
  groups: [
    { name: "Style and shape", topics: [
      ["Resource-oriented REST design", "Name things, not actions, and let methods carry the verb. When an action fits no resource, make one, such as a refund."],
      ["RPC and gRPC", "Calls map to methods with typed messages and support streaming. Browsers cannot speak native gRPC, so they need a proxy or another protocol."],
      ["AIP: Google API improvement proposals", "A public set of numbered rules for names, standard methods and pagination. Its value is that every API answers common questions the same way."],
      ["OpenAPI and contract-first design", "Agree on the description before coding, then generate clients and checks from it. Test the server against it, or the two will drift."],
      ["GraphQL federation", "Each team owns part of one graph and a router plans the query across them. A careless link can cause many calls between services."],
      ["API gateway responsibilities", "Put authentication, limits and routing at the edge. Business rules placed there turn the gateway into a bottleneck that every team must change."],
      ["Service ownership and contracts", "Each API needs one owning team, a stated reliability target and a contact. Shared database tables are a contract that nobody agreed to."],
    ] },
    { name: "Reading data", topics: [
      ["Pagination: offset, cursor, keyset", "Offsets shift when rows are added and get slower with depth. Keyset pages continue after the last seen key, but need a unique sort order."],
      ["Filtering, sorting, field selection", "Allow only fields backed by an index. An open filter language lets one customer write the query that slows everyone."],
      ["Partial responses and field masks", "A mask lists the fields to read or change. On updates it separates clearing a field from simply not mentioning it."],
    ] },
    { name: "Changing data safely", topics: [
      ["Idempotency keys", "The client sends one key per intended action and the server stores the result. The same key with a different body should be an error."],
      ["Optimistic concurrency / ETags", "The client returns the version it read in If-Match. If the resource has changed since, the server answers 412 and nothing is overwritten."],
      ["Bulk APIs", "Decide whether a batch is all or nothing. If parts can fail, return a result for each item, in order, and cap the size."],
      ["Batch and streaming endpoints", "Batching saves round trips and streaming shows results early. A stream that fails midway has already sent a 200, so errors must travel inside it."],
      ["Long-running operations", "Reply at once with an operation the client can poll or cancel. State how long finished results are kept, and make starting safe to repeat."],
      ["Webhooks and signature verification", "Sign the raw body with a timestamp and compare in constant time. Deliveries repeat and arrive out of order, so receivers need event IDs."],
    ] },
    { name: "Protection and failure", topics: [
      ["Authentication and authorisation", "First establish who is calling, then check that caller against this very object. Missing object checks are among the most common API holes."],
      ["Request validation", "Reject bad input at the edge and report every problem at once with its field. Unknown fields should not silently be ignored on writes."],
      ["Error model and error codes", "Give a stable code for programs, a message for people and a request ID for support. Say plainly whether retrying can help."],
      ["Rate limits and quotas", "Limits protect the service from bursts, and quotas share capacity over a longer time. Return 429 and when to try again."],
      ["Timeouts and cancellation", "Pass the remaining deadline downstream so nobody works on an answer that is no longer wanted. A timed-out write may still have succeeded."],
    ] },
    { name: "Living with change", topics: [
      ["Backward compatibility", "Adding an optional field is safe, but adding an enum value can break strict clients. Tightening validation is a breaking change too."],
      ["API versioning", "A version in the path is easy to see and route. Every live version must be run and secured, so change without a new one when possible."],
      ["API deprecation policy", "Announce a date, send Deprecation and Sunset headers, and contact the callers still seen in logs. Short planned outages find those who missed it."],
    ] },
  ],
} satisfies Area;
