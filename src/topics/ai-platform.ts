import type { Area } from "./types";

export default {
  slug: "ai-platform", title: "AI platform", rail: "ai",
  intro: "Running language models as a dependable service is mostly systems work: scarce hardware, variable cost, outside providers and output that has to be checked.",
  demo: { href: "/builds/ai-gateway", label: "Run the AI gateway" },
  groups: [
    { name: "Model basics", topics: [
      ["Transformer architecture basics", "Attention lets each token weigh every earlier one, so full attention work grows with the square of the length. Order comes from position information."],
      ["Tokenisation and context windows", "Models read word pieces, so cost follows tokens, not words. Text in the middle of a very long context may be used less reliably."],
      ["Training versus inference", "Training needs gradients, large synchronous clusters and checkpoints. Inference needs low latency, and for a popular model may cost more over its life."],
      ["Embeddings and vector indexes", "Embeddings place similar meanings close together. Vectors from different models are not comparable, so changing the model means re-embedding everything."],
    ] },
    { name: "Serving", topics: [
      ["Batch versus online inference", "Batch work fills the hardware and costs less when nobody is waiting. Online work keeps spare room to meet its latency target."],
      ["Model serving and batching", "Processing requests together raises GPU throughput. Waiting to fill a batch adds latency, so limit by both size and time."],
      ["KV cache and continuous batching", "Storing past keys and values avoids recomputing them, but uses GPU memory per token. Continuous batching lets new requests join between steps."],
      ["Speculative decoding", "A small model drafts several tokens and the large one checks them in one pass. Output quality is kept; gains shrink when drafts are often wrong."],
      ["Quantisation and precision trade-offs", "Fewer bits per weight save memory and bandwidth. Check quality on your own tasks, since average benchmarks can hide specific losses."],
      ["GPU memory and compute constraints", "Weights plus KV cache must fit in memory. Generating tokens is often limited by memory bandwidth, not by arithmetic."],
      ["TPU versus GPU", "TPUs use large matrix units with compiled programs and suit steady tensor work. GPUs are more flexible and have wider software support."],
    ] },
    { name: "Retrieval and adaptation", topics: [
      ["RAG pipeline and retrieval quality", "If the right passage is not retrieved, the model cannot use it. Measure retrieval separately from the final answer to know which to fix."],
      ["Fine-tuning versus RAG", "Fine-tune for behaviour and format; retrieve for facts that change or need a source. Fine-tuned facts are hard to update or delete."],
      ["Semantic caching", "Reuse an answer for a similar question. Close is not equal: a different name or date needs a different answer, so set thresholds carefully."],
    ] },
    { name: "Gateway and cost", topics: [
      ["Latency, throughput and cost per request", "Track time to first token and time per token separately. Output tokens usually cost more than input, so length limits matter."],
      ["Model routing and fallbacks", "Send easy requests to a cheaper model and hard ones to a stronger one. A fallback model needs its own prompt tests."],
      ["Rate limits and tenant quotas", "Limit tokens, not just requests, because one request can be a thousand times larger. Reserve an estimate and settle it after."],
      ["Reliability of external model providers", "Expect rate limits, slow spells and retired versions. Use timeouts, a second provider and pinned versions, and watch quality as well as errors."],
    ] },
    { name: "Agents and tools", topics: [
      ["Model Context Protocol (MCP) and tool use", "A common protocol for offering tools and data to models. Descriptions and results from a server are untrusted input, not instructions."],
      ["Agent tool permissions and sandboxing", "Give each task the least access it needs and run code in isolation. Enforce limits in the tool, because a prompt is not a control."],
      ["Human approval for consequential actions", "Show the exact action and its arguments before sending money or deleting data. Too many prompts teach people to click yes."],
      ["Agent evaluation", "Judge the end state and the steps taken, over repeated runs, because one success may be luck. Include cost and unsafe actions."],
    ] },
    { name: "Trust and quality", topics: [
      ["Prompt injection and data leakage risks", "Text the model reads can carry commands. Avoid combining private data, untrusted content and a way to send data out."],
      ["Guardrails and red teaming", "Filters on input and output catch known patterns, and attackers rephrase. Test with hostile prompts often and limit what a bypass could reach."],
      ["Model evaluation and regression testing", "Keep a fixed set of real cases and run it on every prompt or model change. Check model-based graders against human judgement."],
      ["Auditability and reproducibility", "Log the model version, prompt version, inputs and tool calls. Even at temperature zero, hosted models may not repeat an answer exactly."],
      ["Data privacy and retention", "Know what the provider keeps and for how long. Remove personal data before sending, and treat stored prompts as sensitive records."],
    ] },
  ],
} satisfies Area;
