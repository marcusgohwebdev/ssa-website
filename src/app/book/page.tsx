import Link from "next/link";
import { redirect } from "next/navigation";
import MemberNav from "@/components/MemberNav";
import Notice from "@/components/Notice";
import { requireUser } from "@/lib/auth";
import { ageGroup, dayKey, fmtDay, fmtTime } from "@/lib/format";
import { book, waitlist } from "./actions";

export const metadata = { title: "Book sessions" };

type Sess = { id: string; starts_at: string; kind: string; age_group: string; audience: "cca" | "public"; status: string; session_kinds: { activity: string; bookable?: boolean } | null };

export default async function Page({ searchParams }: { searchParams: Promise<{ child?: string; msg?: string; error?: string }> }) {
  const { child, msg, error } = await searchParams;
  const { supabase, user, profile } = await requireUser();
  const { data: kids } = await supabase.from("children").select("id,name,birth_date,waiver_signed_at").eq("parent_id", user.id).order("created_at");
  const children = kids ?? [];
  const c = children.find((k) => k.id === child) ?? children[0];
  if (!c) redirect("/account?msg=" + encodeURIComponent("Add a child first."));
  if (c.id !== child) redirect(`/book?child=${c.id}`);

  const from = new Date(), to = new Date(Date.now() + 14 * 864e5);
  const grp = ageGroup(c.birth_date);
  const [sess, avail, mine, packs, sub, waits] = await Promise.all([
    supabase.from("sessions").select("id,starts_at,kind,age_group,audience,status,session_kinds(*)")
      .gte("starts_at", from.toISOString()).lte("starts_at", to.toISOString()).eq("status", "open")
      .in("age_group", [grp, "Open", "Public"]).order("starts_at"),
    supabase.rpc("session_availability", { p_from: from.toISOString(), p_to: to.toISOString() }),
    supabase.from("bookings").select("session_id").eq("child_id", c.id).eq("status", "booked"),
    supabase.from("packs").select("product_id,total,used,held,expires_at,products(activity)").eq("child_id", c.id).gt("expires_at", from.toISOString()),
    supabase.from("subscriptions").select("paid_until").eq("child_id", c.id).eq("product_id", "dragon").maybeSingle(),
    supabase.from("waitlist").select("session_id").eq("child_id", c.id),
  ]);
  const sessions = ((sess.data ?? []) as unknown as Sess[])
    .filter((s) => s.audience === "public" || profile.family === "shp");
  type Av = { session_id: string; capacity: number; booked: number };
  const A = new Map<string, Av>(((avail.data ?? []) as Av[]).map((a) => [a.session_id, a]));
  const booked = new Set((mine.data ?? []).map((b) => b.session_id));
  const waiting = new Set((waits.data ?? []).map((w) => w.session_id));
  const left: Record<string, number> = {};
  for (const p of (packs.data ?? []) as unknown as { product_id: string; total: number; used: number; held: number; products: { activity: string } | null }[]) {
    const a = p.product_id === "discover" ? "discover" : p.products?.activity ?? "";
    left[a] = (left[a] ?? 0) + p.total - p.used - p.held;
  }
  const dragonPaid = !!sub.data && sub.data.paid_until >= dayKey(from.toISOString());
  const days = [...new Set(sessions.map((s) => dayKey(s.starts_at)))];
  const closed = (iso: string) => new Date(iso).getTime() - Date.now() < 24 * 3600e3;

  return (
    <section className="band grey member">
      <div className="wrap">
        <MemberNav role={profile.role} current="/book" />
        <h1>Book sessions</h1>
        <Notice msg={msg} error={error} />
        <div className="pills" style={{ margin: "12px 0" }}>
          {children.map((k) => <Link key={k.id} href={`/book?child=${k.id}`} className={k.id === c.id ? "on" : ""} aria-current={k.id === c.id ? "page" : undefined}>{k.name}</Link>)}
        </div>
        <p>
          <span className="tag dark">{grp}</span>{" "}
          <span className="tag">Sailing: {left.sail ?? 0} left</span>{" "}
          {(left.discover ?? 0) > 0 && <><span className="tag">Discover (dinghy): {left.discover} left</span>{" "}</>}
          <span className="tag">Paddle: {left.paddle ?? 0} left</span>{" "}
          <span className="tag">Dragon boat: {dragonPaid ? "paid" : "not paid"}</span>
        </p>
        {!c.waiver_signed_at && <p className="notice err">Sign the waiver for {c.name} before booking. <Link href={`/account/waiver?child=${c.id}`}>Sign now</Link></p>}
        <p className="small">Booking closes 24h before each session. Cancel 24h+ ahead and the entry comes back.{profile.family !== "shp" && " Weekday CCA groups are for SHP families."}</p>

        {days.length === 0 && <p>No sessions for {c.name}&apos;s age group in the next 2 weeks.</p>}
        {days.map((d) => (
          <div key={d} style={{ marginTop: 20 }}>
            <h3 style={{ margin: "0 0 8px" }}>{fmtDay(sessions.find((s) => dayKey(s.starts_at) === d)!.starts_at)}</h3>
            {sessions.filter((s) => dayKey(s.starts_at) === d).map((s) => {
              const a = A.get(s.id), placesLeft = a ? a.capacity - a.booked : 0;
              const act = s.session_kinds?.activity ?? "";
              const canPay = act === "dragon" ? dragonPaid
                : (left[act] ?? 0) > 0 || (s.kind === "Dinghy sailing" && (left.discover ?? 0) > 0);
              let action: React.ReactNode;
              if (s.session_kinds?.bookable === false) action = <span className="tag">Launching July 2027</span>;
              else if (booked.has(s.id)) action = <span className="tag dark">Booked</span>;
              else if (closed(s.starts_at)) action = <span className="tag">Closed</span>;
              else if (placesLeft <= 0) action = waiting.has(s.id) ? <span className="tag">On waitlist</span> : (
                <form action={waitlist}><input type="hidden" name="session" value={s.id} /><input type="hidden" name="child" value={c.id} /><button className="btn sm ghost">Join waitlist</button></form>);
              else if (!canPay) action = <Link className="btn sm ghost" href="/buy">{act === "dragon" ? "Pay monthly fee" : "Buy a pack"}</Link>;
              else action = (
                <form action={book}><input type="hidden" name="session" value={s.id} /><input type="hidden" name="child" value={c.id} /><button className="btn sm" disabled={!c.waiver_signed_at}>Book</button></form>);
              return (
                <div key={s.id} className="slot" style={{ background: "var(--white)" }}>
                  <b>{fmtTime(s.starts_at)}</b>
                  <div><b>{s.kind}</b><div className="small">{s.age_group} · {s.audience === "cca" ? "Weekday CCA" : "Public"} · {s.session_kinds?.bookable === false ? "Not bookable yet" : placesLeft > 0 ? `${placesLeft} places left` : "Full"}</div></div>
                  {action}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}
