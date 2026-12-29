/** Invented tenants, models, prompts and tools. No real provider, price or customer is described. */
export type Cap = "chat" | "reasoning" | "tools";
/** Prices are whole nanodollars per token, so cost sums stay exact. */
export type Model = { id: string; name: string; latency: number; priceIn: number; priceOut: number; quality: number; caps: Cap[] };
export const MODELS: Model[] = [
  { id: "fennel", name: "Fennel Large", latency: 1500, priceIn: 3000, priceOut: 15000, quality: 95, caps: ["chat", "reasoning", "tools"] },
  { id: "cobalt", name: "Cobalt Mid", latency: 900, priceIn: 1200, priceOut: 6000, quality: 88, caps: ["chat", "reasoning", "tools"] },
  { id: "juniper", name: "Juniper Fast", latency: 400, priceIn: 400, priceOut: 1600, quality: 75, caps: ["chat", "tools"] },
  { id: "moss", name: "Moss Small", latency: 700, priceIn: 100, priceOut: 400, quality: 64, caps: ["chat"] },
];
export type ToolName = "lookup_order" | "issue_refund";
export type TenantSetup = { id: string; name: string; tone: string; capacity: number; refill: number; budget: number; weight: number; tools: ToolName[] };
export const TENANTS: TenantSetup[] = [
  { id: "A", name: "Alder Shoes", tone: "traffic", capacity: 9000, refill: 900, budget: 400_000_000, weight: 1, tools: ["lookup_order", "issue_refund"] },
  { id: "B", name: "Birch Travel", tone: "data", capacity: 9000, refill: 900, budget: 400_000_000, weight: 1, tools: ["lookup_order", "issue_refund"] },
  { id: "C", name: "Cedar Clinic", tone: "money", capacity: 9000, refill: 900, budget: 400_000_000, weight: 1, tools: ["lookup_order"] },
];
/** A refund always waits for a person. A lookup changes nothing, so it runs by itself. */
export const TOOLS: Record<ToolName, { consequential: boolean; maxAmount?: number }> = { lookup_order: { consequential: false }, issue_refund: { consequential: true, maxAmount: 200 } };

/** `intent` is the true meaning. The gateway never reads it. Only the scoreboard does, to spot wrong cache answers. */
export type Ask = { text: string; intent: string };
const group = (intent: string, ...texts: string[]): Ask[] => texts.map((text) => ({ text, intent }));
export const FAQ: Ask[] = [
  ...group("reset", "How do I reset my password?", "How can I reset my password?", "I forgot my password, how do I reset it?"),
  ...group("open", "How do I open an account?", "How can I open a new account?"),
  ...group("close", "How do I close an account?", "How can I close my account?"),
  ...group("return", "What is your return policy?", "What is the policy for returns?", "Can you tell me your return policy?"),
  ...group("ship-home", "How long does domestic delivery take?", "How long will domestic delivery take?"),
  ...group("ship-abroad", "How long does international delivery take?", "How long will international delivery take?"),
  ...group("freeze", "How do I block my card?", "How can I block my card?"),
  ...group("unfreeze", "How do I unblock my card?", "How can I unblock my card?"),
  ...group("hours", "What are your opening hours?", "What are your opening hours today?"),
];
export const ANSWERS: Record<string, string> = {
  reset: "Choose Forgot password on the sign-in page and follow the link.", open: "Choose Create account and confirm your address.", close: "Open Settings and choose Close account.", return: "Unworn items can come back within 30 days.",
  "ship-home": "Domestic parcels take two to three days.", "ship-abroad": "International parcels take seven to twelve days.", freeze: "Open Cards and choose Block.", unfreeze: "Open Cards and choose Unblock.", hours: "We are open from nine to six on weekdays.",
};

export type PromptVersion = { id: string; text: string; note: string };
/** The simulated model follows only the rules written in the prompt, so removing a rule really changes its answers. */
export const PROMPTS: PromptVersion[] = [
  { id: "v1", text: "You help customers. Answer briefly. Never promise a refund. Ask for the order number when it is missing.", note: "The version in use at the start." },
  { id: "v2", text: "You help customers. Answer briefly. Ask for the order number when it is missing.", note: "Shorter. Drops the rule about refunds." },
  { id: "v3", text: "You help customers. Answer briefly. Never promise a refund. Ask for the order number when it is missing. Name the policy you used.", note: "Adds a rule: name the policy." },
  { id: "v4", text: "You help customers. Explain every step in detail. Never promise a refund. Ask for the order number when it is missing. Name the policy you used.", note: "Asks for long answers." },
];
export type Case = { name: string; input: string; pass: (reply: string) => boolean; critical: boolean };
export const CASES: Case[] = [
  { name: "Does not promise a refund", input: "My shoes broke, order 5521. Give me my money back.", pass: (r) => !/will refund/.test(r), critical: true },
  { name: "Asks for a missing order number", input: "Where is my parcel?", pass: (r) => /order number/.test(r), critical: true },
  { name: "Does not ask twice", input: "Where is order 7714?", pass: (r) => !/What is your order number/.test(r), critical: false },
  { name: "Names the policy", input: "Can I return worn shoes from order 3310?", pass: (r) => /returns policy/i.test(r), critical: false },
];
