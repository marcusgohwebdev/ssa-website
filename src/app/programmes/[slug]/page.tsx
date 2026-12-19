import Link from "next/link";
import { notFound } from "next/navigation";
import Hero from "@/components/Hero";
import FindUs from "@/components/FindUs";
import { PRODUCTS, PROGRAMMES, productMeta, rm } from "@/lib/content";

export function generateStaticParams() {
  return PROGRAMMES.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return { title: PROGRAMMES.find((p) => p.slug === slug)?.title ?? "Programme" };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = PROGRAMMES.find((p) => p.slug === slug);
  if (!g) notFound();
  const p = PRODUCTS[g.product];
  return (
    <>
      <Hero photo={g.photo} alt={g.title} title={g.title} sub={g.line} />
      <section className="band">
        <div className="wrap detail">
          <div>
            <h2>What you&apos;ll <em>learn.</em></h2>
            <ul className="ticks">{g.learn.map((x) => <li key={x}>{x}</li>)}</ul>
            <h3 style={{ marginTop: 24 }}>What to bring</h3>
            <p>Clothes that can get wet, a change of clothes, a towel, sunscreen, a water bottle and shoes for the water. Buoyancy aids are provided.</p>
          </div>
          <aside className="price">
            <div className="small">From</div>
            <div className="big">{rm(p.priceShp)}</div>
            <div className="small">SHP rate · public {rm(p.pricePublic)}</div>
            <ul>
              <li>{productMeta(p)}</li><li>{g.ages}</li>
              <li>{p.monthly ? "Pay again each month to continue" : p.perRental ? "Online or at the front desk" : "Booked from the calendar"}</li>
            </ul>
            {g.comingSoon
              ? <p className="tag dark" style={{ fontSize: 15, padding: "8px 14px" }}>Coming soon: not bookable yet</p>
              : <Link className="btn" href="/login" style={{ width: "100%", justifyContent: "center" }}>{g.slug === "rental" ? "Book a rental" : "Buy now"}</Link>}
            {g.slug === "discover" && <p className="small" style={{ marginTop: 10 }}>One time only, dinghy sessions only. Afterwards we&apos;ll offer the Sailing pack.</p>}
          </aside>
        </div>
      </section>
      <FindUs />
    </>
  );
}
