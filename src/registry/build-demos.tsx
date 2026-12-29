"use client";
import dynamic from "next/dynamic";
import type { ComponentType } from "react";
export const buildDemos: Record<string, ComponentType> = {
  "ai-gateway": dynamic(() => import("@/builds/ai-gateway/demo")),
  "cluster-scheduler": dynamic(() => import("@/builds/cluster-scheduler/demo")),
  "ledger": dynamic(() => import("@/builds/ledger/demo")),
  "lsm-store": dynamic(() => import("@/builds/lsm-store/demo")),
  "offline-editor": dynamic(() => import("@/builds/offline-editor/demo")),
  "overload-control": dynamic(() => import("@/builds/overload-control/demo")),
  "payment-switch": dynamic(() => import("@/builds/payment-switch/demo")),
  "raft-kv": dynamic(() => import("@/builds/raft-kv/demo")),
  "search-engine": dynamic(() => import("@/builds/search-engine/demo")),
  "stream-processor": dynamic(() => import("@/builds/stream-processor/demo")),
};
