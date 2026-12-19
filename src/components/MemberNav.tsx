import Link from "next/link";
export default function MemberNav({ role, current }: { role: string; current: string }) {
  const links: [string, string][] = [["/account", "My account"], ["/book", "Book"], ["/buy", "Buy"]];
  if (role !== "parent") links.push(["/staff", "Staff dashboard"]);
  return (
    <nav className="mnav" aria-label="Member">
      {links.map(([h, l]) => <Link key={h} href={h} className={current === h ? "on" : ""}>{l}</Link>)}
      <form action="/auth/signout" method="post"><button className="linkbtn">Log out</button></form>
    </nav>
  );
}
