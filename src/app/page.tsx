import { AgentRun, Graph } from "@/components/agents";
import { Code } from "@/components/code";
import { Hero, RequestLine } from "@/components/hero";
import { Journey } from "@/components/journey";
import { LabLine } from "@/components/lab-line";
import { Heading, Lab } from "@/components/lab";
import { Ops, SystemMap } from "@/components/lazy";
import { Nav } from "@/components/nav";
import { Approach, ContactForm, Projects } from "@/components/projects";
import { CacheLab } from "@/components/simulations/cache";
import { EventLoop } from "@/components/simulations/event-loop";
import { Kafka } from "@/components/simulations/kafka";
import { TransactionLab } from "@/components/simulations/transaction";
import { WorkerPool } from "@/components/simulations/worker-pool";
import { labs } from "@/content/labs";
import { profile } from "@/content/profile";
import { outbox, patterns } from "@/content/system";
import { Timetable } from "@/components/station-list";
import { builds as all } from "@/registry/builds";
import { areas } from "@/registry/topics";
import Link from "next/link";

const signals: [string, string][] = [["Metrics", "Numbers over time. Cheap to keep, and the first sign that something is wrong."], ["Logs", "What one component did. A correlation ID ties the lines of one request together."], ["Traces", "One request across every service, with the time spent in each."], ["SLIs and SLOs", "An SLI is what you measure, such as P95 latency. An SLO is the target you promise to meet."], ["Alerts", "Wake a person only for what customers feel, or soon will."]];
const why: [string, string][] = [["Orchestration", "Each agent has one job, a defined input and a defined output, so failures are easy to place."], ["Context", "Too little and an agent guesses. Too much costs money and hides the point. The graph picks what is relevant."], ["Validation", "Agents sound confident when they're wrong. Gates check the work, not the tone."], ["Human review", "A person approves the release, because a person is accountable for it."]];
const trace = `ctx, span := tracer.Start(ctx, "portfolio.query")
defer span.End()

rows, err := db.Query(ctx, sql, userID)
if err != nil {
	span.RecordError(err)
	log.ErrorContext(ctx, "query failed",
		"trace_id", span.SpanContext().TraceID(), "err", err)
}`;
const gate = `for (const gate of gates) {
  const result = await gate.check(change, contextFor(change));
  if (!result.passed) {
    return sendBack(change, gate.owner, result.reason);
  }
}
return requestHumanSignOff(change);`;
const List = ({ items }: { items: [string, string][] }) => <dl className="space-y-3">{items.map(([t, d]) => <div key={t}><dt className="inline font-semibold">{t}. </dt><dd className="inline text-soft">{d}</dd></div>)}</dl>;

const builds = all.map(({ slug, name, rail, problem }) => ({ slug, name, rail, problem })), topics = areas.reduce((n, a) => n + a.groups.reduce((m, g) => m + g.topics.length, 0), 0);
const BAND = "overflow-x-clip py-16 sm:py-20";

export default function Page() {
  return (
    <>
      <Nav />
      <main id="main">
        <Hero builds={builds} areas={areas.length} topics={topics} />
        <section id="projects" className={`${BAND} bg-raised/60`}><div className="shell"><Heading title="Projects you can run">Each one is a real engineering problem with a working engine behind it. They run in your browser, with nothing to install.</Heading>
          <div className="mt-8"><Timetable builds={builds} /></div><p className="mt-8 flex flex-wrap gap-3"><Link className="btn" href="/builds">All projects by line</Link><Link className="btn" href="/topics">Browse the topics behind them</Link></p></div></section>
        <section id="request" className={BAND}><div className="shell"><RequestLine /></div></section>
        <section id="journey" className={`${BAND} border-t border-line`}><div className="shell"><Heading title="From first backend to principal engineer">Seven and a half years, mostly in fintech, with a steady move from writing services to owning how they fit together.</Heading><Journey /></div></section>
        <section id="labs" className={`${BAND} bg-raised/60`}><div className="shell"><Heading title="Five labs">Five building blocks of a backend, each small enough to take apart here. Pick a stop, then change something and watch what happens.</Heading>
          <LabLine stops={[
            { id: "node", name: labs.node.tech, rail: "traffic", lab: <Lab text={labs.node}><EventLoop /></Lab> },
            { id: "go", name: labs.go.tech, rail: "dist", lab: <Lab text={labs.go}><WorkerPool /></Lab> },
            { id: "kafka", name: labs.kafka.tech, rail: "dist", lab: <Lab text={labs.kafka}><Kafka /></Lab> },
            { id: "redis", name: labs.redis.tech, rail: "data", lab: <Lab text={labs.redis}><CacheLab /></Lab> },
            { id: "postgres", name: labs.postgres.tech, rail: "money", lab: <Lab text={labs.postgres}><TransactionLab /></Lab> },
          ]} /></div></section>
        <section id="system" className={BAND}><div className="shell">
          <Heading rail="traffic" title="A financial platform that expects to fail">Every part of this system will break at some point. The design work is deciding what happens next. This is a representative architecture, not a diagram of any employer&apos;s production system.</Heading>
          <div className="mt-8"><SystemMap /></div>
          <div className="mt-10 grid gap-10 lg:grid-cols-2"><div className="min-w-0"><h3 className="mb-4 text-xl font-bold">Patterns that keep it standing</h3><List items={patterns} /></div>
            <div className="min-w-0 space-y-6"><Code code={outbox} lang="sql" file="outbox.sql" /><p className="text-xl font-semibold leading-snug">Reliability comes from deciding in advance which part may be late, which may be stale and which must never be wrong.</p><p className="text-soft"><strong className="font-medium text-ink">Where I do this.</strong> I make architecture decisions across several projects at Freecharge, where resilience work took uptime to 99.9%+ and cut incidents by about 30%.</p></div></div>
        </div></section>
        <section id="ai" className={`${BAND} bg-raised/60`}><div className="shell">
          <Heading rail="ai" title="25+ agents, 11 gates, one person accountable">I built an AI-driven development lifecycle in which specialised agents plan, design, write, review and test changes. It connects Jira, Confluence, Bitbucket, Postman and Figma, and it cut AI infrastructure costs by 60–90% through local-first caching and tighter token use.</Heading>
          <div className="mt-8 space-y-6"><AgentRun /><Graph /></div>
          <div className="mt-10 grid gap-10 lg:grid-cols-2"><div className="min-w-0"><h3 className="mb-4 text-xl font-bold">Why agents need engineering around them</h3><List items={why} /></div><div className="min-w-0 space-y-6"><Code code={gate} lang="ts" file="gates.ts" /><p className="text-xl font-semibold leading-snug">Treat an agent like a fast new colleague: give it context, check its work and keep a person on the release.</p></div></div>
        </div></section>
        <section id="ops" className={BAND}><div className="shell">
          <Heading rail="traffic" title="Finding out before customers do">A system you can&apos;t see into is one you can&apos;t run. Break this one and work out what happened from its signals.</Heading>
          <div className="mt-8"><Ops /></div>
          <div className="mt-10 grid gap-10 lg:grid-cols-2"><div className="min-w-0"><h3 className="mb-4 text-xl font-bold">Reading the signals</h3><List items={signals} /></div><div className="min-w-0 space-y-6"><Code code={trace} lang="go" file="trace.go" /><p className="text-xl font-semibold leading-snug">Alert on symptoms, then investigate causes.</p><p className="text-soft"><strong className="font-medium text-ink">Tools I&apos;ve used.</strong> Grafana, Kibana, OpenSearch and Dynatrace.</p></div></div>
        </div></section>
        <section id="work" className={`${BAND} bg-raised/60`}><div className="shell"><Heading title="Work I can walk you through">Professional projects are described without confidential detail. The open-source ones you can read line by line.</Heading><Projects /></div></section>
        <section id="approach" className={BAND}><div className="shell"><Heading title="How I approach engineering">Seven habits that shape the decisions above.</Heading><Approach /></div></section>
        <section id="contact" className="bg-accent text-bg"><div className="shell grid gap-10 py-16 sm:py-24 lg:grid-cols-2"><div><h2 className="text-4xl font-extrabold sm:text-6xl">Let&apos;s Build Systems That Matter.</h2><p className="mt-6 max-w-[34rem] text-lg">I&apos;m in {profile.location}, and open to Principal, Staff and Lead backend roles.</p>
          <ul className="mt-8 flex flex-wrap gap-3"><li><a className="btn border-bg text-ink" href={profile.resume} download>Download résumé</a></li><li><a className="btn border-bg text-ink" href={profile.linkedin}>LinkedIn</a></li><li><a className="btn border-bg text-ink" href={profile.github}>GitHub</a></li></ul><p className="mt-6"><a className="underline underline-offset-4 hover:no-underline" href={`mailto:${profile.email}`}>{profile.email}</a></p></div><div className="text-ink"><ContactForm /></div></div></section>
      </main>
    </>
  );
}
