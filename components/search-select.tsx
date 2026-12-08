"use client";
import { useEffect, useId, useMemo, useRef, useState } from "react";

export type SelectOption = { value: string; label: string; hint?: string };

/** بحث عربي متسامح: يتجاهل التشكيل والهمزات والتاء المربوطة و«ال» */
export function normalizeAr(s: string) {
  return s
    .toLowerCase()
    .replace(/[ً-ٰٟـ]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/(^|\s)ال/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

/** قائمة اختيار تقبل البحث بالكتابة (combobox) — القيمة في حقل مخفي بنفس الاسم */
export function SearchSelect(p: {
  name: string; id?: string; options: SelectOption[]; defaultValue?: string | null; required?: boolean; disabled?: boolean;
  placeholder?: string; describedBy?: string; invalid?: boolean;
}) {
  const auto = useId();
  const id = p.id ?? auto;
  const listId = `${id}-list`;
  const [value, setValue] = useState(p.defaultValue && p.options.some((o) => o.value === p.defaultValue) ? p.defaultValue : "");
  const [query, setQuery] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const visible = useRef<HTMLInputElement>(null);
  const hidden = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);

  const labelOf = (v: string) => p.options.find((o) => o.value === v)?.label ?? "";
  const filtered = useMemo(() => {
    if (!query) return p.options;
    const q = normalizeAr(query);
    const starts: SelectOption[] = [], has: SelectOption[] = [];
    for (const o of p.options) {
      const l = normalizeAr(o.label), extra = normalizeAr(`${o.value} ${o.hint ?? ""}`);
      if (l.startsWith(q) || extra.split(" ").some((w) => w.startsWith(q))) starts.push(o);
      else if (l.includes(q) || extra.includes(q)) has.push(o);
    }
    return [...starts, ...has];
  }, [query, p.options]);

  // تعبئة من الخارج (قراءة الجواز): input.value = x ثم حدث nk:set
  useEffect(() => {
    const h = hidden.current;
    if (!h) return;
    const onSet = () => {
      const v = h.value;
      if (p.options.some((o) => o.value === v)) { setValue(v); setQuery(null); }
      else { h.value = value; }
    };
    h.addEventListener("nk:set", onSet);
    return () => h.removeEventListener("nk:set", onSet);
  }, [p.options, value]);

  useEffect(() => {
    visible.current?.setCustomValidity(p.required && !value ? "اختر من القائمة." : query && !value ? "اختر من القائمة." : "");
  }, [value, query, p.required]);

  useEffect(() => {
    if (!open) return;
    list.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  function choose(o: SelectOption) {
    setValue(o.value);
    setQuery(null);
    setOpen(false);
  }

  function commitOnLeave() {
    setOpen(false);
    if (query === null) return;
    const exact = filtered.find((o) => normalizeAr(o.label) === normalizeAr(query));
    if (exact) choose(exact);
    else if (filtered.length === 1) choose(filtered[0]);
    else if (!query.trim()) { setValue(""); setQuery(null); }
    else setQuery(null);
  }

  return (
    <div className={`nk-combo${open ? " is-open" : ""}`}>
      <input
        ref={visible}
        id={id}
        className="nk-input"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && filtered[active] ? `${id}-o-${active}` : undefined}
        aria-describedby={p.describedBy}
        aria-invalid={p.invalid || undefined}
        autoComplete="off"
        disabled={p.disabled}
        placeholder={p.placeholder ?? "اكتب للبحث أو اختر"}
        value={query ?? labelOf(value)}
        onFocus={(e) => { e.target.select(); setOpen(true); setActive(Math.max(0, filtered.findIndex((o) => o.value === value))); }}
        onClick={() => setOpen(true)}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); setActive(0); }}
        onBlur={commitOnLeave}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((a) => Math.min(filtered.length - 1, a + 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
          else if (e.key === "Enter" && open) { e.preventDefault(); if (filtered[active]) choose(filtered[active]); }
          else if (e.key === "Escape") { setQuery(null); setOpen(false); }
        }}
      />
      <svg className="nk-combo-chev" viewBox="0 0 24 24" width="18" height="18" aria-hidden fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 9 6 6 6-6" /></svg>
      <input ref={hidden} type="hidden" name={p.name} value={value} disabled={p.disabled} />
      {open && !p.disabled ? (
        <ul ref={list} id={listId} role="listbox" className="nk-combo-list">
          {filtered.length ? filtered.map((o, i) => (
            <li key={o.value} id={`${id}-o-${i}`} data-i={i} role="option" aria-selected={o.value === value}
              className={i === active ? "is-active" : undefined}
              onMouseDown={(e) => { e.preventDefault(); choose(o); }}
              onMouseEnter={() => setActive(i)}>
              <span>{o.label}</span>{o.hint ? <span className="caption ltr">{o.hint}</span> : null}
            </li>
          )) : <li className="nk-combo-empty" role="presentation">لا توجد نتائج لـ «{query}»</li>}
        </ul>
      ) : null}
    </div>
  );
}
