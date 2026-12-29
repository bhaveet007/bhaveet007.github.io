import type { Area } from "./types";
export default {
  slug: "software-construction", title: "Software construction", rail: "traffic",
  intro: "Most of the cost of software is changing it later. These ideas keep changes small, safe to release and easy to undo.",
  demo: "own",
  groups: [
    { name: "Design principles", topics: [
      ["SOLID principles and their limitations", "They reduce the spread of change, but applied everywhere they add layers with one implementation each. Wait for the second real case."],
      ["Cohesion and coupling", "Keep things that change together in one place. If one feature always touches five modules, the boundaries are in the wrong spots."],
      ["Composition over inheritance", "A subclass depends on its parent's internals and can have only one line of descent. Combining small objects lets behaviour vary independently."],
      ["Dependency inversion", "Let business rules define the interface they need and let the database adapter implement it, so the rules can be tested without a database."],
      ["Design by contract", "State what callers must provide and what the function guarantees. A replacement may demand less or promise more, never the reverse."],
      ["Defensive programming", "Validate where untrusted data enters, then trust it inside. Checks repeated at every layer hide bugs and make code harder to read."],
    ] },
    { name: "Boundaries and structure", topics: [
      ["API and module boundaries", "A good module hides a decision that may change. If callers need to know the internals to use it, the boundary leaks."],
      ["Clean and hexagonal architecture", "Dependencies point inwards, so core rules know nothing of HTTP or SQL. For a simple data entry service the extra mapping rarely pays."],
      ["Event-driven module boundaries", "Publishing facts lets new modules react without changing the sender. The cost is that the whole flow is no longer visible in one place."],
      ["Monorepo versus polyrepo", "One repository allows a single change across many projects but needs strong build tools. Many repositories give independence and version drift."],
      ["Configuration management", "Keep configuration outside the code, validate it at startup and version it. A bad configuration push can break everything as fast as code."],
    ] },
    { name: "Changing code safely", topics: [
      ["Refactoring safely", "Change structure or behaviour, never both in one commit. Pin current behaviour with tests first, including the odd parts others rely on."],
      ["Technical debt management", "Pay debt in code that changes often, and leave ugly code that nobody touches. Record the cost it causes, not just the complaint."],
      ["Expand-and-contract changes", "Add the new form, write both, move readers, then remove the old. Each step works with the version before it, so rollback stays possible."],
      ["Backward compatibility", "During a rolling release old and new code run together, so each must read what the other writes, including messages already in queues."],
      ["Semantic versioning", "Major means breaking, minor adds and patch fixes. With enough users, any visible behaviour is relied upon, whatever the documentation says."],
      ["Feature flags", "Flags separate deployment from release and give a fast off switch. Old flags multiply the states to test, so give each a removal date."],
      ["Trunk-based development", "Merge small changes to one branch at least daily, with unfinished work behind flags. Long branches only postpone and enlarge the conflicts."],
    ] },
    { name: "Shared understanding", topics: [
      ["Code review quality", "Small changes get real review and large ones get approval. Spend attention on design, failure cases and tests, and leave formatting to tools."],
      ["Readability and maintainability", "Names and structure should answer the reader's next question. Clever code is paid for again by each person who has to change it."],
      ["Documentation and runbooks", "Record why a choice was made, since code shows only what. A runbook should let a tired person act without understanding the whole system."],
      ["AI-assisted coding and reviewing generated code", "Generated code often looks right while missing edge cases or inventing an API. Review it as a stranger's patch and run it before trusting it."],
    ] },
  ],
} satisfies Area;
