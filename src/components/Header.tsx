"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const NAV = [
  ["/programmes", "Programmes"],
  ["/facilities", "Facilities"],
  ["/events", "Events"],
  ["/about", "About us"],
  ["/contact", "Contact"],
] as const;

export default function Header() {
  const path = usePathname();
  const [solid, setSolid] = useState(false);

  useEffect(() => {
    const update = () => {
      const hero = document.querySelector("main > .hero:first-child");
      setSolid(!hero || window.scrollY > 40);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [path]);

  return (
    <header id="top" className={`header${solid ? " solid" : ""}`}>
      <div className="bar">
        <Link className="logo" href="/" aria-label="Ignite @ wavefront home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={solid ? "/img/ignite.png" : "/img/ignite-white.png"} alt="Ignite @ wavefront" />
        </Link>
        <nav className="nav" aria-label="Main">
          {NAV.map(([href, label]) => (
            <Link key={href} href={href} className={path.startsWith(href) ? "on" : ""}>{label}</Link>
          ))}
        </nav>
        <Link className="login" href="/login">Member login</Link>
      </div>
    </header>
  );
}
