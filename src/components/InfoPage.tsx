import Hero from "@/components/Hero";
import FindUs from "@/components/FindUs";

export default function InfoPage({ title, sub, photo, items, extra }: {
  title: string; sub: string; photo: string; items: readonly (readonly [string, string])[]; extra?: Record<string, React.ReactNode>;
}) {
  return (
    <>
      <Hero photo={photo} alt="" title={title} sub={sub} />
      <section className="band">
        <div className="wrap grid">
          {items.map(([h, t]) => (
            <div className="card" key={h}><h3>{h}</h3><p>{t}</p>{extra?.[h]}</div>
          ))}
        </div>
      </section>
      <FindUs />
    </>
  );
}
