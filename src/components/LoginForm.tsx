"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function LoginForm({ next }: { next?: string }) {
  const [mode, setMode] = useState<"link" | "password">("link");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [err, setErr] = useState("");
  const dest = next?.startsWith("/") && !next.startsWith("//") ? next : "/account";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    const supabase = createClient();
    if (mode === "password") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) { setErr(error.message); setState("error"); return; }
      window.location.assign(dest);
      return;
    }
    const redirect = new URL("/auth/callback", window.location.origin);
    redirect.searchParams.set("next", dest);
    const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: redirect.toString() } });
    if (error) { setErr(error.message); setState("error"); } else setState("sent");
  }

  if (state === "sent") return <p className="notice" role="status">Check <b>{email}</b> for a login link. You can close this tab.</p>;
  return (
    <form className="form" onSubmit={submit}>
      <div className="pills" role="tablist" aria-label="Login method">
        <a href="#" role="tab" aria-selected={mode === "link"} className={mode === "link" ? "on" : ""} onClick={(e) => { e.preventDefault(); setMode("link"); setState("idle"); }}>Email link</a>
        <a href="#" role="tab" aria-selected={mode === "password"} className={mode === "password" ? "on" : ""} onClick={(e) => { e.preventDefault(); setMode("password"); setState("idle"); }}>Password</a>
      </div>
      <div>
        <label htmlFor="email">Email</label>
        <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      {mode === "password" && (
        <div>
          <label htmlFor="pw">Password</label>
          <input id="pw" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
      )}
      {state === "error" && <p className="notice err" role="alert">{err}</p>}
      <button className="btn" disabled={state === "sending"}>
        {state === "sending" ? "Please wait…" : mode === "link" ? "Email me a login link" : "Log in"}
      </button>
      {mode === "link"
        ? <p className="small">New here? The same link creates your parent account. No password needed.</p>
        : <p className="small">For accounts the club has set a password on, such as staff.</p>}
    </form>
  );
}
