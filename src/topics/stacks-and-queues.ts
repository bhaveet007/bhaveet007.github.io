import type { Area } from "./types";
export default {
  slug: "stacks-and-queues", title: "Stacks and queues", rail: "data", demo: "own",
  intro: "Restricting where items enter and leave makes order a guarantee. The same two ideas run parsers, schedulers, message buffers and several linear-time array tricks.",
  groups: [
    { name: "Building them", topics: [
      ["Stack and queue implementations", "An array makes a good stack. For a queue, removing from the front of a plain array may shift every item, so use a ring."],
      ["Min stack", "Store the minimum so far beside each value. Popping then restores the previous minimum without any search."],
      ["Queue from stacks and stack from queues", "Pour an input stack into an output stack only when the output is empty. Each item moves at most twice, so cost is amortised constant."],
      ["Circular buffers", "Head and tail wrap around a fixed array, so nothing shifts. Keep a count or a spare slot to tell full from empty."],
    ] },
    { name: "Monotonic structures", topics: [
      ["Monotonic stacks", "Before pushing, pop everything the new value beats. Each item is pushed and popped at most once, so a full pass is linear."],
      ["Next greater and next smaller element", "Items wait on the stack until a value resolves them. Store indexes instead of values so that distances are available."],
      ["Largest rectangle in a histogram", "When a shorter bar arrives, each popped bar's best width is known. A final zero-height bar clears whatever is left."],
      ["Monotonic deque for sliding maximum", "Drop smaller values from the back and expired ones from the front. The front is always the maximum of the current window."],
      ["Counting contributions", "Count how many subarrays have each item as their minimum. Make one side strict, or equal values are counted twice."],
    ] },
    { name: "Parsing", topics: [
      ["Valid parentheses and expression parsing", "Push each opener and match every closer with the top. The stack must also be empty at the end."],
      ["A calculator with precedence", "Hold an operator back until one of equal or lower precedence arrives. Right-associative operators such as powers need a strict comparison instead."],
    ] },
    { name: "Queues at work", topics: [
      ["Breadth-first queue patterns", "Record the queue length at the start of each level, then process exactly that many items to keep levels apart."],
      ["Producer and consumer queues", "A queue absorbs short bursts, but it cannot fix a consumer that is slower on average. The backlog and the delay just grow."],
      ["Bounded blocking queue", "A full queue makes producers wait, which passes pressure upstream. Recheck the condition in a loop after waking, since another thread may have won."],
      ["Priority queue versus FIFO queue", "Priority lets urgent work jump ahead but can starve the rest. Raising priority with waiting time prevents that."],
    ] },
  ],
} satisfies Area;
