export type LabText = { id: string; tech: string; title: string; problem: string; steps: [string, string][]; code: string; lang: string; file: string; takeaway: string; used: string };
export const labs: Record<"node" | "go" | "kafka" | "redis" | "postgres", LabText> = {
  node: { id: "node", tech: "Node.js", title: "One thread, thousands of requests",
    problem: "A backend spends most of its time waiting for databases and other services. If one thread waited with each request, a few slow queries would freeze everyone.",
    steps: [["Synchronous code runs first", "The call stack must be empty before anything queued can run."], ["Then every microtask", "Promise callbacks drain completely, including any they add."], ["Then one callback", "A timer or I/O callback runs, and microtasks drain again before the next."], ["So never block the stack", "A long loop or synchronous file read delays every request, not just its own."]],
    lang: "ts", file: "portfolio.ts", code: `// Three independent calls share one wait instead of queueing.
export async function getPortfolio(userId: string) {
  const [holdings, prices, profile] = await Promise.all([
    holdingsRepo.find(userId),
    priceService.latest(),
    userService.get(userId),
  ]);
  return value(holdings, prices, profile);
}`,
    takeaway: "Non-blocking I/O gives you concurrency, not parallelism. Keep CPU-heavy work off the main thread.",
    used: "I've used Node.js since 2018, including Video KYC at Freecharge, which handles millions of requests a day, and a TypeScript service boilerplate at CityMall." },
  go: { id: "go", tech: "Go", title: "Concurrency with a limit",
    problem: "Starting a goroutine for every job is easy, until ten thousand of them hit the same database. A worker pool sets a ceiling on how much happens at once.",
    steps: [["Goroutines are cheap", "They start with a few kilobytes of stack, and the Go runtime schedules them over a small number of OS threads."], ["Channels hand over work", "A send on a full channel waits, so a fast producer slows to the workers' pace."], ["A WaitGroup marks the end", "The caller waits until every worker has returned."], ["Shared state needs protection", "Two goroutines updating one variable is a race. Use a mutex or an atomic, and test with -race."]],
    lang: "go", file: "pool.go", code: `func process(ctx context.Context, jobs <-chan Order, workers int) {
	var wg sync.WaitGroup
	for range workers {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for job := range jobs { // ends when jobs is closed
				settle(ctx, job)
			}
		}()
	}
	wg.Wait()
}`,
    takeaway: "Size the pool for whatever it calls, not for the queue. Past that point, more workers only move the bottleneck.",
    used: "Go is my main language for high-throughput services at Freecharge. My open-source ledger, ledgerd, uses a single writer goroutine to put every transfer in order." },
  kafka: { id: "kafka", tech: "Kafka", title: "Events that survive a crash",
    problem: "A payment has to be validated, posted to a ledger and announced to the customer. If one service calls the next directly, a single outage breaks the whole chain.",
    steps: [["A key picks the partition", "Every event for one account lands in the same partition, so its order is kept."], ["A group shares the partitions", "Each partition has one owner in the group. If a consumer dies, the others take over."], ["Offsets are committed after the work", "A crash in between means the event arrives again. That is at-least-once delivery."], ["Idempotency makes that safe", "The consumer records the event ID with the effect and skips repeats."], ["Bad events step aside", "After a few attempts an event moves to a dead-letter queue, so its partition can continue."]],
    lang: "go", file: "consumer.go", code: `func (c *Consumer) handle(ctx context.Context, e Event) error {
	return c.db.InTx(ctx, func(tx Tx) error {
		first, err := tx.MarkProcessed(ctx, e.ID) // unique key
		if err != nil || !first {
			return err // nil for a duplicate: safe to commit
		}
		return tx.PostLedger(ctx, e.Payment)
	})
	// The offset is committed only after this returns nil.
}`,
    takeaway: "Design for the duplicate. Once handling an event twice is harmless, crashes and replays become routine.",
    used: "I design Kafka-based services at Freecharge for investments, insurance and analytics, processing tens of millions of events a day." },
  redis: { id: "redis", tech: "Redis", title: "Fast reads, honest data",
    problem: "Thousands of customers ask for the same fund price each second. The database can answer, but it shouldn't have to answer the same question every time.",
    steps: [["Cache-aside", "Read Redis first. On a miss, read the database and store the result with a TTL."], ["Write-through", "Update both on every write. Reads stay fresh and writes cost a little more."], ["Invalidation", "Deleting the key after a write is simple. Forgetting to is how stale prices appear."], ["Eviction", "When memory is full, Redis removes keys by policy, such as least recently used. Treat any key as losable."], ["Stampedes", "When a hot key expires, many readers miss together. Let one refill it while the rest wait."], ["Many nodes", "A shared cache keeps every service instance consistent. A copy inside each process is faster but can disagree."]],
    lang: "go", file: "price.go", code: `func (s *Prices) Get(ctx context.Context, fund string) (Price, error) {
	if p, ok := s.redis.Get(ctx, fund); ok {
		return p, nil
	}
	// singleflight: one database read per key, however many callers.
	v, err, _ := s.group.Do(fund, func() (any, error) {
		p, err := s.db.Price(ctx, fund)
		if err == nil {
			s.redis.Set(ctx, fund, p, jitter(s.ttl))
		}
		return p, err
	})
	if err != nil {
		return Price{}, err
	}
	return v.(Price), nil
}`,
    takeaway: "A cache is a promise about how wrong you're willing to be, and for how long. Choose the TTL with that in mind.",
    used: "Redis is part of the low-latency services I build at Freecharge, and was part of my stack at CityMall." },
  postgres: { id: "postgres", tech: "PostgreSQL", title: "Money moves completely, or not at all",
    problem: "A transfer is two updates. If the process dies between them, money disappears. A transaction makes the pair behave as one.",
    steps: [["Atomicity", "Both updates happen or neither does."], ["Consistency", "Constraints such as balance >= 0 hold when the transaction ends."], ["Isolation", "Other sessions don't see half a transfer. The level decides how strict that is."], ["Durability", "After COMMIT, the change is in the write-ahead log and survives a crash."], ["Row locks", "Each UPDATE locks its row, so two transfers can't overwrite each other. Lock rows in a fixed order to avoid deadlocks."], ["Indexes", "An index on account_id finds the row without scanning the table. Every extra index makes writes slower."]],
    lang: "sql", file: "transfer.sql", code: `BEGIN;

UPDATE accounts
SET balance = balance - 2000
WHERE account_id = 'A';

UPDATE accounts
SET balance = balance + 2000
WHERE account_id = 'B';

COMMIT;`,
    takeaway: "Let the database enforce the rules about money. Application checks alone will eventually race.",
    used: "I work on investment and banking products, where correctness comes before speed. PostgreSQL and MySQL are both on my résumé." },
};
