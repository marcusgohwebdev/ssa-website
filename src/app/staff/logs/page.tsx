import Link from "next/link";
import StaffNav from "@/components/StaffNav";
import Notice from "@/components/Notice";
import { requireStaff, todayKL, dayRange, addDays } from "@/lib/staff";
import { fmtDay, fmtTime } from "@/lib/format";
import { addLog, reviewLog } from "../actions";

export const metadata = { title: "Staff: session logs" };

type Log = { id: string; type: string; body: string; created_at: string; reviewed_at: string | null; author_id: string; reviewed_by: string | null;
  sessions: { kind: string; starts_at: string } | null; children: { name: string } | null };
const TYPES: Record<string, string> = { incident: "Incident", near_miss: "Near miss", progress: "Progress" };

export default async function Page({ searchParams }: { searchParams: Promise<{ session?: string; show?: string; msg?: string; error?: string }> }) {
  const sp = await searchParams;
  const { supabase, profile } = await requireStaff();
  const isHead = profile.role === "heads";
  const today = todayKL();
  const [from] = dayRange(addDays(today, -7)), [, to] = dayRange(addDays(today, 1));

  const [{ data: sess }, { data: logs }, { data: staff }] = await Promise.all([
    supabase.from("sessions").select("id,kind,starts_at,age_group").gte("starts_at", from).lte("starts_at", to).order("starts_at", { ascending: false }),
    (() => { let q = supabase.from("session_logs").select("id,type,body,created_at,reviewed_at,author_id,reviewed_by,sessions(kind,starts_at),children(name)").order("created_at", { ascending: false }).limit(50);
      if (sp.show === "open") q = q.is("reviewed_at", null).neq("type", "progress"); return q; })(),
    supabase.from("profiles").select("id,full_name").neq("role", "parent"),
  ]);
  const sessions = sess ?? [];
  const sel = sp.session && sessions.some((s) => s.id === sp.session) ? sp.session : "";
  const { data: kids } = sel
    ? await supabase.from("bookings").select("children(id,name)").eq("session_id", sel).in("status", ["booked", "attended"])
    : { data: [] };
  const children = ((kids ?? []) as unknown as { children: { id: string; name: string } | null }[]).map((k) => k.children!).filter(Boolean);
  const who = (id: string | null) => (staff ?? []).find((s) => s.id === id)?.full_name || "Staff";

  return (
    <section className="band grey member">
      <div className="wrap">
        <StaffNav role={profile.role} current="/staff/logs" />
        <h1>Session logs</h1>
        <Notice msg={sp.msg} error={sp.error} />
        <div className="detail" style={{ marginTop: 12 }}>
          <div>
            <div className="pills" style={{ marginBottom: 12 }}>
              <Link href="/staff/logs" className={sp.show !== "open" ? "on" : ""}>All recent</Link>
              <Link href="/staff/logs?show=open" className={sp.show === "open" ? "on" : ""}>Incidents waiting for review</Link>
            </div>
            {(logs ?? []).length === 0 && <p>No logs yet.</p>}
            {((logs ?? []) as unknown as Log[]).map((l) => (
              <div key={l.id} className="card" style={{ marginBottom: 10 }}>
                <p className="small" style={{ margin: "0 0 6px" }}>
                  <span className={`tag${l.type === "progress" ? "" : " dark"}`}>{TYPES[l.type]}</span>{" "}
                  {l.children?.name && <b>{l.children.name} · </b>}
                  {l.sessions && `${l.sessions.kind}, ${fmtDay(l.sessions.starts_at)} · `}by {who(l.author_id)}, {fmtDay(l.created_at)} {fmtTime(l.created_at)}
                </p>
                <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{l.body}</p>
                {l.reviewed_at
                  ? <p className="small" style={{ margin: "6px 0 0" }}>Reviewed by {who(l.reviewed_by)}, {fmtDay(l.reviewed_at)}</p>
                  : isHead && <form action={reviewLog} style={{ marginTop: 6 }}><input type="hidden" name="log" value={l.id} /><button className="btn sm ghost">Mark reviewed</button></form>}
              </div>
            ))}
          </div>
          <aside className="price">
            <h3 style={{ marginTop: 0 }}>Write a log</h3>
            <form className="form" method="get" style={{ marginBottom: 12 }}>
              <div><label htmlFor="ls">Session</label>
                <select id="ls" name="session" defaultValue={sel}>
                  <option value="">Not linked to a session</option>
                  {sessions.map((s) => <option key={s.id} value={s.id}>{fmtDay(s.starts_at)} {fmtTime(s.starts_at)} {s.kind} {s.age_group}</option>)}
                </select></div>
              <button className="btn sm ghost">Pick session</button>
            </form>
            <form action={addLog} className="form">
              <input type="hidden" name="session" value={sel} />
              <div><label htmlFor="lt">Type</label>
                <select id="lt" name="type" defaultValue="progress"><option value="progress">Progress note</option><option value="near_miss">Near miss</option><option value="incident">Incident</option></select></div>
              {sel && <div><label htmlFor="lc">Child (optional)</label>
                <select id="lc" name="child" defaultValue=""><option value="">Whole group</option>{children.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>}
              <div><label htmlFor="lb">What happened</label><textarea id="lb" name="body" rows={5} required /></div>
              <button className="btn sm">Save log</button>
              <p className="small" style={{ margin: 0 }}>Incidents and near misses go to the Heads for review.</p>
            </form>
          </aside>
        </div>
      </div>
    </section>
  );
}
