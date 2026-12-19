/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { PRODUCTS, Programme, priceLabel, productMeta } from "@/lib/content";

export default function ProgrammeCard({ p }: { p: Programme }) {
  const prod = PRODUCTS[p.product];
  return (
    <Link className="pcard" href={`/programmes/${p.slug}`}>
      <img src={`/img/${p.photo}.jpg`} alt={p.title} loading="lazy" />
      <div className="pb">
        <h3>{p.title}{p.comingSoon && <> <span className="tag dark">Launching July 2027</span></>}</h3>
        <p>{p.line}</p>
        <div className="pm"><b>{priceLabel(prod)}</b><span>{productMeta(prod)}</span><span>{p.ages}</span></div>
      </div>
    </Link>
  );
}
