export type Protocol = "h1" | "h2" | "h3";
export const FILES = [{ name: "page", packets: 3 }, { name: "styles", packets: 3 }, { name: "script", packets: 5 }, { name: "photo", packets: 5 }];
export type Packet = { file: number; part: number; sent: number; arrives: number; usable: number; lost: boolean; held: boolean };
/** Packet order on one connection. HTTP/1.1 finishes a response before the next; the others take turns between files. */
function order(p: Protocol) {
  const out: { file: number; part: number }[] = [];
  if (p === "h1") FILES.forEach((f, file) => { for (let part = 0; part < f.packets; part++) out.push({ file, part }); });
  else for (let part = 0; part < Math.max(...FILES.map((f) => f.packets)); part++) FILES.forEach((f, file) => { if (part < f.packets) out.push({ file, part }); });
  return out;
}
export const TOTAL = FILES.reduce((a, f) => a + f.packets, 0);
/** One packet leaves per tick. A lost packet is resent one round trip later. `lost` lists positions in sending order. */
export function transfer(protocol: Protocol, lost: number[], rtt: number) {
  const packets: Packet[] = []; let clock = 0;
  order(protocol).forEach(({ file, part }, i) => {
    // Without pipelining, HTTP/1.1 asks for the next file only after the previous one is complete.
    if (protocol === "h1" && part === 0 && file > 0) clock = Math.max(...packets.map((p) => p.usable)) + rtt / 2;
    const isLost = lost.includes(i), arrives = clock + rtt / 2 + (isLost ? rtt : 0);
    // TCP hands over bytes strictly in order across the connection. QUIC keeps order only within each stream.
    const before = packets.filter((p) => protocol !== "h3" || p.file === file).map((p) => p.usable);
    const usable = Math.max(arrives, ...before);
    packets.push({ file, part, sent: clock, arrives, usable, lost: isLost, held: usable > arrives }); clock++;
  });
  const finish = FILES.map((_, f) => Math.max(...packets.filter((p) => p.file === f).map((p) => p.usable)));
  return { packets, finish, held: packets.filter((p) => p.held).length };
}
