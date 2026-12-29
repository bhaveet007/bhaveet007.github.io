/** The five lines of the site's map. Each build and topic area belongs to one. */
export type Rail = "money" | "data" | "dist" | "traffic" | "ai";
export type BuildMeta = {
  slug: string; name: string; rail: Rail;
  /** One plain sentence: what goes wrong in the real world without this. */ problem: string;
  /** Two or three sentences: what was built and how it solves the problem. */ summary: string;
  /** Three or four things to try in the demo, as instructions. */ tryThis: string[];
  /** Design decisions, each with its reason. */ decisions: [string, string][];
  /** What this deliberately does not do, or where the browser version differs from production. */ limits: string[];
  /** Exact topic names from data/topics.json that the engine really implements. */ topics: string[];
  /** A short, real excerpt of engine.ts worth reading. */ excerpt: string;
};
