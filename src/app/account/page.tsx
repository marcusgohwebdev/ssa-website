import Link from "next/link";
import MemberNav from "@/components/MemberNav";
import Notice from "@/components/Notice";
import { requireUser } from "@/lib/auth";
import { ageGroup, fmtDay, fmtTime } from "@/lib/format";
import { rm } from "@/lib/content";
import { saveProfile, addChild, cancelBooking, acceptOffer, declineOffer } from "./actions";

export const metadata = { title: "My account" };

type Child = { id: string; name: string; birth_date: string; level: string; waiver_signed_at: string | null };
type Pack = { id: string; child_id: string; product_id: string; total: number; used: number; held: number; expires_at: string; products: { name: string } | null };
type Sub = { child_id: string; product_id: string; paid_until: string };
type Sess = { id: string; starts_at: string; kind: string; age_group: string; status: string };
type Booking = { id: string; child_id: string; status: string; sessions: Sess | null };
type Wait = { session_id: string; child_id: string; offered_at: string | null; sessions: Sess | null };

export default async function Page({ searchParams }: { searchParams: Promise<{ msg?: string; error?: string }> }) {
  const { msg, error } = await searchParams;
  const { supabase, user, profile } = await requireUser();
  const now = new Date().toISOString();

  const { data: kids } = await supabase.from("children").select("id,name,birth_date,level,waiver_signed_at").eq("parent_id", user.id).order("created_at");
  const children = (kids ?? []) as Child[];
  const ids = children.map((c) => c.id);
  const none = ["00000000-0000-0000-0000-000000000000"];
  const [packs, subs, bookings, waits, credits, notes] = await Promise.all([
    supabase.from("packs").select("id,child_id,product_id,total,used,held,expires_at,products(name)").in("child_id", ids.length ? ids : none).gt("expires_at", now).order("expires_at"),
    supabase.from("subscriptions").select("child_id,product_id,paid_until").in("child_id", ids.length ? ids : none),
    supabase.from("bookings").select("id,child_id,status,sessions!inner(id,starts_at,kind,age_group,status)").in("child_id", ids.length ? ids : none).eq("status", "booked").gt("sessions.starts_at", now),
    supabase.from("waitlist").select("session_id,child_id,offered_at,sessions(id,starts_at,kind,age_group,status)").in("child_id", ids.length ? ids : none),
    supabase.from("credits").select("amount,expires_at").eq("parent_id", user.id).gt("expires_at", now),
    supabase.from("notifications").select("id,body,created_at").eq("parent_id", user.id).order("created_at", { ascending: false }).limit(8),
  ]);
  const P = (packs.data ?? []) as unknown as Pack[];
  const S = (subs.data ?? []) as Sub[];
  const B = ((bookings.data ?? []) as unknown as Booking[]).sort((a, b) => (a.sessions!.starts_at < b.sessions!.starts_at ? -1 : 1));
  const W = (waits.data ?? []) as unknown as Wait[];
  const credit = (credits.data ?? []).reduce((t, c) => t + Number(c.amount), 0);
  const name = (id: string) => children.find((c) => c.id === id)?.name ?? "";
  const soon = (iso: string) => new Date(iso).getTime() - Date.now() < 24 * 3600e3;

  return (
    <section className="band grey member">
      <div className="wrap">
        <MemberNav role={profile.role} current="/account" />
        <h1>Hello{profile.full_name ? `, ${profile.full_name.split(" ")[0]}` : ""}</h1>
        <Notice msg={msg} error={error} />

        {W.filter((w) => w.offered_at).map((w) => (
          <div key={w.session_id + w.child_id} className="card" style={{ marginTop: 16, borderColor: "var(--sea)", borderWidth: 2 }}>
            <p><b>A place opened for {name(w.child_id)}:</b> {w.sessions?.kind}, {fmtDay(w.sessions!.starts_at)} {fmtTime(w.sessions!.starts_at)}</p>
            <div style={{ display: "flex", gap: 8 }}>
              <form action={acceptOffer}><input type="hidden" name="session" value={w.session_id} /><input type="hidden" name="child" value={w.child_id} /><button className="btn sm">Accept</button></form>
              <form action={declineOffer}><input type="hidden" name="session" value={w.session_id} /><input type="hidden" name="child" value={w.child_id} /><button className="btn sm ghost">Decline</button></form>
            </div>
          </div>
        ))}

        <h2 style={{ marginTop: 28 }}>Children</h2>
        <div className="grid">
          {children.map((c) => {
            const cp = P.filter((p) => p.child_id === c.id);
            const sub = S.find((s) => s.child_id === c.id);
            return (
              <div key={c.id} className="card">
                <h3 style={{ margin: "0 0 6px" }}>{c.name}</h3>
                <p className="small" style={{ margin: "0 0 10px" }}><span className="tag dark">{ageGroup(c.birth_date)}</span> <span className="tag">{c.level}</span></p>
                {c.waiver_signed_at
                  ? <p className="small">Waiver signed {fmtDay(c.waiver_signed_at)}</p>
                  : <p><Link className="btn sm" href={`/account/waiver?child=${c.id}`}>Sign waiver to book</Link></p>}
                {cp.map((p) => {
                  const left = p.total - p.used - p.held;
                  return (
                    <div key={p.id} style={{ margin: "10px 0" }}>
                      <div className="small" style={{ display: "flex", justifyContent: "space-between" }}>
                        <b>{p.products?.name ?? p.product_id}</b><span>{left} of {p.total} left{p.held ? ` (${p.held} booked)` : ""}</span>
                      </div>
                      <div className="meter" aria-hidden><i style={{ width: `${(left / p.total) * 100}%` }} /></div>
                      <div className="small">Use by {fmtDay(p.expires_at)}</div>
                    </div>
                  );
                })}
                {sub && <p className="small">Dragon boat paid until {fmtDay(sub.paid_until)}</p>}
                {!cp.length && !sub && <p className="small">No packs yet. <Link href="/buy">See packs</Link></p>}
                {c.waiver_signed_at && <p style={{ marginBottom: 0 }}><Link className="btn sm" href={`/book?child=${c.id}`}>Book sessions</Link></p>}
              </div>
            );
          })}
          <form action={addChild} className="card form">
            <h3 style={{ margin: 0 }}>Add a child</h3>
            <div><label htmlFor="cn">Name</label><input id="cn" name="name" required /></div>
            <div><label htmlFor="cb">Date of birth</label><input id="cb" name="birth_date" type="date" required /></div>
            <div><label htmlFor="cl">Level</label>
              <select id="cl" name="level" defaultValue="Beginner"><option>Beginner</option><option>Improver</option><option>Intermediate</option><option>Advanced</option></select></div>
            <button className="btn sm">Add child</button>
          </form>
        </div>

        <h2 style={{ marginTop: 28 }}>Upcoming sessions</h2>
        {B.length === 0 && <p>Nothing booked yet.</p>}
        {B.map((b) => (
          <div key={b.id} className="slot" style={{ background: "var(--white)" }}>
            <div><b>{fmtTime(b.sessions!.starts_at)}</b><div className="small">{fmtDay(b.sessions!.starts_at)}</div></div>
            <div><b>{b.sessions!.kind}</b><div className="small">{name(b.child_id)} · {b.sessions!.age_group}</div></div>
            <form action={cancelBooking}>
              <input type="hidden" name="booking" value={b.id} />
              <button className="btn sm ghost" title={soon(b.sessions!.starts_at) ? "Less than 24h: the entry will be used" : "Entry goes back to the pack"}>
                {soon(b.sessions!.starts_at) ? "Cancel (entry used)" : "Cancel"}
              </button>
            </form>
          </div>
        ))}
        {W.filter((w) => !w.offered_at).length > 0 && <p className="small">On the waitlist: {W.filter((w) => !w.offered_at).map((w) => `${name(w.child_id)} for ${w.sessions?.kind} ${fmtDay(w.sessions!.starts_at)}`).join("; ")}</p>}

        <div className="grid" style={{ marginTop: 28 }}>
          <form action={saveProfile} className="card form">
            <h3 style={{ margin: 0 }}>Your details</h3>
            <div><label htmlFor="pn">Full name</label><input id="pn" name="full_name" defaultValue={profile.full_name} required /></div>
            <div><label htmlFor="pp">Phone</label><input id="pp" name="phone" type="tel" defaultValue={profile.phone ?? ""} /></div>
            <p className="small" style={{ margin: 0 }}>{user.email} · {profile.family === "shp" ? "SHP family (weekday CCA)" : "Public family"}. The front desk sets SHP status.</p>
            <button className="btn sm">Save</button>
          </form>
          <div className="card">
            <h3 style={{ marginTop: 0 }}>Credit</h3>
            <p className="big">{rm(credit)}</p>
            <p className="small">From approved refunds. Valid 3 months, usable on packs and fees (not cash).</p>
          </div>
          <div className="card">
            <h3 style={{ marginTop: 0 }}>Messages</h3>
            {(notes.data ?? []).length === 0 && <p className="small">No messages yet.</p>}
            <ul className="small" style={{ paddingLeft: 18, margin: 0 }}>
              {(notes.data ?? []).map((n) => <li key={n.id} style={{ marginBottom: 6 }}>{n.body} ({fmtDay(n.created_at)})</li>)}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
