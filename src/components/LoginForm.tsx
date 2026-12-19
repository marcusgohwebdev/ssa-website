"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function LoginForm({ next }: { next?: string }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [err, setErr] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    const redirect = new URL("/auth/callback", window.location.origin);
    if (next?.startsWith("/")) redirect.searchParams.set("next", next);
    const { error } = await createClient().auth.signInWithOtp({ email, options: { emailRedirectTo: redirect.toString() } });
    if (error) { setErr(error.message); setState("error"); } else setState("sent");
  }

  if (state === "sent") return <p className="notice" role="status">Check <b>{email}</b> for a login link. You can close this tab.</p>;
  return (
    <form className="form" onSubmit={submit}>
      <div>
        <label htmlFor="email">Email</label>
        <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      {state === "error" && <p className="notice err" role="alert">{err}</p>}
      <button className="btn" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Email me a login link"}</button>
      <p className="small">New here? The same link creates your parent account. No password needed.</p>
    </form>
  );
}
