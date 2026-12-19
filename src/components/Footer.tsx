import Link from "next/link";
import { PHOTO_CREDITS } from "@/lib/content";

export default function Footer() {
  return (
    <footer className="footer band" style={{ background: "var(--teal)" }}>
      <div className="wrap">
        <div className="fcols">
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/img/ignite-white.png" alt="Ignite @ wavefront" style={{ height: 40, width: "auto", marginBottom: 12 }} />
            <p className="small">Sailing, paddle sports and dragon boat.</p>
            <div className="row" style={{ marginTop: 12 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/img/aya.png" alt="Asian Yachting Academy" width={64} height={64} />
              <span className="small">Coaching by<br /><b>Asian Yachting Academy</b></span>
            </div>
          </div>
          <div><h4>Explore</h4>
            <Link href="/programmes">Programmes</Link><Link href="/facilities">Facilities</Link>
            <Link href="/events">Events</Link><Link href="/about">About us</Link><Link href="/login">Member login</Link>
          </div>
          <div><h4>Get in touch</h4><span className="small">Email, phone and WhatsApp to add</span><Link href="/contact">Contact us</Link></div>
          <div><h4>Follow</h4><span className="small">Instagram, Facebook and YouTube links to add</span></div>
        </div>
        <details className="small" style={{ marginTop: 24 }}>
          <summary style={{ cursor: "pointer" }}>Photo credits</summary>
          <ul style={{ paddingLeft: 18 }}>
            {Object.values(PHOTO_CREDITS).map((c) => (
              <li key={c.url}>{c.title}: {c.author}, <a href={c.url} style={{ display: "inline", textDecoration: "underline" }} rel="noopener">{c.licence}</a>, via Wikimedia Commons</li>
            ))}
          </ul>
        </details>
        <div className="row between small fbase">
          <span>© {new Date().getFullYear()} Ignite @ wavefront · Terms &amp; conditions (to add)</span>
          <a href="#top">Back to top</a>
        </div>
      </div>
    </footer>
  );
}
