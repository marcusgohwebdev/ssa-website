import Link from "next/link";
import StaffNav from "@/components/StaffNav";
import Notice from "@/components/Notice";
import { requireStaff, dayRange, addDays, validDay, todayKL } from "@/lib/staff";
import { ageGroup, fmtDay, fmtTime } from "@/lib/format";
import { checkIn, noShow, headcount, cancelSession, decideDay } from "./actions";

export const metadata = { title: "Staff: today" };

type Sess = { id: string; starts_at: string; ends_at: string; kind: string; age_group: string; status: string; cancel_reason: string | null; boats: number; coaches: number; coach_id: string | null; headcount_out: number | null; headcount_back: number | null };
type Row = { id: string; session_id: string; status: string; children: { name: string; birth_date: string; level: string; medical: string; emergency_contact: string; profiles: { full_name: string; phone: string | null } | null } | null };

const STATUS: Record<string, string> = { booked: "Booked", attended: "Present", no_show: "Absent", late_cancel: "Late cancel", cancelled: "Cancelled", club_cancelled: "Club cancelled" };

export default async function Page({ searchParams }: { searchParams: Promise<{ day?: string; msg?: string; error?: string }> }) {
  const sp = await searchParams;
  const day = validDay(sp.day);
  const { supabase, user, profile } = await requireStaff();
  const [from, to] = dayRange(day);
  const ret = `/staff?day=${day}`;
  const isHead = profile.role === "heads";

  const [{ data: sess }, { data: avail }, { data: gng }, { data: staff }] = await Promise.all([
    supabase.from("sessions").select("*").gte("starts_at", from).lte("starts_at", to).order("starts_at"),
    supabase.rpc("session_availability", { p_from: from, p_to: to }),
    supabase.from("go_no_go").select("*").eq("day", day).maybeSingle(),
    supabase.from("profiles").select("id,full_name").neq("role", "parent"),
  ]);
  const sessions = (sess ?? []) as Sess[];
  const ids = sessions.map((s) => s.id);
  const { data: rows } = ids.length
    ? await supabase.from("bookings").select("id,session_id,status,children(name,birth_date,level,medical,emergency_contact,profiles(full_name,phone))").in("session_id", ids).neq("status", "cancelled")
    : { data: [] };
  const roster = (rows ?? []) as unknown as Row[];
  const cap = new Map(((avail ?? []) as { session_id: string; capacity: number; booked: number }[]).map((a) => [a.session_id, a]));
  const coachName = (id: string | null) => (staff ?? []).find((s) => s.id === id)?.full_name || (id ? "Coach" : "No coach yet");

  return (
    <section className="band grey member">
      <div className="wrap">
        <StaffNav role={profile.role} current="/staff" />
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", justifyContent: "space-between" }}>
          <h1 style={{ margin: 0 }}>{day === todayKL() ? "Today" : fmtDay(from)}<span className="small" style={{ fontWeight: 400 }}> · {fmtDay(from)}</span></h1>
          <form style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <Link className="btn sm ghost" href={`/staff?day=${addDays(day, -1)}`} aria-label="Previous day">←</Link>
            <input type="date" name="day" defaultValue={day} aria-label="Day" style={{ width: "auto" }} />
            <button className="btn sm ghost">Go</button>
            <Link className="btn sm ghost" href={`/staff?day=${addDays(day, 1)}`} aria-label="Next day">→</Link>
          </form>
        </div>
        <Notice msg={sp.msg} error={sp.error} />

        <div className="card" style={{ marginTop: 16 }}>
          <h3 style={{ marginTop: 0 }}>Go / no-go {gng?.decision && <span className="tag dark">{gng.decision === "go" ? "GO" : "NO-GO"}</span>}</h3>
          {gng?.decision
            ? <p className="small">Weather {gng.weather_ok ? "OK" : "not OK"} · Lightning {gng.lightning_ok ? "clear" : "risk"} · Jellyfish {gng.jellyfish_ok ? "clear" : "present"} · decided {fmtTime(gng.decided_at)}</p>
            : <p className="small">No decision yet for this day.</p>}
          {isHead && (
            <form action={decideDay} className="form" style={{ gap: 8 }}>
              <input type="hidden" name="day" value={day} /><input type="hidden" name="ret" value={ret} />
              <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
                <label className="chk"><input type="checkbox" name="weather" defaultChecked={gng?.weather_ok ?? false} /> Weather OK</label>
                <label className="chk"><input type="checkbox" name="lightning" defaultChecked={gng?.lightning_ok ?? false} /> No lightning</label>
                <label className="chk"><input type="checkbox" name="jellyfish" defaultChecked={gng?.jellyfish_ok ?? false} /> No jellyfish</label>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "end" }}>
                <button className="btn sm" name="go" value="1">Go</button>
                <input name="reason" placeholder="No-go reason (sent to parents)" style={{ flex: 1, minWidth: 200 }} />
                <button className="btn sm ghost" name="go" value="0">No-go: cancel all sessions</button>
              </div>
            </form>
          )}
        </div>

        {sessions.length === 0 && <p style={{ marginTop: 20 }}>No sessions on this day.</p>}
        {sessions.map((s) => {
          const list = roster.filter((r) => r.session_id === s.id);
          const a = cap.get(s.id);
          const mine = s.coach_id === user.id;
          const live = s.status === "open";
          return (
            <div key={s.id} className="card" style={{ marginTop: 16, ...(mine ? { borderColor: "var(--sea)", borderWidth: 2 } : {}) }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 8 }}>
                <div>
                  <h3 style={{ margin: 0 }}>{fmtTime(s.starts_at)}–{fmtTime(s.ends_at)} {s.kind}</h3>
                  <p className="small" style={{ margin: "4px 0 0" }}>
                    <span className="tag dark">{s.age_group}</span> {coachName(s.coach_id)}{mine && " (you)"} · {a?.booked ?? 0}/{a?.capacity ?? 0} booked · {s.boats} boats, {s.coaches} coach{s.coaches === 1 ? "" : "es"}
                  </p>
                </div>
                {!live && <span className="tag dark">Cancelled{s.cancel_reason ? `: ${s.cancel_reason}` : ""}</span>}
              </div>

              {list.length === 0 ? <p className="small">No bookings.</p> : (
                <div style={{ overflowX: "auto", marginTop: 8 }}>
                  <table className="list">
                    <thead><tr><th>Child</th><th>Medical and emergency</th><th>Status</th><th>Check-in</th></tr></thead>
                    <tbody>
                      {list.map((r) => (
                        <tr key={r.id}>
                          <td><b>{r.children?.name}</b><div className="small">{r.children && ageGroup(r.children.birth_date)} · {r.children?.level}</div></td>
                          <td className="small">{r.children?.medical ? <b>{r.children.medical}</b> : "None noted"}<div>{r.children?.emergency_contact}</div><div>Parent: {r.children?.profiles?.full_name} {r.children?.profiles?.phone}</div></td>
                          <td><span className={`tag${r.status === "attended" ? " dark" : ""}`}>{STATUS[r.status] ?? r.status}</span></td>
                          <td>
                            {r.status === "booked" && live && (
                              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                <form action={checkIn}><input type="hidden" name="booking" value={r.id} /><input type="hidden" name="present" value="1" /><input type="hidden" name="ret" value={ret} /><button className="btn sm">Present</button></form>
                                <form action={noShow}><input type="hidden" name="booking" value={r.id} /><input type="hidden" name="ret" value={ret} /><button className="btn sm ghost">Absent</button></form>
                              </div>
                            )}
                            {r.status === "attended" && (
                              <form action={checkIn}><input type="hidden" name="booking" value={r.id} /><input type="hidden" name="present" value="0" /><input type="hidden" name="ret" value={ret} /><button className="linkbtn">Undo</button></form>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {live && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 12, alignItems: "end" }}>
                  <form action={headcount} style={{ display: "flex", gap: 6, alignItems: "end" }}>
                    <input type="hidden" name="session" value={s.id} /><input type="hidden" name="ret" value={ret} />
                    <div><label htmlFor={`o${s.id}`}>Out</label><input id={`o${s.id}`} name="out" type="number" min={0} defaultValue={s.headcount_out ?? ""} style={{ width: 80 }} /></div>
                    <div><label htmlFor={`b${s.id}`}>Back</label><input id={`b${s.id}`} name="back" type="number" min={0} defaultValue={s.headcount_back ?? ""} style={{ width: 80 }} /></div>
                    <button className="btn sm ghost">Save headcount</button>
                  </form>
                  {s.headcount_out != null && s.headcount_back != null && s.headcount_out !== s.headcount_back && <p className="notice err" style={{ margin: 0 }}>Headcount mismatch: {s.headcount_out} out, {s.headcount_back} back</p>}
                  <Link className="btn sm ghost" href={`/staff/logs?session=${s.id}`}>Write a log</Link>
                  {isHead && (
                    <form action={cancelSession} style={{ display: "flex", gap: 6, marginLeft: "auto" }}>
                      <input type="hidden" name="session" value={s.id} /><input type="hidden" name="ret" value={ret} />
                      <input name="reason" placeholder="Reason" aria-label="Cancel reason" style={{ width: 160 }} />
                      <button className="btn sm ghost">Cancel session</button>
                    </form>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
