"use client";
import Link from "next/link";
import { useState } from "react";
import { CATEGORIES, categoryLabel, type ArticleCard } from "@/lib/articles";
import { Cover } from "./cover";

export function ArticleCards({ items, big }: { items: (ArticleCard & { mins: string })[]; big?: boolean }) {
  return (
    <div className={big ? "zs-cards has-lead" : "zs-cards"}>
      {items.map((a) => (
        <article key={a.slug} className="zs-card">
          <Cover category={a.category} src={a.cover} alt={a.coverAlt} />
          <div><p className="zs-meta">{categoryLabel(a.category)} · {a.mins}</p><h3><Link href={`/blog/${encodeURIComponent(a.slug)}`}>{a.title}</Link></h3><p>{a.excerpt}</p></div>
        </article>
      ))}
    </div>
  );
}

export function BlogList({ items }: { items: (ArticleCard & { mins: string })[] }) {
  const [cat, setCat] = useState("");
  const used = CATEGORIES.filter((c) => items.some((a) => a.category === c.key));
  const shown = cat ? items.filter((a) => a.category === cat) : items;
  return (
    <>
      {used.length > 1 ? (
        <div className="zs-chips" role="group" aria-label="أقسام المقالات">
          <button type="button" aria-pressed={!cat} onClick={() => setCat("")}>الكل</button>
          {used.map((c) => <button key={c.key} type="button" aria-pressed={cat === c.key} onClick={() => setCat(c.key)}>{c.label}</button>)}
        </div>
      ) : null}
      <ArticleCards items={shown} big={!cat && shown.length > 3} />
    </>
  );
}
