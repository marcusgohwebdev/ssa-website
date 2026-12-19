import StaffNav from "@/components/StaffNav";
import Notice from "@/components/Notice";
import { requireStaff } from "@/lib/staff";
import { fmtDay } from "@/lib/format";
import { rm } from "@/lib/content";
import { requestRefund, approveRefund, rejectRefund } from "../actions";

export const metadata = { title: "Staff: refunds" };

type Req = { id: string; entries: number; amount: number; status: string; created_at: string; requested_by: string | null; decided_by: string | null;
  packs: { product_id: string; total: number; children: { name: string; profiles: { full_name: string } | null } | null } | null };
type Pack = { id: string; product_id: string; total: number; used: number; held: number; expires_at: string; products: { name: string } | null };

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; msg?: string; error?: string }> }) {
  const { q = "", msg, error } = await searchParams;
  const { supabase, profile } = await requireStaff(["desk", "heads"]);
  const isHead = profile.role === "heads";
  const ret = `/staff/refunds${q ? `?q=${encodeURIComponent(q)}` : ""}`;

  const [{ data: reqs }, { data: staff }] = await Promise.all([
    supabase.from("refund_requests").select("id,entries,amount,status,created_at,requested_by,decided_by,packs(product_id,total,children(name,profiles(full_name)))").order("created_at", { ascending: false }).limit(40),
    supabase.from("profiles").select("id,full_name").neq("role", "parent"),
  ]);
  const who = (id: string | null) => (staff ?? []).find((s) => s.id === id)?.full_name || "Staff";
  const R = (reqs ?? []) as unknown as Req[];

  let kids: { id: string; name: string; packs: Pack[] }[] = [];
  if (q.length >= 2) {
    const { data } = await supabase.from("children").select("id,name,packs(id,product_id,total,used,held,expires_at,products(name))").ilike("name", `%${q.replace(/[%_]/g, "")}%`).limit(10);
    kids = (data ?? []) as unknown as typeof kids;
  }

  return (
    <section className="band grey member">
      <div className="wrap">
        <StaffNav role={profile.role} current="/staff/refunds" />
        <h1>Refunds</h1>
        <Notice msg={msg} error={error} />
        <p className="small">Unused entries become credit on the parent&apos;s account, valid 3 months. The front desk requests, a Head approves.</p>

        <h2 style={{ marginTop: 24 }}>Requests</h2>
        {R.length === 0 && <p>No refund requests yet.</p>}
        {R.length > 0 && (
          <div className="card" style={{ overflowX: "auto" }}>
            <table className="list">
              <thead><tr><th>Child</th><th>Entries</th><th>Credit</th><th>Requested</th><th>Status</th></tr></thead>
              <tbody>
                {R.map((r) => (
                  <tr key={r.id}>
                    <td><b>{r.packs?.children?.name}</b><div className="small">{r.packs?.children?.profiles?.full_name}</div></td>
                    <td>{r.entries} of {r.packs?.total} ({r.packs?.product_id})</td>
                    <td>{rm(Number(r.amount))}</td>
                    <td className="small">{fmtDay(r.created_at)} by {who(r.requested_by)}</td>
                    <td>
                      {r.status === "pending" && isHead ? (
                        <div style={{ display: "flex", gap: 6 }}>
                          <form action={approveRefund}><input type="hidden" name="request" value={r.id} /><input type="hidden" name="ret" value={ret} /><button className="btn sm">Approve</button></form>
                          <form action={rejectRefund}><input type="hidden" name="request" value={r.id} /><input type="hidden" name="ret" value={ret} /><button className="btn sm ghost">Reject</button></form>
                        </div>
                      ) : <span className={`tag${r.status === "approved" ? " dark" : ""}`}>{r.status === "pending" ? "Waiting for a Head" : `${r.status[0].toUpperCase()}${r.status.slice(1)} by ${who(r.decided_by)}`}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <h2 style={{ marginTop: 28 }}>Request a refund</h2>
        <form className="card" style={{ display: "flex", gap: 8, alignItems: "end" }}>
          <div style={{ flex: 1 }}><label htmlFor="q">Find a child by name</label><input id="q" name="q" defaultValue={q} minLength={2} required /></div>
          <button className="btn">Search</button>
        </form>
        {q.length >= 2 && kids.length === 0 && <p>No children match “{q}”.</p>}
        {kids.map((k) => {
          const packs = k.packs.filter((p) => p.total - p.used - p.held > 0);
          return (
            <div key={k.id} className="card" style={{ marginTop: 10 }}>
              <h3 style={{ marginTop: 0 }}>{k.name}</h3>
              {packs.length === 0 && <p className="small">No unused entries to refund.</p>}
              {packs.map((p) => {
                const left = p.total - p.used - p.held;
                return (
                  <form key={p.id} action={requestRefund} className="slot">
                    <input type="hidden" name="pack" value={p.id} /><input type="hidden" name="ret" value={ret} />
                    <b>{left} left</b>
                    <div>{p.products?.name ?? p.product_id}<div className="small">{p.used} used, {p.held} booked · expires {fmtDay(p.expires_at)}</div></div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <input name="entries" type="number" min={1} max={left} defaultValue={left} aria-label="Entries to refund" style={{ width: 80 }} />
                      <button className="btn sm">Request</button>
                    </div>
                  </form>
                );
              })}
            </div>
          );
        })}
      </div>
    </section>
  );
}
