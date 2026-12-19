"use client";
/* eslint-disable @next/next/no-img-element */
import { useRef } from "react";
import { GALLERY } from "@/lib/content";

export default function Gallery() {
  const ref = useRef<HTMLDivElement>(null);
  const move = (d: number) => ref.current?.scrollBy({ left: d * ref.current.clientWidth * 0.8, behavior: "smooth" });
  return (
    <>
      <div className="row between">
        <h2>On <em>the water.</em></h2>
        <span className="row">
          <button className="arrow" onClick={() => move(-1)} aria-label="Previous photos">‹</button>
          <button className="arrow" onClick={() => move(1)} aria-label="Next photos">›</button>
        </span>
      </div>
      <div className="car" ref={ref} tabIndex={0}>
        {GALLERY.map((g) => (
          <figure key={g.title}>
            <img src={`/img/${g.photo}.jpg`} alt={g.title} loading="lazy" />
            <figcaption><b>{g.title}</b>{g.caption}</figcaption>
          </figure>
        ))}
      </div>
    </>
  );
}
