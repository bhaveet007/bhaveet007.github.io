"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type ComponentType } from "react";
const Loading = ({ h, what }: { h: string; what: string }) => <div className={`panel grid place-items-center text-soft ${h}`}>Loading {what}…</div>;

/** React Flow and Recharts are the two heavy libraries, so each is fetched only as the visitor gets close to it. */
function near(Part: ComponentType, h: string, what: string) {
  return function Near() {
    const ref = useRef<HTMLDivElement>(null), [close, setClose] = useState(false);
    useEffect(() => {
      const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setClose(true); o.disconnect(); } }, { rootMargin: "1200px 0px" });
      o.observe(ref.current!);
      return () => o.disconnect();
    }, []);
    return <div ref={ref}>{close ? <Part /> : <Loading h={h} what={what} />}</div>;
  };
}
const MAP = ["h-[1300px] lg:h-[780px]", "the architecture"] as const, OPS = ["h-[1700px] sm:h-[900px] lg:h-[620px]", "the dashboard"] as const;
export const SystemMap = near(dynamic(() => import("./architecture/system-map"), { ssr: false, loading: () => <Loading h={MAP[0]} what={MAP[1]} /> }), ...MAP);
export const Ops = near(dynamic(() => import("./ops"), { ssr: false, loading: () => <Loading h={OPS[0]} what={OPS[1]} /> }), ...OPS);
