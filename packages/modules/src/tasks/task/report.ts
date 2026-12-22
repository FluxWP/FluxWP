// Toplantı raporu (yazdır / PDF). Ayrı bir çerçevede basılan belgedir; renkleri ekranın temasına bağlı değildir.
import type { FlxgTask, FlxgUser } from '@fluxwp/core';
import { tt } from '../i18n';
import { fmtDue, type Ctx } from '../ui';
import { plain, type Child, type Detail } from './state';

const REPORT_CSS =
  'body{font:14px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;margin:32px}.rp{max-width:800px;margin:auto;color:#1f2937;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
  '.rp-head{display:flex;align-items:center;gap:12px;padding-bottom:14px;border-bottom:3px solid var(--ac);margin-bottom:22px}.rp-org{font-weight:700;font-size:15px;line-height:1.2}.rp-org small{display:block;font-weight:500;color:#6b7280;font-size:12px}' +
  '.rp-kind{margin-left:auto;text-align:right;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--ac);font-weight:700}.rp-kind small{display:block;letter-spacing:0;text-transform:none;color:#6b7280;font-weight:500;font-size:12px}' +
  '.rp h1{font-size:28px;line-height:1.25;margin:0 0 10px}.pill{display:inline-block;padding:2px 10px;border-radius:999px;font-size:11.5px;font-weight:600;color:var(--c);background:color-mix(in srgb,var(--c) 14%,#fff)}' +
  '.rp-info{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:18px 0}.rp-info>div{border:1px solid #e5e7eb;border-radius:10px;padding:10px 14px;background:#fafafa}.rp-info .k{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#6b7280;font-weight:600;margin-bottom:3px}.rp-info .wide{grid-column:1/-1}' +
  '.rp-stats{display:flex;gap:10px}.rp-stats div{flex:1;border-radius:10px;padding:10px 14px;background:color-mix(in srgb,var(--ac) 8%,#fff)}.rp-stats b{display:block;font-size:22px;color:var(--ac)}.rp-stats span{font-size:12px;color:#4b5563}' +
  '.rp h2{display:flex;gap:10px;font-size:17px;margin:28px 0 10px;padding-bottom:6px;border-bottom:1px solid #e5e7eb}.rp h2 .n{font-size:12px;color:#6b7280}' +
  '.ag{display:flex;gap:12px;padding:10px 0;border-bottom:1px dashed #e5e7eb}.ag-no{flex:none;width:26px;height:26px;border-radius:50%;background:var(--ac);color:#fff;font-weight:700;font-size:12.5px;display:flex;align-items:center;justify-content:center}.ag.is-done .ag-no{background:#16a34a}.ag-t{font-weight:600}.ag-note{margin-top:3px;color:#374151}.ok{color:#16a34a;font-size:12px;font-weight:600;margin-left:6px}' +
  'table.t{border-collapse:collapse;width:100%;border:1px solid #e5e7eb}table.t th{background:#f3f4f6;font-size:11px;text-transform:uppercase;color:#4b5563;padding:7px 10px;text-align:left}table.t td{border-bottom:1px solid #f0f0f0;padding:8px 10px}td.c{white-space:nowrap;font-size:12.5px}.muted{color:#6b7280}.desc{font-size:12.5px;color:#4b5563}' +
  '.rp-foot{margin-top:36px;padding-top:10px;border-top:1px solid #e5e7eb;display:flex;justify-content:space-between;font-size:11px;color:#9ca3af}';
export function meetingReport(c: Ctx, task: Detail) {
  const { e } = c;
  const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);
  const l = e.list(task.list);
  const sp = l ? e.space(l.space_id) : null;
  const ac = sp?.color || '#2e7d32';
  const user = (id: number): FlxgUser => e.S.users[id] ?? ({ id, name: '?', color: '#64748b', initials: '?', avatar: '' } as FlxgUser);
  const pill = (t: FlxgTask) => {
    const s = e.status(t);
    return '<span class="pill" style="--c:' + esc(s.color) + '">' + esc(s.label) + '</span>';
  };
  const due = (dd: string) => (dd ? esc(fmtDue(dd, { full: true })) : '<span class="muted">—</span>');
  const kids = task.children ?? [];
  const agenda = kids.filter((x) => x.kind === 'agenda' && x.id).sort((a, b) => (a.pos || 0) - (b.pos || 0) || a.id - b.id);
  const dec = kids.filter((x) => x.kind === 'decision' && x.id);
  const subs = kids.filter((x) => (x.kind || 'task') === 'task' && x.id);
  let out =
    '<div class="rp-head"><div class="rp-org">' + esc(sp?.name ?? '') + '<small>' + esc(l?.name ?? '') + '</small></div><div class="rp-kind">' + esc(tt("Meeting report")) + '<small>' + due(task.due) + '</small></div></div>';
  out += '<h1>' + esc(task.title) + '</h1>' + pill(task);
  const info: [string, string, number?][] = [[tt("Date"), due(task.due)], [tt("Project"), esc((sp ? sp.name + ' / ' : '') + (l?.name ?? ''))]];
  if (task.assignees.length) info.push([tt("Participants"), esc(task.assignees.map((id) => user(id).name).join(', ')), 1]);
  if (task.tags.length) info.push([tt("Tags"), esc(task.tags.map((id) => e.tag(id)?.name ?? '').join(', ')), 1]);
  out += '<div class="rp-info">' + info.map((r) => '<div' + (r[2] ? ' class="wide"' : '') + '><div class="k">' + esc(r[0]) + '</div>' + r[1] + '</div>').join('') + '</div>';
  const stats: [string, string][] = [];
  if (agenda.length) stats.push([agenda.filter((x) => e.isDone(x)).length + '/' + agenda.length, tt("agenda items discussed")]);
  if (dec.length) stats.push([String(dec.length), tt("decisions made")]);
  if (subs.length) stats.push([subs.filter((x) => e.isDone(x)).length + '/' + subs.length, tt("subtasks completed")]);
  if (stats.length) out += '<div class="rp-stats">' + stats.map((x) => '<div><b>' + esc(x[0]) + '</b><span>' + esc(x[1]) + '</span></div>').join('') + '</div>';
  if (plain(task.description)) out += '<h2>' + esc(tt("Description")) + '</h2><p>' + esc(plain(task.description)).replace(/\n/g, '<br>') + '</p>';
  if (agenda.length) {
    out += '<h2>' + esc(tt("Agenda")) + ' <span class="n">' + agenda.length + '</span></h2>';
    agenda.forEach((x, i) => {
      const ok = e.isDone(x);
      const note = plain(x.description);
      out += '<div class="ag' + (ok ? ' is-done' : '') + '"><span class="ag-no">' + (i + 1) + '</span><div><span class="ag-t">' + esc(x.title) + '</span>' + (ok ? '<span class="ok">✓ ' + esc(tt("Discussed")) + '</span>' : '') + (note ? '<div class="ag-note">' + esc(note).replace(/\n/g, '<br>') + '</div>' : '') + '</div></div>';
    });
  }
  const table = (title: string, head: string, rows: Child[]) => {
    out += '<h2>' + esc(title) + ' <span class="n">' + rows.length + '</span></h2><table class="t"><thead><tr><th>' + esc(head) + '</th><th>' + esc(tt("Owner")) + '</th><th>' + esc(tt("Due date")) + '</th><th>' + esc(tt("Status")) + '</th></tr></thead><tbody>';
    for (const x of rows) out += '<tr><td><b>' + esc(x.title) + '</b>' + (plain(x.description) ? '<div class="desc">' + esc(plain(x.description)) + '</div>' : '') + '</td><td class="c">' + esc(x.assignees.map((id) => user(id).name).join(', ')) + '</td><td class="c">' + due(x.due) + '</td><td class="c">' + pill(x) + '</td></tr>';
    out += '</tbody></table>';
  };
  if (dec.length) table(tt("Decisions"), tt("Decision"), dec);
  if (subs.length) table(tt("Subtasks"), tt("Task"), subs);
  out += '<div class="rp-foot"><span>' + esc(sp?.name ?? '') + '</span><span>' + esc(tt("Report: {d} · {n}", { d: new Date().toLocaleString(), n: e.S.me?.name ?? '' })) + '</span></div>';
  // Gizli çerçevede yazdır (tarayıcı ve masaüstü uygulamasında "PDF olarak kaydet").
  const fr = document.createElement('iframe');
  fr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(fr);
  const doc = fr.contentDocument!;
  doc.open();
  doc.write('<!doctype html><html><head><meta charset="utf-8"><title>' + esc(task.title) + '</title><style>' + REPORT_CSS + '</style></head><body><div class="rp" style="--ac:' + esc(ac) + '">' + out + '</div></body></html>');
  doc.close();
  setTimeout(() => {
    try {
      fr.contentWindow!.focus();
      fr.contentWindow!.print();
    } catch (er) {
      c.ui.fail(er);
    }
    setTimeout(() => fr.remove(), 60000);
  }, 200);
}
