import Hero from "@/components/Hero";
import ProgrammeCard from "@/components/ProgrammeCard";
import FindUs from "@/components/FindUs";
import { PROGRAMMES } from "@/lib/content";
export const metadata = { title: "Programmes" };
export default function Page() {
  return (
    <>
      <Hero photo="laser" alt="" title="Our programmes" sub="Weekday sessions are CCA groups for SHP families. Weekend public sessions open from July 2027." />
      <section className="band">
        <div className="wrap">
          <div className="pgrid">{PROGRAMMES.map((p) => <ProgrammeCard key={p.slug} p={p} />)}</div>
          <div className="grid" style={{ marginTop: 24 }}>
            <div className="card"><h3>More courses</h3><p>To be confirmed.</p></div>
            <div className="card"><h3>CSR / partnerships</h3><p>Programmes with schools, companies and partners.</p></div>
          </div>
          <p className="small" style={{ marginTop: 12 }}>Prices shown at the SHP rate; the public rate is on each programme page.</p>
        </div>
      </section>
      <FindUs />
    </>
  );
}
