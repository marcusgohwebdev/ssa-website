import StaffNav from "@/components/StaffNav";
import Notice from "@/components/Notice";
import { requireStaff, todayKL, dayRange, addDays, validDay } from "@/lib/staff";
import { dayKey, fmtDay, fmtTime } from "@/lib/format";
import { saveRota, setRole } from "../actions";
import Link from "next/link";

export const metadata = { title: "Staff: rota" };

type Staff = { id: string; full_name: string; email: string; role: string };
const ROLE: Record<string, string> = { instructor: "Instructor", desk: "Front desk", heads: "Head", parent: "Parent" };

export default async function Page({ searchParams }: { searchParams: Promise<{ from?: string; msg?: string; error?: string }> }) {
  const sp = await searchParams;
  const start = validDay(sp.from);
  const { supabase, profile } = await requireStaff(["desk", "heads"]);
  const isHead = profile.role === "heads";
  const [from] = dayRange(start), [, to] = dayRange(addDays(start, 6));
  const ret = `/staff/rota?from=${start}`;

  const [{ data: sess }, { data: staffData }] = await Promise.all([
    supabase.from("sessions").select("id,starts_at,kind,age_group,status,coach_id,coaches,boats").gte("starts_at", from).lte("starts_at", to).order("starts_at"),
    supabase.rpc("staff_list"),
  ]);
  const staff = (staffData ?? []) as Staff[];
  const coaches = staff.filter((s) => s.role === "instructor" || s.role === "heads");
  const sessions = sess ?? [];
  const days = [...new Set(sessions.map((s) => dayKey(s.starts_at)))];
  const unassigned = sessions.filter((s) => !s.coach_id && s.status === "open").length;

  return (
    <section className="band grey member">
      <div className="wrap">
        <StaffNav role={profile.role} current="/staff/rota" />
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", justifyContent: "space-between" }}>
          <h1 style={{ margin: 0 }}>Coach rota</h1>
          <div style={{ display: "flex", gap: 6 }}>
            <Link className="btn sm ghost" href={`/staff/rota?from=${addDays(start, -7)}`}>← Previous week</Link>
            {start !== todayKL() && <Link className="btn sm ghost" href="/staff/rota">This week</Link>}
            <Link className="btn sm ghost" href={`/staff/rota?from=${addDays(start, 7)}`}>Next week →</Link>
          </div>
        </div>
        <Notice msg={sp.msg} error={sp.error} />
        <p className="small">{fmtDay(from)} to {fmtDay(to)} · {unassigned ? `${unassigned} sessions have no coach yet.` : "Every session has a coach."} Places per session = the lower of boats × crew and coaches × children per coach.</p>
        {coaches.length === 0 && <p className="notice">No instructors yet. {isHead ? "Add one under Staff roles below." : "Ask a Head to add instructors."}</p>}

        {days.map((d) => (
          <div key={d} style={{ marginTop: 18 }}>
            <h3 style={{ margin: "0 0 8px" }}>{fmtDay(sessions.find((s) => dayKey(s.starts_at) === d)!.starts_at)}</h3>
            {sessions.filter((s) => dayKey(s.starts_at) === d).map((s) => (
              <form key={s.id} action={saveRota} className="slot" style={{ background: "var(--white)", gridTemplateColumns: "70px minmax(0,1fr) auto" }}>
                <input type="hidden" name="session" value={s.id} /><input type="hidden" name="ret" value={ret} />
                <b>{fmtTime(s.starts_at)}</b>
                <div><b>{s.kind}</b> <span className="tag">{s.age_group}</span>{s.status !== "open" && <> <span className="tag dark">Cancelled</span></>}</div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                  <select name="coach" defaultValue={s.coach_id ?? ""} aria-label="Coach" style={{ width: 180 }}>
                    <option value="">No coach yet</option>
                    {coaches.map((c) => <option key={c.id} value={c.id}>{c.full_name || c.email}</option>)}
                  </select>
                  <label className="small" style={{ margin: 0 }}>Coaches <input name="coaches" type="number" min={1} defaultValue={s.coaches} style={{ width: 64 }} /></label>
                  <label className="small" style={{ margin: 0 }}>Boats <input name="boats" type="number" min={0} defaultValue={s.boats} style={{ width: 64 }} /></label>
                  <button className="btn sm ghost">Save</button>
                </div>
              </form>
            ))}
          </div>
        ))}
        {days.length === 0 && <p>No sessions this week.</p>}

        <h2 style={{ marginTop: 32 }}>Staff</h2>
        <div className="card" style={{ overflowX: "auto" }}>
          <table className="list">
            <thead><tr><th>Name</th><th>Email</th><th>Role</th></tr></thead>
            <tbody>{staff.map((s) => <tr key={s.id}><td>{s.full_name || "(no name yet)"}</td><td>{s.email}</td><td>{ROLE[s.role]}</td></tr>)}</tbody>
          </table>
        </div>
        {isHead && (
          <form action={setRole} className="card form" style={{ marginTop: 12, maxWidth: 560 }}>
            <h3 style={{ margin: 0 }}>Staff roles</h3>
            <p className="small" style={{ margin: 0 }}>The person must log in once first. Set them back to Parent to remove staff access.</p>
            <input type="hidden" name="ret" value={ret} />
            <div><label htmlFor="re">Email</label><input id="re" name="email" type="email" required /></div>
            <div><label htmlFor="rr">Role</label>
              <select id="rr" name="role" defaultValue="instructor"><option value="instructor">Instructor</option><option value="desk">Front desk</option><option value="heads">Head</option><option value="parent">Parent (no staff access)</option></select></div>
            <button className="btn sm">Update role</button>
          </form>
        )}
      </div>
    </section>
  );
}
