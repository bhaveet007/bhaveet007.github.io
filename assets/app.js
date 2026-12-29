"use strict";
{
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const fmt = n => Math.round(n).toLocaleString("en-IN");
const calm = matchMedia("(prefers-reduced-motion: reduce)");

/* Theme */
const root = document.documentElement, dark = () => root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
const paintTheme = () => { $("theme").textContent = dark() ? "Light" : "Dark"; };
try { const t = localStorage.getItem("theme"); if (t === "dark" || t === "light") root.dataset.theme = t; } catch {}
$("theme").onclick = () => { root.dataset.theme = dark() ? "light" : "dark"; try { localStorage.setItem("theme", root.dataset.theme); } catch {} paintTheme(); };
paintTheme();

/* Work history and older projects */
for (const j of JOBS) {
  const title = el("span", {}, el("b", { textContent: j.org }), el("i", { textContent: j.role }));
  const list = el("ul", {}, ...j.did.map(t => el("li", { textContent: t })));
  if (j.past) list.append(el("li", { textContent: "Earlier titles here: " + j.past }));
  $("jobs").append(el("details", { open: !!j.open }, el("summary", {}, el("span", { textContent: j.dates }), title), list));
}
for (const [name, href, what] of OLD) $("old").append(el("li", {}, el("a", { href, textContent: name }), " " + what));

/* Pipeline simulation: 4 partitions, 4 consumers, partitions move to a live consumer after a rebalance */
const CAP = 25000, N = 4, cv = $("pipe"), ctx = cv.getContext("2d");
const alive = Array(N).fill(true), owner = [0, 1, 2, 3], queue = Array(N).fill(0);
let rate = 50000, total = 0, rebalance = 0, dots = [], W = 0, H = 0, last = 0, seen = true, acc = 0;
const y = i => H * (i + .5) / N, narrow = () => W < 700;
const X = () => narrow() ? { p: .05, k0: .2, k1: .42, c: .56, s: .95 } : { p: .04, k0: .16, k1: .46, c: .58, s: .74 };
const btns = alive.map((_, i) => {
  const b = el("button", { type: "button", onclick: () => { alive[i] = !alive[i]; rebalance = 1.2; label(); } });
  b.style.top = (i + .5) * 100 / N + "%"; $("cons").append(b); return b;
});
const label = () => btns.forEach((b, i) => { b.textContent = alive[i] ? `Consumer ${i + 1}` : `Restart ${i + 1}`; b.setAttribute("aria-pressed", String(!alive[i])); b.setAttribute("aria-label", alive[i] ? `Kill consumer ${i + 1}` : `Restart consumer ${i + 1}`); });
const assign = () => { const live = alive.flatMap((a, i) => a ? [i] : []); for (let p = 0; p < N; p++) owner[p] = !live.length ? -1 : alive[p] ? p : live[p % live.length]; };
const size = () => { const d = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); $("cons").style.cssText = `position:absolute;left:0;right:0;top:0;height:${H}px`; draw(); };
function step(dt) {
  if (rebalance > 0 && (rebalance -= dt) <= 0) assign();
  const load = Array(N).fill(CAP * dt);
  for (let p = 0; p < N; p++) queue[p] += rate / N * dt;
  for (let pass = 0; pass < N; pass++) for (let p = 0; p < N; p++) {
    const o = owner[p]; if (o < 0 || !alive[o]) continue;
    const n = Math.min(queue[p], load[o], CAP * dt / N); queue[p] -= n; load[o] -= n; total += n;
  }
  acc += dt * (rate / 1000) * .9;
  while (acc > 1) { acc--; if (dots.length < 400) dots.push({ p: Math.random() * N | 0, t: 0, v: .75 + Math.random() * .5, o: -1 }); }
  for (const d of dots) {
    const full = Math.min(queue[d.p] / 60000, .9), stop = 1.95 - full * .8, o = owner[d.p], stuck = o < 0 || !alive[o] || rebalance > 0;
    if (d.t < 2 && d.t + d.v * dt * 1.6 >= stop && (stuck || Math.random() < full * .9)) { d.t = Math.max(d.t, Math.min(d.t + d.v * dt, stop)); continue; }
    d.t += d.v * dt * 1.6; if (d.t >= 2 && d.o < 0) d.o = Math.max(o, 0);
  }
  dots = dots.filter(d => d.t < 4);
}
function draw() {
  const x = X(); ctx.clearRect(0, 0, W, H); ctx.lineWidth = 1; ctx.font = "600 14px Archivo, sans-serif";
  for (let p = 0; p < N; p++) {
    const hot = Math.min(queue[p] / 60000, 1), h = 34;
    ctx.fillStyle = "#1a3528"; ctx.fillRect(W * x.k0, y(p) - h / 2, W * (x.k1 - x.k0), h);
    ctx.fillStyle = "#c2432f"; ctx.fillRect(W * x.k1 - W * (x.k1 - x.k0) * hot, y(p) - h / 2, W * (x.k1 - x.k0) * hot, h);
    ctx.strokeStyle = "#4d7a62"; ctx.strokeRect(W * x.k0, y(p) - h / 2, W * (x.k1 - x.k0), h);
    if (owner[p] >= 0 && alive[owner[p]]) { ctx.strokeStyle = "#5e8f75"; ctx.beginPath(); ctx.moveTo(W * x.k1, y(p)); ctx.lineTo(W * x.c, y(owner[p])); ctx.stroke(); }
    ctx.fillStyle = "#cfe2d5"; ctx.fillText(narrow() ? `P${p + 1}` : `Partition ${p + 1}`, W * x.k0, y(p) - h / 2 - 7);
  }
  ctx.fillStyle = "#cfe2d5";
  if (!narrow()) { ctx.fillText("Producers", W * x.p - 22, H / 2 + 40); ctx.textAlign = "center"; ctx.fillText("Store", W * x.s, H / 2 + 34); ctx.textAlign = "left"; }
  ctx.strokeStyle = "#9fc6ad"; for (const n of [x.p, x.s]) { ctx.beginPath(); ctx.arc(W * n, H / 2, 11, 0, 7); ctx.stroke(); }
  ctx.fillStyle = "#e3eddc";
  for (const d of dots) {
    const i = d.t | 0, f = d.t - i, o = d.o < 0 ? Math.max(owner[d.p], 0) : d.o; let a, b, c, e;
    if (i === 0) { a = x.p; b = x.k0; c = H / 2; e = y(d.p); } else if (i === 1) { a = x.k0; b = x.k1; c = e = y(d.p); }
    else if (i === 2) { a = x.k1; b = x.c; c = y(d.p); e = y(o); } else { a = x.c; b = x.s; c = y(o); e = H / 2; }
    ctx.beginPath(); ctx.arc(W * (a + (b - a) * f), c + (e - c) * f, 3, 0, 7); ctx.fill();
  }
}
function report() {
  const lag = queue.reduce((a, b) => a + b, 0), live = alive.filter(Boolean).length, cap = live * CAP;
  $("done").textContent = fmt(total); $("lag").textContent = fmt(lag);
  $("status").textContent = !live ? "Every consumer is down. Events wait in Kafka, and none are lost." : rebalance > 0 ? "Rebalancing partitions across the live consumers." : cap < rate ? `${live} consumer${live > 1 ? "s" : ""} can't keep up, so the queue is growing.` : lag > rate * .1 ? "Catching up on the backlog." : live < N ? `${live} consumer${live > 1 ? "s are" : " is"} covering all four partitions.` : "All four consumers are keeping up.";
}
$("rate").oninput = e => { rate = +e.target.value; $("rateOut").textContent = fmt(rate); };
let shown = 0;
const frame = t => { const dt = Math.min((t - last) / 1000 || 0, .05); last = t; if (seen && !document.hidden) { step(dt); if (!calm.matches || t - shown > 240) draw(); if (t - shown > 240) { report(); shown = t; } } requestAnimationFrame(frame); };
new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe($("sim"));
const simSize = new ResizeObserver(size); simSize.observe(cv);
label(); requestAnimationFrame(frame);

/* Résumé search: BM25 over the lines shown on this page */
const DOCS = [...JOBS.flatMap(j => j.did.map(t => [`${j.org}, ${j.role}, ${j.dates}`, t])), ...EXTRA].map(([src, text]) => ({ src, text }));
const STOP = new Set("a an and the of to in on for with has have had he his him is are was were do does did you your i my what where when which who how any about work worked works know knows use used using can bhaveet kumar experience tell me ever at by it that from been".split(" "));
const SAME = { golang: "go", js: "javascript", ts: "typescript", node: "nodejs", "node.js": "nodejs", postgres: "postgresql", payments: "transfers", fintech: "financial", finance: "financial", banking: "bank", mentor: "mentoring", mentored: "mentoring", team: "engineers", lead: "led", leadership: "led", degree: "education", study: "education", college: "education", scale: "scaled", retrieval: "rag", stocks: "trading", awards: "won", award: "won" };
const toks = s => (s.toLowerCase().replace(/node\.js/g, "nodejs").match(/[a-z0-9]+/g) || []).map(t => SAME[t] || t).filter(t => !STOP.has(t));
for (const d of DOCS) d.t = toks(d.text + " " + d.src);
const avg = DOCS.reduce((a, d) => a + d.t.length, 0) / DOCS.length;
function search(q) {
  const terms = [...new Set(toks(q))];
  return { terms, hits: DOCS.map(d => ({ d, s: terms.reduce((s, w) => { const f = d.t.filter(t => t === w).length, n = DOCS.filter(x => x.t.includes(w)).length; return f ? s + Math.log(1 + (DOCS.length - n + .5) / (n + .5)) * f * 2.2 / (f + 1.2 * (.25 + .75 * d.t.length / avg)) : s; }, 0) })).filter(h => h.s > 0).sort((a, b) => b.s - a.s).slice(0, 3) };
}
function ask(q) {
  $("q").value = q; const { terms, hits } = search(q), out = $("answers"); out.replaceChildren();
  if (!hits.length) return out.append(el("li", { textContent: "Nothing on my résumé matches that. Email me and I'll give you a straight answer." }));
  for (const { d } of hits) {
    const li = el("li");
    for (const part of d.text.split(/(Node\.js|[A-Za-z0-9]+)/)) li.append(part && terms.includes(toks(part)[0]) ? el("mark", { textContent: part }) : part);
    li.append(el("cite", { textContent: d.src })); out.append(li);
  }
}
$("askForm").onsubmit = e => { e.preventDefault(); if ($("q").value.trim()) ask($("q").value); };
for (const c of ["Kafka", "Go", "Trading platform", "AI and MCP", "AWS", "Mentoring", "Video KYC", "Python", "Uptime"]) $("chips").append(el("button", { type: "button", textContent: c, onclick: () => ask(c) }));
ask("Kafka");

/* Ledger model: balances are never stored, only derived from the journal */
const OPEN = { Asha: 5000, Ravi: 2000 }, journal = []; let mem = { ...OPEN }, lastReq = null, down = false, seq = 0;
const apply = t => { mem.Asha -= t.amt; mem.Ravi += t.amt; };
const show = () => { $("balA").textContent = "₹" + fmt(mem.Asha); $("balB").textContent = "₹" + fmt(mem.Ravi); };
const row = t => { const r = [["Asha", fmt(t.amt), ""], ["Ravi", "", fmt(t.amt)]].map(c => { const tr = el("tr", { className: "new" }); for (const v of [t.key, ...c]) tr.append(el("td", { textContent: v })); return tr; }); $("rows").prepend(...r); };
const post = req => {
  if (journal.some(t => t.key === req.key)) return `Key ${req.key} is already in the journal, so nobody pays twice.`;
  if (req.amt > mem.Asha) return "Asha doesn't have enough money, so nothing was written.";
  journal.push(req); apply(req); row(req); show(); return `Journaled as ${req.key}, then acknowledged. Debits equal credits.`;
};
const say = t => { $("say").textContent = t; };
$("send").onclick = () => { const amt = Math.floor(+$("amt").value); if (!(amt > 0)) return say("Enter an amount of at least ₹1."); lastReq = { key: "tx-" + ++seq, amt }; say(post(lastReq)); };
$("retry").onclick = () => say(lastReq ? post(lastReq) : "Send a transfer first, then retry it.");
const lock = v => { down = v; $("book").classList.toggle("down", v); for (const id of ["send", "retry", "crash"]) $(id).disabled = v; };
$("crash").onclick = () => {
  if (down) return; lock(true); mem = { ...OPEN }; $("balA").textContent = $("balB").textContent = "–"; say("Server down. Memory is gone, but the journal is on disk.");
  setTimeout(() => { for (const t of journal) apply(t); show(); lock(false); say(`Replayed ${journal.length} transfer${journal.length === 1 ? "" : "s"} from the journal. Every balance is back.`); }, 1300);
};
$("send").click();

$("copy").onclick = async () => { try { await navigator.clipboard.writeText("bhaveetkumar0@gmail.com"); $("copy").textContent = "Copied"; } catch { $("copy").textContent = "Copy failed"; } setTimeout(() => { $("copy").textContent = "Copy email"; }, 1800); };
}
