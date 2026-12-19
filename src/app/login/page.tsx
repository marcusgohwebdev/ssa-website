export const metadata = { title: "Member login" };
export default function Page() {
  return (
    <section className="band" style={{ paddingTop: "calc(var(--hh) + 48px)", minHeight: "70vh" }}>
      <div className="wrap" style={{ maxWidth: 560 }}>
        <h1>Member login</h1>
        <div className="card">
          <p>Parent accounts, packs and the booking calendar are being built next.</p>
          <p className="small">Logins will use email (magic link) through Supabase Auth.</p>
        </div>
      </div>
    </section>
  );
}
