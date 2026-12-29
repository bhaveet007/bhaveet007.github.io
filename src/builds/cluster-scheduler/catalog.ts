/** An invented online shop. CPU is in cores, memory in GB, prices in rupees an hour. */
export type ServiceName = "checkout" | "fraud" | "web" | "search" | "reports";
export type Team = "shop" | "discovery" | "data";
export type Machine = "small" | "large";
export type Spec = {
  team: Team; /** Higher wins when there isn't room for everyone. */ priority: number;
  /** Reserved for each copy. */ cpu: number; mem: number; /** The most CPU a copy may borrow. */ limit: number;
  /** Requests a second one core can answer. 0 means background work. */ perCore: number; load: number;
  start: number; min: number; max: number;
  /** Share of copies that planned changes must leave running. */ keep: number;
  /** Largest allowed difference between racks, or null for no rule. */ skew: number | null; oneper: "node" | null; allowReserved: boolean;
};
export const SERVICES: Record<ServiceName, Spec> = {
  checkout: { team: "shop", priority: 100, cpu: 1, mem: 1.5, limit: 2, perCore: 60, load: 200, start: 5, min: 4, max: 12, keep: 0.75, skew: 1, oneper: null, allowReserved: false },
  fraud: { team: "data", priority: 90, cpu: 2, mem: 4, limit: 3, perCore: 30, load: 78, start: 2, min: 2, max: 4, keep: 0.5, skew: 1, oneper: "node", allowReserved: true },
  web: { team: "shop", priority: 80, cpu: 0.5, mem: 1, limit: 1, perCore: 100, load: 260, start: 8, min: 4, max: 20, keep: 0.75, skew: 2, oneper: null, allowReserved: false },
  search: { team: "discovery", priority: 60, cpu: 1, mem: 3, limit: 2, perCore: 40, load: 104, start: 4, min: 3, max: 9, keep: 0.6, skew: null, oneper: "node", allowReserved: false },
  reports: { team: "data", priority: 10, cpu: 1.5, mem: 2, limit: 1.5, perCore: 0, load: 0, start: 5, min: 5, max: 5, keep: 0.2, skew: null, oneper: null, allowReserved: false },
};
export const QUOTA: Record<Team, number> = { shop: 20, discovery: 9, data: 16 };
export const MACHINES: Record<Machine, { cpu: number; mem: number; price: number }> = { small: { cpu: 4, mem: 8, price: 20 }, large: { cpu: 8, mem: 16, price: 36 } };
/** The letter is the zone. */
export const RACKS = ["A1", "A2", "B1", "B2"];
export const SLOTS = [1, 2, 3, 4];
/** With safety rules on, every rack keeps this many nodes so copies always have somewhere to spread to. */
export const NODES_KEPT_PER_RACK = 1;
