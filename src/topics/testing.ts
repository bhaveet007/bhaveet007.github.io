import type { Area } from "./types";
export default {
  slug: "testing", title: "Testing", rail: "traffic",
  intro: "Tests exist so that people can change code without fear. The skill is choosing the cheapest test that would catch a given mistake.",
  demo: "own",
  groups: [
    { name: "Choosing tests", topics: [
      ["Unit, integration, component, contract, and end-to-end tests", "Each wider test covers more real wiring and costs more time and diagnosis. Put each check at the lowest level that can fail."],
      ["Test pyramid and test portfolio", "Many fast tests and few slow ones is a guide, not a law. A service that is mostly SQL needs more integration tests."],
      ["Mocking versus real dependencies", "A mock confirms your belief about a dependency, not its behaviour. Prefer the real thing or a shared fake, and mock only slow edges."],
      ["Testcontainers", "Starting a real database in a container for each test run catches SQL and migration mistakes that an in-memory substitute would accept."],
      ["Consumer-driven contracts", "Consumers record the requests and fields they use, and the provider checks them in its build, so breaking changes surface before release."],
      ["Test-driven development", "Writing the test first shows how the interface feels to use and proves the test can fail. It helps least while the design is still unknown."],
    ] },
    { name: "Finding unknown bugs", topics: [
      ["Property-based testing", "State a rule that must hold for all inputs and let the tool search for a counterexample, then shrink it to the smallest one."],
      ["Fuzz testing", "Coverage-guided fuzzers keep inputs that reach new branches, so they work into parsers quickly. Pair them with memory or invariant checks."],
      ["Mutation testing concepts", "The tool plants small bugs and reruns the tests. A surviving bug marks code that is executed but never actually checked."],
      ["Deterministic simulation testing", "Run the whole system on a fake clock, network and disk driven by one seed, so a rare failure can be replayed exactly."],
      ["Linearizability testing (Jepsen)", "Record concurrent operations while breaking the network, then check whether any single order explains the results. If none exists, consistency was violated."],
      ["Golden tests", "Comparing output with a saved file is quick for large results. The danger is approving a new file without reading the difference."],
    ] },
    { name: "Keeping tests trustworthy", topics: [
      ["Deterministic tests", "Inject the clock, the random seed and the scheduler. A test that reads the real time will fail at midnight or a month's end."],
      ["Test data management", "Build data inside each test with small builders that show only relevant fields. A shared data set couples tests that should be independent."],
      ["Flaky test diagnosis", "Usual causes are shared state, real time and test order. Automatic retries hide genuine races, so quarantine the test and find the cause."],
      ["CI quality gates", "A gate must be fast and trusted, or people route around it. Run quick checks on every change and slow suites after merging."],
      ["Coverage limitations", "Coverage shows which lines ran, not whether a wrong answer would be noticed. Low coverage is a warning, but high coverage proves little."],
    ] },
    { name: "Load, failure and production", topics: [
      ["Load, stress, soak, and spike tests", "Load checks expected traffic, stress finds the breaking point, soak reveals leaks and spike tests recovery. Send requests at a fixed rate, not in a loop."],
      ["Chaos and fault-injection testing", "Predict how the system should cope, break one thing in a small area, and compare. Without a prediction it is only breakage."],
      ["Production verification and canary analysis", "Send a small share of traffic to the new version and compare it with an equal-sized fresh copy of the old one."],
      ["Testing in production and shadow traffic", "Copy real requests to the new version and discard its replies. Its writes must go to a sandbox, or customers get charged twice."],
    ] },
  ],
} satisfies Area;
