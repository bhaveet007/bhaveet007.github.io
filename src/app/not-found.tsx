import Link from "next/link";
import { Nav } from "@/components/nav";
import { Marker } from "@/components/transit";
export const metadata = { title: "Page not found, by Bhaveet Kumar" };
export default function NotFound() {
  return (
    <>
      <Nav />
      <main id="main" className="shell overflow-x-clip py-20">
        <Marker rail="traffic">End of the line</Marker>
        <h1 className="text-5xl font-extrabold sm:text-7xl">This page isn&apos;t on the map</h1>
        <p className="mt-5 max-w-[40rem] text-lg text-soft">The address may be mistyped, or the page may have moved. These stations are open.</p>
        <p className="mt-8 flex flex-wrap gap-3"><Link className="btn btn-main" href="/">Back to the map</Link><Link className="btn" href="/builds">Projects</Link><Link className="btn" href="/topics">Topics</Link></p>
      </main>
    </>
  );
}
