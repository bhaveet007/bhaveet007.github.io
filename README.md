# Bhaveet Kumar: engineering you can run

The source of https://bhaveet007.github.io. Ten working projects, 46 topic areas and five labs, all running in the browser with no backend.

## The ten projects

| Project | The problem |
|---|---|
| [Ledger](src/builds/ledger) | Balances drift when transfers, retries and corrections overlap |
| [Payment switch](src/builds/payment-switch) | A provider times out and nobody knows if the money moved |
| [Storage engine](src/builds/lsm-store) | A power cut leaves a half-written record |
| [Offline editor](src/builds/offline-editor) | Two people edit offline and one loses their work |
| [Search engine](src/builds/search-engine) | Nobody can say why a result ranked where it did |
| [Raft key-value store](src/builds/raft-kv) | Replicas disagree after a network split |
| [Stream processor](src/builds/stream-processor) | Counts are wrong when events arrive late |
| [Cluster scheduler](src/builds/cluster-scheduler) | One failed rack takes a service down |
| [Overload control](src/builds/overload-control) | Retries keep a service down after the cause is gone |
| [AI gateway](src/builds/ai-gateway) | AI features fail with their provider, and costs run away |

Each folder has `engine.ts` (the logic, with no React), `engine.test.ts` (its guarantees under random faults), `demo.tsx` (the interface) and `meta.ts` (decisions and limits). They exist to show ideas clearly. They aren't production software.

## Run it

Needs Node.js 24 or later.

```sh
npm install
npm run dev      # development server
npm test         # all engine and demo tests
npm run build    # static site in out/
npm start        # serves out/ at http://localhost:4173
```

## Where things are

- `src/content/`: experience, projects and lab text
- `src/builds/`, `src/topics/`, `src/demos/`: found automatically by `scripts/registry.mjs`
- `src/simulations/`: the logic behind the home page labs
- `src/components/`, `src/app/`: interface, routes and theme

## Deploy

GitHub Pages serves the `master` branch. This source lives on the `source` branch. Copy the contents of `out/` to the root of `master`, keeping `.nojekyll` (without it Pages ignores `_next/`) and `devlogger/`.
