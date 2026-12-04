/**
 * Team code page for printing / PDF (spec booth-issues-events-colours A4b): team, big QR (SVG from the `qrcode`
 * package, pure JS so it works on web and phones), the code in big letters and how to join.
 */
import QR from 'qrcode';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export async function teamCodeHtml(p: { code: string; link: string; team: string; howTo: string; codeLabel: string }) {
  const svg = await QR.toString(p.link, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(p.codeLabel)} ${esc(p.code)}</title>
<style>
  @page { size: A4; margin: 18mm; }
  body { font-family: -apple-system, Roboto, "Noto Sans", Arial, sans-serif; text-align: center; color: #111; }
  h1 { font-size: 26px; margin: 0 0 24px; }
  .qr { width: 120mm; height: 120mm; margin: 0 auto; }
  .qr svg { width: 100%; height: 100%; }
  .label { font-size: 16px; color: #555; margin-top: 20px; }
  .code { font-size: 54px; font-weight: 800; letter-spacing: 8px; margin: 6px 0 18px; }
  .how { font-size: 18px; max-width: 150mm; margin: 0 auto; }
</style></head><body>
<h1>${esc(p.team)}</h1>
<div class="qr">${svg}</div>
<div class="label">${esc(p.codeLabel)}</div>
<div class="code">${esc(p.code)}</div>
<div class="how">${esc(p.howTo)}</div>
</body></html>`;
}
