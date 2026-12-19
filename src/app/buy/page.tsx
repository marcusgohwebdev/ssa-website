import MemberNav from "@/components/MemberNav";
import { requireUser } from "@/lib/auth";
import { rm } from "@/lib/content";

export const metadata = { title: "Buy packs" };

type Product = { id: string; name: string; sessions: number | null; monthly: boolean; per_rental: boolean; once_per_child: boolean; price_shp: number; price_public: number; validity_months: number | null };

export default async function Page() {
  const { supabase, profile } = await requireUser();
  const { data } = await supabase.from("products").select("*").eq("active", true).order("price_public", { ascending: false });
  const products = (data ?? []) as Product[];
  const shp = profile.family === "shp";
  const unit = (p: Product) => p.monthly ? "per month" : p.per_rental ? "per rental" : p.sessions === 1 ? "one session" : `${p.sessions} sessions`;
  return (
    <section className="band grey member">
      <div className="wrap">
        <MemberNav role={profile.role} current="/buy" />
        <h1>Packs and fees</h1>
        <p>Prices shown for {shp ? "SHP families" : "public families"}.</p>
        <p className="notice">Online payment (FPX, DuitNow QR, cards, e-wallets) is coming next. For now, buy at the front desk by card terminal or DuitNow QR and the pack appears in your account straight away.</p>
        <div className="grid" style={{ marginTop: 16 }}>
          {products.map((p) => (
            <div key={p.id} className="card">
              <h3 style={{ marginTop: 0 }}>{p.name}</h3>
              <p className="big">{rm(Number(shp ? p.price_shp : p.price_public))}</p>
              <p className="small" style={{ marginBottom: 0 }}>
                {unit(p)}
                {p.validity_months ? ` · use within ${p.validity_months} months` : ""}
                {p.once_per_child ? " · once per child" : ""}
              </p>
            </div>
          ))}
        </div>
        <p className="small" style={{ marginTop: 16 }}>Prices are placeholders until the club confirms them.</p>
      </div>
    </section>
  );
}
