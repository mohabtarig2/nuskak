import { Fragment, type ReactNode } from "react";
import { cleanHref, WA } from "@/lib/landing";
import { IMAGE_LINE, mediaSize } from "@/lib/articles";

/**
 * نص المقال → عناصر React (لا HTML خام، فلا خطر من النص المكتوب).
 * ## عنوان · ### عنوان أصغر · - قائمة · 1. قائمة مرقمة · > تنبيه · **عريض** · [نص](رابط) · ![وصف](صورة "تعليق") · سطر فاضي = فقرة
 */
function inline(s: string): ReactNode[] {
  return s.split(/(\*\*[^*\n]+\*\*|\[[^\]\n]+\]\([^)\s]+\))/g).map((p, i) => {
    if (p.startsWith("**") && p.endsWith("**") && p.length > 4) return <b key={i}>{p.slice(2, -2)}</b>;
    const m = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(p);
    if (!m) return p;
    const href = cleanHref(m[2]);
    if (!href || href === WA) return m[1];
    return <a key={i} href={href} {...(/^https?:/i.test(href) ? { target: "_blank", rel: "noopener" } : {})}>{m[1]}</a>;
  });
}
const lines = (ls: string[]) => ls.map((l, i) => <Fragment key={i}>{i ? <br /> : null}{inline(l)}</Fragment>);

const RULES: [RegExp, "h2" | "h3" | "ul" | "ol" | "note"][] = [[/^###\s+/, "h3"], [/^##\s+/, "h2"], [/^[-•]\s+/, "ul"], [/^[0-9٠-٩]+[.)]\s+/, "ol"], [/^>\s?/, "note"]];

export function ArticleBody({ text }: { text: string }) {
  const out: { t: string; ls: string[] }[] = [];
  for (const raw of text.split("\n")) {
    const l = raw.trim();
    if (!l) { out.push({ t: "gap", ls: [] }); continue; }
    if (IMAGE_LINE.test(l)) { out.push({ t: "img", ls: [l] }); continue; }
    const r = RULES.find(([re]) => re.test(l));
    const t = r?.[1] ?? "p", v = r ? l.replace(r[0], "") : l;
    const last = out.at(-1);
    // البنود المتتابعة قائمة واحدة ولو بينها سطر فاضي
    const prev = t === "ul" || t === "ol" ? out.findLast((b) => b.t !== "gap") : last;
    if (prev && prev.t === t && t !== "h2" && t !== "h3") prev.ls.push(v);
    else out.push({ t, ls: [v] });
  }
  return (
    <div className="zs-prose">
      {out.filter((b) => b.t !== "gap").map((b, i) => {
        if (b.t === "img") {
          const [, alt, src, cap] = IMAGE_LINE.exec(b.ls[0])!, size = mediaSize(src);
          if (!size) return null;
          return <figure key={i}><img src={src} srcSet={`${src}?w=800 800w, ${src} 1600w`} sizes="(max-width: 800px) 92vw, 730px" {...size} alt={alt} loading="lazy" decoding="async" />{cap ? <figcaption>{cap}</figcaption> : null}</figure>;
        }
        if (b.t === "h2") return <h2 key={i}>{inline(b.ls[0])}</h2>;
        if (b.t === "h3") return <h3 key={i}>{inline(b.ls[0])}</h3>;
        if (b.t === "ul" || b.t === "ol") { const L = b.t; return <L key={i}>{b.ls.map((x, n) => <li key={n}>{inline(x)}</li>)}</L>; }
        if (b.t === "note") return <aside key={i}>{lines(b.ls)}</aside>;
        return <p key={i}>{lines(b.ls)}</p>;
      })}
    </div>
  );
}
