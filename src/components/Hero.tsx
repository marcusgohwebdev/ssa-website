/* eslint-disable @next/next/no-img-element */
export function Wave() {
  return (
    <svg className="wave" viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 50 C240 90 480 10 720 40 C960 70 1200 20 1440 45 L1440 90 L0 90Z" fill="currentColor" />
    </svg>
  );
}

export default function Hero({ photo, alt, title, sub, big = false, children }: {
  photo: string; alt: string; title: React.ReactNode; sub?: string; big?: boolean; children?: React.ReactNode;
}) {
  return (
    <section className={`hero${big ? "" : " sub"}`}>
      <img className="bg" src={`/img/${photo}.jpg`} alt={alt} fetchPriority="high" />
      <div className="hero-in">
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
        {children}
      </div>
      <Wave />
    </section>
  );
}
