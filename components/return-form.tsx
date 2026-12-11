"use client";
import { useMemo, useState } from "react";
import { Submit } from "./client";

type Group = { title: string; fields: [string, string][] };

/** كل سبب يحدد الحقول المرتبطة به تلقائياً — والمشرف يقدر يعدّلها بعدها */
const REASON_FIELDS: Record<string, string[]> = {
  "صورة الجواز غير واضحة": ["passportFileId"],
  "الصورة الشخصية غير مطابقة": ["photoFileId"],
  "صلاحية الجواز أقل من المطلوب": ["passportFileId", "passportNo", "passportIssuedAt", "passportExpiry"],
  "بيانات لا تطابق الجواز": ["fullName", "passportNo", "birthDate"],
  "مستند ناقص": ["guarantorIdFileId", "eidFrontFileId", "eidBackFileId"],
};

/** فورم الإرجاع للعميل: أسباب كأزرار، الحقول مجمّعة، ومعاينة للي يوصل العميل */
export function ReturnForm({ action, id, reasons, groups }: {
  action: (fd: FormData) => Promise<void>;
  id: string;
  reasons: string[];
  groups: Group[];
}) {
  const [picked, setPicked] = useState<string[]>([]);
  const [fields, setFields] = useState<string[]>([]);
  const [details, setDetails] = useState("");
  const label = useMemo(() => Object.fromEntries(groups.flatMap((g) => g.fields)), [groups]);

  const toggleReason = (r: string) => {
    const on = !picked.includes(r);
    setPicked(on ? [...picked, r] : picked.filter((x) => x !== r));
    const linked = (REASON_FIELDS[r] ?? []).filter((k) => k in label);
    if (on) setFields((f) => [...f, ...linked.filter((k) => !f.includes(k))]);
    else {
      // نشيل الحقول اللي جات من السبب دا بس، لو ما في سبب تاني مختار يحتاجها
      const still = new Set(picked.filter((x) => x !== r).flatMap((x) => REASON_FIELDS[x] ?? []));
      setFields((f) => f.filter((k) => !linked.includes(k) || still.has(k)));
    }
  };
  const toggleField = (k: string) => setFields((f) => (f.includes(k) ? f.filter((x) => x !== k) : [...f, k]));

  const ordered = groups.flatMap((g) => g.fields.map(([k]) => k)).filter((k) => fields.includes(k));
  const why = [...picked, details.trim().replace(/[.،؛\s]+$/, "")].filter(Boolean).join("، ");
  const preview = `طلبك يحتاج تعديلاً${why ? ` (${why})` : ""}. ${ordered.length ? `عدّل: ${ordered.map((k) => label[k]).join("، ")}.` : ""} باقي بياناتك محفوظة ولا تحتاج إعادة إدخال.`;

  return (
    <form action={action} className="nk-ret">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="op" value="return" />

      <div className="nk-ret-sec">
        <div className="nk-ret-k">السبب</div>
        <p className="caption">اختيار السبب يحدد الحقول المرتبطة به. تقدر تعدّلها بعدها.</p>
        <div className="nk-pills">
          {reasons.map((r) => (
            <label key={r} className={`nk-pill${picked.includes(r) ? " is-on" : ""}`}>
              <input type="checkbox" name="preset" value={r} checked={picked.includes(r)} onChange={() => toggleReason(r)} />
              {r}
            </label>
          ))}
        </div>
      </div>

      <div className="nk-ret-sec">
        <div className="nk-ret-k">الحقول التي يعدّلها العميل <span className="caption">({fields.length} محدد، والباقي يبقى مقفلاً)</span></div>
        <div className="nk-ret-groups">
          {groups.map((g) => (
            <fieldset key={g.title} className="nk-ret-group">
              <legend>{g.title}</legend>
              {g.fields.map(([k, l]) => (
                <label key={k} className="nk-check"><input type="checkbox" name="fields" value={k} checked={fields.includes(k)} onChange={() => toggleField(k)} /> {l}</label>
              ))}
            </fieldset>
          ))}
        </div>
      </div>

      <div className="nk-ret-sec">
        <label className="nk-ret-k" htmlFor="ret-details">تفاصيل للعميل <span className="caption">(اختياري)</span></label>
        <textarea id="ret-details" name="reason" className="nk-input" rows={3} value={details} onChange={(e) => setDetails(e.target.value)}
          placeholder="مثلاً: الصورة مقصوصة من الأسفل. صوّر الصفحة كاملة في إضاءة جيدة." />
      </div>

      <div className="nk-ret-preview" aria-live="polite">
        <div className="caption">هذا ما يصل العميل</div>
        <p>{preview}</p>
      </div>

      <div className="nk-ret-foot">
        <Submit disabled={!fields.length}>أرجع للعميل</Submit>
        <span className="caption">{fields.length ? "يتحوّل الطلب إلى «مُرجعة للتعديل» ولا يُخصم أي مبلغ." : "حدد حقلاً واحداً على الأقل."}</span>
      </div>
    </form>
  );
}
