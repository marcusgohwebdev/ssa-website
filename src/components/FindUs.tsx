import Link from "next/link";

export default function FindUs() {
  return (
    <section className="band teal">
      <div className="wrap split">
        <div>
          <h2>Find us</h2>
          <p>Address to add.</p>
          <p className="small">The club&apos;s address, a map link and opening hours go here.</p>
        </div>
        <div className="row"><Link className="btn light" href="/contact">Contact us</Link></div>
      </div>
    </section>
  );
}
