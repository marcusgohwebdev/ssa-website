import { notFound } from "next/navigation";
import MemberNav from "@/components/MemberNav";
import Notice from "@/components/Notice";
import { requireUser } from "@/lib/auth";
import { signWaiver } from "../actions";

export const metadata = { title: "Waiver" };

export default async function Page({ searchParams }: { searchParams: Promise<{ child?: string; msg?: string; error?: string }> }) {
  const { child, msg, error } = await searchParams;
  const { supabase, profile } = await requireUser();
  if (!child) notFound();
  const { data: c } = await supabase.from("children").select("id,name,medical,emergency_contact,waiver_signed_at").eq("id", child).single();
  if (!c) notFound();
  return (
    <section className="band grey member">
      <div className="wrap" style={{ maxWidth: 720 }}>
        <MemberNav role={profile.role} current="/account" />
        <h1>Ignite waiver: {c.name}</h1>
        <Notice msg={msg} error={error} />
        <form action={signWaiver} className="card form">
          <input type="hidden" name="child" value={c.id} />
          <div><label htmlFor="med">Medical conditions, allergies or medication</label>
            <textarea id="med" name="medical" rows={3} defaultValue={c.medical} placeholder="None" /></div>
          <div><label htmlFor="em">Emergency contact (name and phone)</label>
            <input id="em" name="emergency_contact" required defaultValue={c.emergency_contact} /></div>
          <div className="notice small">
            {/* Placeholder wording: replace with the club's approved waiver text before launch. */}
            Water sports carry risk. Your child must wear a buoyancy aid at all times on the water and follow instructors&apos; directions.
            Sessions may be cancelled for weather, lightning or jellyfish, in which case entries are returned.
          </div>
          <label className="chk"><input type="checkbox" name="swim" /> My child can swim, or the instructors know they cannot.</label>
          <label className="chk"><input type="checkbox" name="consent" /> I am the parent or guardian and agree to the waiver.</label>
          <button className="btn">{c.waiver_signed_at ? "Update and re-sign" : "Sign waiver"}</button>
        </form>
      </div>
    </section>
  );
}
