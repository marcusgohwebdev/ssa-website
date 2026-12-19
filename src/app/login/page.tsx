import { redirect } from "next/navigation";
import LoginForm from "@/components/LoginForm";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Member login" };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (user) redirect(next?.startsWith("/") ? next : "/account");
  return (
    <section className="band member">
      <div className="wrap" style={{ maxWidth: 520 }}>
        <h1>Member login</h1>
        <div className="card">
          {error && <p className="notice err" role="alert">That link has expired or was already used. Ask for a new one.</p>}
          <LoginForm next={next} />
        </div>
      </div>
    </section>
  );
}
