/** Each author has a colour and an underline style, so authorship never depends on colour alone. */
export const PEOPLE = [
  { site: "Asha", fill: "bg-data/20", line: "border-data", style: "border-solid", dot: "bg-data", ink: "var(--color-data)" },
  { site: "Ravi", fill: "bg-traffic/20", line: "border-traffic", style: "border-dashed", dot: "bg-traffic", ink: "var(--color-traffic)" },
  { site: "Meera", fill: "bg-money/20", line: "border-money", style: "border-dotted", dot: "bg-money", ink: "var(--color-money)" },
] as const;
export const SITES = PEOPLE.map((p) => p.site as string);
export const person = (site: string) => PEOPLE.find((p) => p.site === site)!;
