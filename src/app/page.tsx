import Link from "next/link";
import Hero from "@/components/Hero";
import Gallery from "@/components/Gallery";
import ProgrammeCard from "@/components/ProgrammeCard";
import FindUs from "@/components/FindUs";
import { BOOKING_STEPS, EVENTS, FACILITIES, PROGRAMMES } from "@/lib/content";

export default function Home() {
  const featured = ["dinghy", "discover", "kayak", "sup", "keelboat", "dragon"].map((s) => PROGRAMMES.find((p) => p.slug === s)!);
  return (
    <>
      <Hero big photo="loctudy" alt="A fleet of Optimist dinghies racing, with a coach in an orange safety boat"
        title={<>Sailing and paddling, <em>from first splash to regatta.</em></>}
        sub="Weekday CCA groups for SHP families. Weekend public sessions from July 2027.">
        <div className="row">
          <Link className="btn light" href="/programmes">Explore programmes</Link>
          <Link className="btn outline" href="/login">Member login</Link>
        </div>
      </Hero>

      <section className="band"><div className="wrap"><Gallery /></div></section>

      <section className="band">
        <div className="wrap">
          <div className="row between"><h2>Our <em>programmes.</em></h2><Link href="/programmes">All programmes</Link></div>
          <div className="pgrid">{featured.map((p) => <ProgrammeCard key={p.slug} p={p} />)}</div>
          <p className="small" style={{ marginTop: 12 }}>Prices shown at the SHP rate.</p>
        </div>
      </section>

      <section className="band grey">
        <div className="wrap split">
          <div>
            <h2>How <em>booking works.</em></h2>
            <p>One parent account for the whole family. Sign the waiver once, buy a pack, and book each session from the calendar. Every session attended uses one entry, and we remind you when two are left.</p>
            <Link className="btn" href="/login">Create a parent account</Link>
          </div>
          <ol className="steps">{BOOKING_STEPS.map(([h, t]) => <li key={h}><b>{h}</b><span>{t}</span></li>)}</ol>
        </div>
      </section>

      <section className="band">
        <div className="wrap split">
          <div><h2>Facilities</h2><div className="pills">{FACILITIES.map(([f]) => <Link key={f} href="/facilities">{f}</Link>)}</div></div>
          <div><h2>Events</h2><div className="pills">{EVENTS.map(([e]) => <Link key={e} href="/events">{e}</Link>)}</div></div>
        </div>
      </section>
      <FindUs />
    </>
  );
}
