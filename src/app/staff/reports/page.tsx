import Link from "next/link";
import StaffNav from "@/components/StaffNav";
import { requireStaff, todayKL } from "@/lib/staff";
import { rm } from "@/lib/content";

export const metadata = { title: "Staff: reports" };

const STATUS: Record<string, string> = { attended: "Present", no_show: "Absent", booked: "Booked (not checked in)", late_cancel: "Late cancel", cancelled: "Cancelled 24h+", club_cancelled: "Club cancelled" };

function count<T>(rows: T[], key: (r: T) => string, val: (r: T) => number = () => 1) {
  const m = new Map<string, number>();
  for (const r of rows) m.set(key(r), (m.get(key(r)) ?? 0) + val(r));
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

function Table({ rows, money, label }: { rows: [string, number][]; money?: boolean; label: string }) {
  if (!rows.length) return <p className="small">Nothing yet.</p>;
  return (
    <table className="list" aria-label={label}>
      <tbody>{rows.map(([k, v]) => <tr key={k}><td>{k}</td><td style={{ textAlign: "right" }}><b>{money ? rm(v) : v}</b></td></tr>)}</tbody>
    </table>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const sp = await searchParams;
  const month = sp.month && /^\d{4}-\d{2}$/.test(sp.month) ? sp.month : todayKL().slice(0, 7);
  const [y, m] = month.split("-").map(Number);
  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  const prev = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
  const from = new Date(`${month}-01T00:00:00+08:00`).toISOString(), to = new Date(`${next}-01T00:00:00+08:00`).toISOString();
  const now = new Date().toISOString();
  const { supabase, profile } = await requireStaff(["desk", "heads"]);

  const [{ data: pays }, { data: books }, { data: packs }, { data: credits }, { data: refunds }, { data: sess }] = await Promise.all([
    supabase.from("payments").select("amount,method,channel,revenue_tag,products(name)").eq("status", "paid").gte("created_at", from).lt("created_at", to),
    supabase.from("bookings").select("status,sessions!inner(kind,starts_at)").gte("sessions.starts_at", from).lt("sessions.starts_at", to),
    supabase.from("packs").select("product_id,total,used,held,expires_at,purchased_at,products(name)").gt("expires_at", now),
    supabase.from("credits").select("amount").gt("expires_at", now),
    supabase.from("refund_requests").select("amount,status").gte("created_at", from).lt("created_at", to),
    supabase.from("sessions").select("status").gte("starts_at", from).lt("starts_at", to),
  ]);
  const P = (pays ?? []) as unknown as { amount: number; method: string; revenue_tag: string; products: { name: string } | null }[];
  const B = (books ?? []) as unknown as { status: string; sessions: { kind: string } }[];
  const K = (packs ?? []) as unknown as { product_id: string; total: number; used: number; held: number; products: { name: string } | null }[];
  const revenue = P.reduce((t, p) => t + Number(p.amount), 0);
  const attended = B.filter((b) => b.status === "attended").length, noShow = B.filter((b) => b.status === "no_show").length;
  const label = new Date(`${month}-15T00:00:00+08:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" });

  const stat = (title: string, value: string, note?: string) => (
    <div className="card"><div className="small">{title}</div><div className="big" style={{ fontSize: 32, margin: "6px 0" }}>{value}</div>{note && <div className="small">{note}</div>}</div>
  );

  return (
    <section className="band grey member">
      <div className="wrap">
        <StaffNav role={profile.role} current="/staff/reports" />
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", justifyContent: "space-between" }}>
          <h1 style={{ margin: 0 }}>Reports: {label}</h1>
          <div style={{ display: "flex", gap: 6 }}>
            <Link className="btn sm ghost" href={`/staff/reports?month=${prev}`}>← {prev}</Link>
            <Link className="btn sm ghost" href={`/staff/reports?month=${next}`}>{next} →</Link>
          </div>
        </div>
        <div className="grid" style={{ marginTop: 16 }}>
          {stat("Revenue", rm(revenue), `${P.length} payments`)}
          {stat("Attendance", `${attended}`, `${noShow} absent · ${attended + noShow ? Math.round((attended / (attended + noShow)) * 100) : 0}% turn-up`)}
          {stat("Sessions", `${(sess ?? []).length}`, `${(sess ?? []).filter((s) => s.status === "cancelled").length} cancelled by the club`)}
          {stat("Unused entries (all active packs)", `${K.reduce((t, p) => t + p.total - p.used - p.held, 0)}`, `${K.reduce((t, p) => t + p.held, 0)} booked ahead`)}
          {stat("Credit outstanding", rm((credits ?? []).reduce((t, c) => t + Number(c.amount), 0)), `${(refunds ?? []).filter((r) => r.status === "approved").length} refunds approved this month`)}
        </div>
        <div className="grid" style={{ marginTop: 16 }}>
          <div className="card"><h3 style={{ marginTop: 0 }}>Revenue by product</h3><Table label="Revenue by product" money rows={count(P, (p) => p.products?.name ?? p.revenue_tag, (p) => Number(p.amount))} /></div>
          <div className="card"><h3 style={{ marginTop: 0 }}>Revenue by method</h3><Table label="Revenue by method" money rows={count(P, (p) => p.method, (p) => Number(p.amount))} /></div>
          <div className="card"><h3 style={{ marginTop: 0 }}>Bookings by outcome</h3><Table label="Bookings by outcome" rows={count(B, (b) => STATUS[b.status] ?? b.status)} /></div>
          <div className="card"><h3 style={{ marginTop: 0 }}>Attended by activity</h3><Table label="Attended by activity" rows={count(B.filter((b) => b.status === "attended"), (b) => b.sessions.kind)} /></div>
          <div className="card"><h3 style={{ marginTop: 0 }}>Unused entries by pack</h3><Table label="Unused entries by pack" rows={count(K, (p) => p.products?.name ?? p.product_id, (p) => p.total - p.used - p.held)} /></div>
        </div>
      </div>
    </section>
  );
}
