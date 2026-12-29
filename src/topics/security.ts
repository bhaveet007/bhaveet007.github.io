import type { Area } from "./types";
export default {
  slug: "security", title: "Security and privacy", rail: "traffic",
  intro: "Security is mostly about deciding what you trust and checking it every time. Privacy asks whether you should hold the data at all.",
  demo: "own",
  groups: [
    { name: "Thinking about threats", topics: [
      ["Threat modelling", "Draw how data moves, ask what could go wrong at each step, and choose what to fix. Do it while the design is still cheap to change."],
      ["Trust boundaries", "Validate whenever data crosses from less trusted to more trusted code. Internal networks and your own mobile app are not automatically trusted."],
      ["Least privilege", "Grant only what a job needs, for as long as it needs it. Access tends to accumulate, so review it and expire what is unused."],
      ["Zero trust and BeyondCorp", "Being on the office network earns nothing. Each request is judged by the user, the device and the resource it asks for."],
      ["Confused deputy problem", "A privileged service can be tricked into using its power for someone else. Check the original caller's rights, not only the service's own."],
    ] },
    { name: "Identity and sessions", topics: [
      ["Authentication versus authorisation", "The first proves who you are, the second decides what you may do. A valid login says nothing about access to this particular record."],
      ["OAuth 2.0 and OpenID Connect", "OAuth delegates access and OpenID Connect adds identity. Using a bare access token as proof of login lets another app's token in."],
      ["OAuth PKCE and token rotation", "PKCE ties the code to the app that began the login. Rotating refresh tokens exposes theft, because an old one gets used again."],
      ["JWT structure and validation pitfalls", "The content is encoded, not hidden. Fix the allowed algorithm on the server and check issuer, audience and expiry, never trusting the token's own header."],
      ["Session management", "Issue a new session ID at login, use HttpOnly, Secure and SameSite cookies, and make logout end the session on the server."],
      ["Passkeys and WebAuthn", "The device signs a challenge with a private key tied to the site's domain, so a lookalike site gets nothing useful. Recovery is the weak spot."],
      ["RBAC and ABAC", "Roles are easy to audit but multiply with exceptions. Attribute rules express context such as region or time, and are harder to reason about."],
      ["Google Zanzibar and ReBAC", "Access follows relationships, such as viewer of a folder that contains the file. Checks must not use data older than a recent removal."],
      ["Service identity and mTLS", "Give each workload a short-lived certificate instead of a shared password. It proves which service is calling, but authorisation is still needed."],
    ] },
    { name: "Secrets and cryptography", topics: [
      ["Secrets management and rotation", "Keep secrets out of code and images, and issue short-lived ones where possible. Rotation needs a period when old and new both work."],
      ["Encryption in transit and at rest", "TLS protects the wire and disk encryption protects a stolen disk. Neither stops an attacker who holds the application's own access."],
      ["Key management and KMS", "A key service performs the operations and never releases the master key. Log each use, and separate those who manage keys from those who use them."],
      ["Envelope encryption", "Encrypt data with a data key, then encrypt that key with a master key. Rotating the master rewraps small keys, not terabytes of data."],
      ["Hashing, salting, and password storage", "Use a slow, memory-hard function such as Argon2id with a salt for each user. Fast hashes such as SHA-256 let attackers guess quickly."],
      ["Post-quantum readiness (concept)", "Traffic recorded today could be decrypted later. List where cryptography is used, and prefer hybrid key exchange that combines old and new methods."],
    ] },
    { name: "Common attacks", topics: [
      ["SQL/NoSQL injection", "Keep data separate from the query with parameters. Table and column names cannot be parameters, so choose them from a fixed list."],
      ["SSRF, XSS, CSRF", "The first makes your server fetch attacker URLs, the second runs script in your page, and the third abuses cookies the browser sends by itself."],
      ["Deserialisation risks", "Some formats can create arbitrary objects while loading and so run code. Accept plain data formats and validate against a schema."],
      ["Replay attacks", "A valid signed message can be sent again. Include a timestamp and a unique number, and remember recent ones for as long as the window lasts."],
      ["Rate abuse and bot protection", "Limits by address alone punish shared networks and miss spread-out attacks. Combine account, device and behaviour, and add friction gradually."],
      ["Tenant isolation", "Derive the tenant from the verified identity, never from a request field. Apply the filter in one shared layer and test for leaks across tenants."],
    ] },
    { name: "Building and shipping securely", topics: [
      ["Secure SDLC and dependency scanning", "Scanners find known holes in packages, though many are not reachable. Rank by real exposure, or teams learn to ignore the list."],
      ["Supply-chain security", "Your build runs other people's code. Pin by digest, limit what build jobs can reach and sign what they produce."],
      ["SLSA and SBOM", "An SBOM lists what is inside a build, and SLSA provenance shows how it was made. Both help only if someone checks them."],
      ["Audit logs", "Record who did what to which object, including refused attempts. Send logs to storage the same administrators cannot alter, and leave secrets out."],
    ] },
    { name: "Privacy and regulation", topics: [
      ["Data minimisation and retention", "Data you never collected cannot leak. Give every field a purpose and an expiry date, including copies in logs and analytics."],
      ["Privacy reviews and data residency", "Ask early what is collected, why and where it is stored. Residency rules can also cover backups, support access and outside vendors."],
      ["GDPR and India's DPDP Act", "Both give people rights over their data and put duties on those who decide its use. Consent rules and lawful grounds differ, so take legal advice."],
      ["Tokenisation and PCI DSS scope", "Replace card numbers with tokens so most systems never touch them. Fewer systems in scope means less to protect and audit."],
    ] },
  ],
} satisfies Area;
