import type { Area } from "./types";
export default {
  slug: "low-level-design", title: "Low-level design", rail: "traffic",
  intro: "This is design at the scale of classes and functions. The aim is code where the next change lands in one obvious place.",
  demo: "own",
  groups: [
    { name: "Foundations", topics: [
      ["Four pillars of object orientation", "Encapsulation matters most: keep data beside the rules that protect it. Inheritance is the one of the four that is easiest to overuse."],
      ["SOLID with real refactors", "Turning a growing switch over payment types into one class per type is a good refactor. Doing it for two stable cases is not."],
      ["UML class and sequence diagrams", "A sequence diagram shows who calls whom and in what order, which exposes chatty designs. Leave out getters and anything the code already says."],
      ["Thread-safe class design", "Prefer immutable objects, or guard every related field with the same lock. Returning an internal list undoes the protection."],
      ["Dependency injection", "Passing collaborators into the constructor makes them visible and replaceable in tests. It needs no framework, and a very long list is a warning."],
    ] },
    { name: "Creating objects", topics: [
      ["Factory and abstract factory", "A factory hides which class is built. An abstract factory builds matching families, so parts from different sets cannot be mixed by accident."],
      ["Builder", "Useful for objects with many optional parts that must be checked together. The final build step should refuse an invalid combination."],
      ["Singleton and its problems", "Global access hides dependencies and carries state between tests. Create one instance at startup and pass it in instead."],
    ] },
    { name: "Structure and behaviour", topics: [
      ["Strategy", "Put interchangeable rules, such as pricing, behind one interface and choose at run time. In many languages a plain function is enough."],
      ["Observer", "The source announces changes without knowing its listeners. Listeners that are never removed leak memory, and one that throws can stop the others."],
      ["Decorator", "Wrap an object to add caching or retries behind the same interface. Order matters: caching outside retries differs from retries outside caching."],
      ["Adapter and facade", "An adapter changes an interface to the one you need. A facade offers a simpler door to a complicated subsystem without hiding it completely."],
      ["Command", "Turning an action into an object lets you queue, log, repeat or undo it. Undo needs the old value captured at execution time."],
      ["State", "Give each state its own allowed actions instead of checking flags everywhere. An illegal move then fails in one place."],
      ["Chain of responsibility", "Each handler deals with a request or passes it on, as web middleware does. Decide what happens when nobody handles it."],
      ["Repository and unit of work", "A repository hides queries behind domain terms, and a unit of work commits several changes together. Generic repositories often hide useful database features."],
    ] },
    { name: "Rooms, queues and machines", topics: [
      ["Parking lot", "Keep free spots grouped by size so finding one is quick. Assigning a spot must be atomic when several gates work at once."],
      ["Elevator system", "Separate the choice of car from the order of stops. Continuing in one direction before turning avoids the starvation of nearest-first."],
      ["Vending machine", "A natural state machine: idle, paid, dispensing. The hard case is a jam after payment, so record money and stock changes together."],
      ["Movie ticket booking", "Hold seats with an expiry while the customer pays. Payment may succeed after the hold ends, so decide who wins and how to refund."],
      ["Task scheduler", "A heap ordered by due time shows the next task to run. Sleep until then, and wake early when a sooner task arrives."],
    ] },
    { name: "Libraries and stores", topics: [
      ["LRU cache with TTL", "A hash map with a linked list makes lookup and eviction constant time. Check expiry on read, and clean up unread entries separately."],
      ["In-memory rate limiter", "A token bucket needs only a count and a timestamp, refilled when a request arrives. Remove idle keys or the map grows forever."],
      ["Logger library", "Keep level, format and destination separate. Asynchronous writing is fast, but a full buffer must either block the caller or drop lines."],
      ["Pub/sub in memory", "Give each subscriber its own bounded queue, so a slow one cannot delay the rest. Choose what happens when that queue fills."],
      ["In-memory key-value store with transactions", "Stack a layer of changes for each open transaction. Commit merges it into the layer below, and deletes need a marker of their own."],
      ["Text editor with undo and redo", "Keep two stacks of commands, and clear redo on a new edit. Group fast typing, so one undo removes a word and not a letter."],
    ] },
    { name: "Games and shared money", topics: [
      ["Splitwise", "Store each person's net balance, then match those who owe with those who are owed. Share leftover paise so parts always add up to the total."],
      ["Tic-tac-toe and chess", "Counters per row, column and diagonal detect a win in constant time. In chess, separate how pieces move from whether the king is left in check."],
      ["Snake and ladder", "One map from start to end covers both snakes and ladders. Inject the dice so that a game can be replayed in a test."],
    ] },
  ],
} satisfies Area;
