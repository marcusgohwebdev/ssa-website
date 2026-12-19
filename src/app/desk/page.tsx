import { redirect } from "next/navigation";
import MemberNav from "@/components/MemberNav";
import Notice from "@/components/Notice";
import { requireUser } from "@/lib/auth";
import { ageGroup } from "@/lib/format";
import { rm } from "@/lib/content";
import { recordSale, setFamily } from "./actions";

export const metadata = { title: "Front desk" };

type Row = { id: string; name: string; birth_date: string; waiver_signed_at: string | null; profiles: { id: string; full_name: string; phone: string | null; family: "shp" | "public" } | null };

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; msg?: string; error?: string }> }) {
  const { q = "", msg, error } = await searchParams;
  const { supabase, profile } = await requireUser();
  if (profile.role !== "desk" && profile.role !== "heads") redirect("/account");
  const { data: products } = await supabase.from("products").select("id,name,price_shp,price_public,per_rental").eq("active", true).order("name");
  const sellable = (products ?? []).filter((p) => !p.per_rental);
  let rows: Row[] = [];
  if (q.length >= 2) {
    const { data } = await supabase.from("children").select("id,name,birth_date,waiver_signed_at,profiles(id,full_name,phone,family)")
      .ilike("name", `%${q.replace(/[%_]/g, "")}%`).order("name").limit(20);
    rows = (data ?? []) as unknown as Row[];
  }
  return (
    <section className="band grey member">
      <div className="wrap">
        <MemberNav role={profile.role} current="/desk" />
        <h1>Front desk</h1>
        <Notice msg={msg} error={error} />
        <form className="card" style={{ display: "flex", gap: 8, alignItems: "end", marginBottom: 16 }}>
          <div style={{ flex: 1 }}><label htmlFor="q">Find a child by name</label><input id="q" name="q" defaultValue={q} minLength={2} required /></div>
          <button className="btn">Search</button>
        </form>
        {q.length >= 2 && rows.length === 0 && <p>No children match “{q}”.</p>}
        {rows.length > 0 && (
          <div className="card" style={{ overflowX: "auto" }}>
            <table className="list">
              <thead><tr><th>Child</th><th>Parent</th><th>Record a sale (on site)</th></tr></thead>
              <tbody>
                {rows.map((r) => {
                  const fam = r.profiles?.family ?? "public";
                  return (
                    <tr key={r.id}>
                      <td><b>{r.name}</b><div className="small">{ageGroup(r.birth_date)} · {r.waiver_signed_at ? "waiver signed" : "no waiver yet"}</div></td>
                      <td>{r.profiles?.full_name || "(no name)"}<div className="small">{r.profiles?.phone}</div>
                        <form action={setFamily} style={{ marginTop: 6, display: "flex", gap: 6 }}>
                          <input type="hidden" name="q" value={q} /><input type="hidden" name="parent" value={r.profiles?.id} />
                          <select name="family" defaultValue={fam} aria-label="Family type" style={{ width: "auto" }}><option value="shp">SHP</option><option value="public">Public</option></select>
                          <button className="btn sm ghost">Set</button>
                        </form>
                      </td>
                      <td>
                        <form action={recordSale} style={{ display: "grid", gap: 6 }}>
                          <input type="hidden" name="q" value={q} /><input type="hidden" name="child" value={r.id} />
                          <select name="product" aria-label="Product">
                            {sellable.map((p) => <option key={p.id} value={p.id}>{p.name}: {rm(Number(fam === "shp" ? p.price_shp : p.price_public))}</option>)}
                          </select>
                          <select name="method" aria-label="Payment method"><option>Card terminal</option><option>DuitNow QR</option></select>
                          <button className="btn sm">Record payment</button>
                        </form>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="small" style={{ marginTop: 16 }}>No cash on site. Rentals, refunds, attendance and session cancellations arrive with staff tools in step 4.</p>
      </div>
    </section>
  );
}
