import Link from "next/link";
import type { Role } from "@/lib/staff";

export default function StaffNav({ role, current }: { role: Role; current: string }) {
  const office = role === "desk" || role === "heads";
  const links: [string, string, boolean][] = [
    ["/staff", "Today", true],
    ["/staff/logs", "Session logs", true],
    ["/desk", "Front desk sales", office],
    ["/staff/refunds", "Refunds", office],
    ["/staff/rota", role === "heads" ? "Rota and staff" : "Rota", office],
    ["/staff/reports", "Reports", office],
  ];
  return (
    <nav className="mnav" aria-label="Staff">
      {links.filter((l) => l[2]).map(([h, l]) => <Link key={h} href={h} className={current === h ? "on" : ""}>{l}</Link>)}
      <Link href="/account" style={{ marginLeft: "auto" }}>My account</Link>
      <form action="/auth/signout" method="post" style={{ marginLeft: 0 }}><button className="linkbtn">Log out</button></form>
    </nav>
  );
}
