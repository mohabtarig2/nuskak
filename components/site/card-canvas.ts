/** صورة كرت مربّع (1080×1350) بنفس شكل كروت الموقع: الكعبة، وسطر صغير، ونص كبير، واسم، وسطر أسفل */
export const KAABA_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M10 18l22-8 22 8v32l-22 8-22-8z" fill="#0B0F0D"/><path d="M32 10v48" stroke="#2A302C" stroke-width="1.2"/><path d="M10 25l22 8 22-8v5l-22 8-22-8z" fill="#D9A852"/><path d="M27 44h5v12l-5-1.8z" fill="#D9A852" opacity=".9"/></svg>`;

function lines(ctx: CanvasRenderingContext2D, text: string, max: number) {
  const out: string[] = [];
  let cur = "";
  for (const w of text.split(" ")) {
    const t = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(t).width > max && cur) { out.push(cur); cur = w; } else cur = t;
  }
  if (cur) out.push(cur);
  return out;
}

export async function drawCard(o: { pre: string; big: string; name: string; foot: string; font: string }): Promise<Blob> {
  await document.fonts.ready;
  const W = 1080, H = 1350, c = document.createElement("canvas");
  c.width = W; c.height = H;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(W / 2, H * 0.38, 60, W / 2, H * 0.45, H * 0.8);
  g.addColorStop(0, "#2A4636"); g.addColorStop(1, "#14231C");
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.strokeStyle = "#D9A852"; x.lineWidth = 4;
  x.beginPath(); x.roundRect(48, 48, W - 96, H - 96, 36); x.stroke();
  x.globalAlpha = 0.35; x.lineWidth = 2;
  x.beginPath(); x.roundRect(70, 70, W - 140, H - 140, 26); x.stroke();
  x.globalAlpha = 1;
  const k = new Image();
  await new Promise<void>((ok) => { k.onload = () => ok(); k.onerror = () => ok(); k.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(KAABA_SVG); });
  x.drawImage(k, W / 2 - 110, 190, 220, 220);
  x.direction = "rtl"; x.textAlign = "center"; x.textBaseline = "middle";
  x.fillStyle = "#D9C9A8"; x.font = `600 40px ${o.font}`;
  x.fillText(o.pre, W / 2, 520);
  x.fillStyle = "#D9A852"; x.font = `800 78px ${o.font}`;
  const ls = lines(x, o.big, W - 260);
  const top = 680 - ((ls.length - 1) * 120) / 2;
  ls.forEach((l, i) => x.fillText(l, W / 2, top + i * 120));
  x.fillStyle = "#F3EBDD"; x.font = `700 56px ${o.font}`;
  x.fillText(o.name, W / 2, top + ls.length * 120 + 70);
  x.fillStyle = "#D9C9A8"; x.globalAlpha = 0.75; x.font = `600 34px ${o.font}`;
  x.fillText(o.foot, W / 2, H - 150);
  x.globalAlpha = 1;
  return new Promise((ok) => c.toBlob((b) => ok(b!), "image/png"));
}

/** مشاركة الصورة (الجوال) أو تنزيلها. يرجع true لو نزلت بدل المشاركة */
export async function shareImage(blob: Blob, fileName: string, text: string): Promise<boolean | null> {
  const file = new File([blob], fileName, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], text }); return false; } catch (e) { if ((e as Error).name === "AbortError") return null; }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = fileName; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return true;
}
