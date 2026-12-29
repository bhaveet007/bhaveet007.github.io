/** Everything the site says about Bhaveet lives in this folder. */
export const profile = {
  name: "Bhaveet Kumar", role: "Principal Software Engineer", years: "7.5 years", location: "Delhi NCR, India",
  headline: ["Engineering Systems That Scale.", "Automating How Software Gets Built."],
  intro: "Principal Software Engineer building distributed systems, financial platforms and AI-powered engineering workflows.",
  stack: ["Node.js", "Go", "Distributed systems", "Fintech", "AI engineering"],
  url: "https://bhaveet007.github.io", resume: "/Bhaveet_Kumar_Resume.pdf", email: "bhaveetkumar0@gmail.com",
  github: "https://github.com/bhaveet007", linkedin: "https://www.linkedin.com/in/bhaveet-yadav-7777a0147",
};
export const impact = [
  { value: "50K+ TPS", label: "Trading platform, built from scratch" },
  { value: "~10–20 ms", label: "Latency on its critical paths" },
  { value: "99.9%+", label: "Uptime after resilience work" },
  { value: "~30%", label: "Fewer production incidents" },
];
/** Stops on the home page, in order. */
export const sections = [
  { id: "top", label: "Map" }, { id: "projects", label: "Projects" }, { id: "request", label: "One request" }, { id: "journey", label: "Journey" },
  { id: "labs", label: "Labs" },
  { id: "system", label: "System design" }, { id: "ai", label: "AI engineering" }, { id: "ops", label: "Observability" },
  { id: "work", label: "Work" }, { id: "approach", label: "Approach" }, { id: "contact", label: "Contact" },
];
export const heroNodes = [
  { id: "request", name: "Request", tech: "HTTPS", does: "A customer places an order. Everything after this has to be fast, correct and traceable.", mine: "My products serve millions of users across investments, insurance and banking." },
  { id: "gateway", name: "API gateway", tech: "AWS API Gateway", does: "Checks who is calling, limits abuse and stamps the request with a correlation ID.", mine: "I've worked with AWS API Gateway, EC2 and SQS." },
  { id: "service", name: "Services", tech: "Go, Node.js", does: "Applies business rules and owns its data. It does the minimum before replying.", mine: "I design event-driven microservices in Go and Node.js." },
  { id: "broker", name: "Message broker", tech: "Kafka", does: "Records what happened, so other services can react without slowing the customer down.", mine: "I've built Kafka pipelines that handle tens of millions of events a day." },
  { id: "database", name: "Database", tech: "PostgreSQL, Redis", does: "Stores the truth in a transaction, with a cache in front for hot reads.", mine: "I've used PostgreSQL, MySQL, MongoDB, DynamoDB, Elasticsearch and Redis." },
  { id: "response", name: "Response", tech: "JSON", does: "The customer gets an answer. Settlement, analytics and alerts carry on behind it.", mine: "On the trading platform, critical paths took about 10–20 ms." },
];
