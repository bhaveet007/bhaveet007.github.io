const JOBS = [
  { org: "Freecharge (Axis Bank)", role: "Principal Software Engineer", past: "Lead Software Engineer, Nov 2022 – Apr 2026. Lead Software Development Engineer, Jun 2022 – Nov 2022.", dates: "Jun 2022 – Present", open: true, did: [
    "Led backend architecture and development of a trading platform for Axis Securities, built from scratch to handle 50K+ TPS with ~10–20 ms latency on critical paths.",
    "Own and scale the backend systems behind investments, insurance and financial analytics products at Axis Bank, serving millions of users and processing tens of millions of events a day in real time.",
    "Designed and scaled event-driven microservices in Go, Kafka and Redis for high-throughput, low-latency workloads.",
    "Built resilient, observable, fault-tolerant systems that improved uptime to 99.9%+ and cut production incidents by ~30%.",
    "Drive architectural decisions and lead multiple projects, mentoring 4–8 engineers since 2022.",
    "Set up MCP-based AI development workflows connecting Confluence, Jira and Bitbucket, enabling code generation, context-aware debugging and faster developer productivity.",
    "Delivered secure, compliant systems aligned with banking-grade InfoSec and AppSec standards."] },
  { org: "CityMall", role: "Senior SDE", dates: "Feb 2022 – Apr 2022", did: [
    "Owned Node.js, Go, Kafka and Redis services end to end, from development through code review, and mentored engineers.",
    "Re-architected and scaled the support platform, improving reliability and maintainability.",
    "Built a reusable TypeScript backend boilerplate that improved code quality and developer productivity across teams."] },
  { org: "Freecharge", role: "Software Engineer", dates: "Jan 2020 – Early 2022", did: [
    "Designed event-driven services in Node.js, Go, Kafka and Redis that improved scalability and reduced latency by ~25%.",
    "Built and scaled the backend for Video KYC digital savings accounts, serving millions of users and processing millions of requests a day with high reliability and compliance.",
    "Led development of the PFM (personal finance management) and Emergency Savings Planner products, integrating multiple financial products with internal banking systems."] },
  { org: "Xane.AI", role: "Full-stack Developer", dates: "Jun 2019 – Dec 2019", did: [
    "Developed an AI-driven customer engagement solution that won an international startup competition (Maruti Suzuki), reached real-world adoption and reduced manual workflows.",
    "Built the backend for an AI-based surveying platform, handling data pipelines and analytics with Node.js, Python, MySQL and AWS."] },
  { org: "Internships", role: "HDFC Life and Daphnis Labs", dates: "Sep 2018 – Jan 2019", did: [
    "HDFC Life: worked on the backend of the Sanchay product and wrote Node.js libraries.",
    "Daphnis Labs: worked across front end and back end."] },
];
const EXTRA = [
  ["Skills", "Languages: Go, TypeScript, JavaScript, Node.js, Python."],
  ["Skills", "Databases and caching: Redis, PostgreSQL, MySQL, MongoDB, DynamoDB, Elasticsearch."],
  ["Skills", "Cloud and observability: AWS (EC2, SQS, API Gateway), Grafana, Kibana, CI/CD."],
  ["Education", "Postgraduate Diploma in Artificial Intelligence, IIIT Bangalore, 2020–2021."],
  ["Education", "B.Tech in Computer Science and Engineering, SRM University Sonepat, 2015–2019."],
  ["Project: ledgerd", "Crash-safe double-entry ledger in Go with a write-ahead journal, group commit and idempotent transfers."],
  ["Project: Notification service", "TypeScript service with idempotent requests, retries, provider failover, a circuit breaker and crash recovery on SQLite."],
  ["Project: groundwork-mcp", "MCP server in Python for cited hybrid retrieval (RAG) over local documents, with a measured evaluation."],
];
const OLD = [
  ["Notification service", "https://github.com/bhaveet007/Notification-Microservice", "TypeScript service that sends email and SMS with retries, failover and crash recovery."],
  ["Highlight Keeper", "https://github.com/bhaveet007/textHighlight", "Chrome extension that finds your highlights again after a page changes."],
  ["Exact calculator", "https://github.com/bhaveet007/wayfwd", "Fraction arithmetic and a hand-written parser, so 0.1 + 0.2 is 0.3."],
  ["Devlogger", "/devlogger/", "Angular app from 2019 for keeping a list of logs. Runs live here."],
];
