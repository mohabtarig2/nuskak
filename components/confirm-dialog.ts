"use client";

/**
 * نافذة تأكيد بتصميم المنصة بدل window.confirm (اللي يظهر كتنبيه المتصفح فوق الصفحة).
 * ترجع true لو ضغط «تأكيد»، و false لو «إلغاء» أو Esc أو ضغط خارج النافذة.
 */
export function askConfirm(message: string, opts: { title?: string; ok?: string; cancel?: string; danger?: boolean } = {}): Promise<boolean> {
  return new Promise((resolve) => {
    const dlg = document.createElement("dialog");
    dlg.className = "nk-confirm";
    dlg.setAttribute("dir", "rtl");
    dlg.setAttribute("aria-labelledby", "nk-confirm-t");
    const danger = opts.danger ?? /حذف|احذف|إلغاء|ألغِ|عطّل|تعطيل|رفض|ارفض|فصل|افصل|لا رجعة/.test(message);

    const box = document.createElement("div");
    box.className = "nk-confirm-box";
    const icon = document.createElement("div");
    icon.className = `nk-confirm-ic${danger ? " danger" : ""}`;
    icon.textContent = danger ? "!" : "؟";
    const h = document.createElement("h3");
    h.id = "nk-confirm-t";
    h.textContent = opts.title ?? "تأكيد";
    const p = document.createElement("p");
    p.textContent = message;
    const row = document.createElement("div");
    row.className = "nk-confirm-actions";
    const ok = document.createElement("button");
    ok.type = "button";
    ok.className = `nk-btn nk-btn-${danger ? "danger" : "primary"}`;
    ok.textContent = opts.ok ?? "تأكيد";
    const no = document.createElement("button");
    no.type = "button";
    no.className = "nk-btn nk-btn-secondary";
    no.textContent = opts.cancel ?? "إلغاء";
    row.append(ok, no);
    box.append(icon, h, p, row);
    dlg.appendChild(box);
    document.body.appendChild(dlg);

    let done = false;
    const finish = (v: boolean) => {
      if (done) return;
      done = true;
      dlg.classList.remove("in");
      setTimeout(() => { try { dlg.close(); } catch { /* مقفول */ } dlg.remove(); }, 160);
      resolve(v);
    };
    ok.onclick = () => finish(true);
    no.onclick = () => finish(false);
    dlg.addEventListener("cancel", (e) => { e.preventDefault(); finish(false); });
    dlg.addEventListener("click", (e) => { if (e.target === dlg) finish(false); });

    dlg.showModal();
    requestAnimationFrame(() => dlg.classList.add("in"));
    no.focus();
  });
}
