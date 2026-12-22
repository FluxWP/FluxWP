// Açıklama düzenleyici: biçim düğmeleri, kontrol listesi, yapıştırılan ve sürüklenen görseller.
import { useLayoutEffect, useRef, useState } from 'react';
import { openSanitizedLink, sanitizeHtml } from '@fluxwp/ui';
import { Button } from '@fluxwp/ui/reui';
import { useHost } from '../../host';
import { tt } from '../i18n';
import { cls, fileSrc, Ic } from '../ui';
import { hasFiles, useDr, type Detail } from './state';

export function DescEditor({ task }: { task: Detail }) {
  const d = useDr();
  const { c, canEdit: edit, save, D } = d;
  const host = useHost();
  const ed = useRef<HTMLDivElement>(null);
  const original = useRef('');
  const [focus, setFocus] = useState(false);

  const clean = () => {
    const cl = ed.current!.cloneNode(true) as HTMLElement;
    cl.querySelectorAll('img').forEach((img) => {
      if (!img.getAttribute('data-file')) {
        img.remove();
        return;
      }
      img.removeAttribute('src');
      img.removeAttribute('class');
      img.removeAttribute('style');
    });
    return cl.innerHTML.trim();
  };
  // Dışarıdan gelen açıklama (yazılmıyorsa) içeriğe yerleşir; görseller belirteçle blob olarak çekilir.
  useLayoutEffect(() => {
    const el = ed.current!;
    if (document.activeElement === el) return;
    const html = sanitizeHtml(task.description || '');
    if (html === original.current && el.innerHTML) return;
    el.innerHTML = html;
    original.current = clean();
    el.querySelectorAll<HTMLImageElement>('img[data-file]').forEach((img) => {
      img.alt = img.alt || '';
      fileSrc(c.e, host.scope, Number(img.getAttribute('data-file'))).then((s) => (img.src = s), () => {});
    });
  });
  const commit = () => {
    const el = ed.current;
    if (!el) return;
    el.querySelectorAll('ul[data-checklist] > li').forEach((li) => !li.hasAttribute('data-checked') && li.setAttribute('data-checked', '0'));
    let html = sanitizeHtml(clean());
    if (html === '<br>' || html === '<p><br></p>') html = '';
    if (html === original.current) return;
    original.current = html;
    void save({ description: html });
  };
  const cmd = (name: string, v?: string) => {
    ed.current!.focus();
    document.execCommand(name, false, v);
  };
  const insertFiles = (files: File[]) => {
    const imgs = files.filter((f) => /^image\//.test(f.type));
    const others = files.filter((f) => !/^image\//.test(f.type));
    if (others.length) void d.uploadTaskFiles(task, others);
    for (const file of imgs) {
      const img = document.createElement('img');
      img.className = 'is-uploading';
      img.src = URL.createObjectURL(file);
      img.alt = file.name || '';
      const sel = window.getSelection();
      if (sel && sel.rangeCount && ed.current!.contains(sel.anchorNode)) {
        const rg = sel.getRangeAt(0);
        rg.deleteContents();
        rg.insertNode(img);
        rg.setStartAfter(img);
        rg.collapse(true);
        sel.removeAllRanges();
        sel.addRange(rg);
      } else ed.current!.appendChild(img);
      void d.uploadTaskFiles(task, [file], { noReload: true }).then((up) => {
        const f = up[0];
        if (!f) {
          img.remove();
          return;
        }
        img.setAttribute('data-file', String(f.id));
        img.classList.remove('is-uploading');
        if (D.task?.id === task.id) commit();
      });
    }
  };
  const tools: [string, string, string][] = [
    ['bold', 'bold', tt("Bold")],
    ['italic', 'italic', tt("Italic")],
    ['heading', 'formatBlock:h3', tt("Heading")],
    ['ul', 'insertUnorderedList', tt("Bulleted list")],
    ['ol', 'insertOrderedList', tt("Numbered list")],
    ['checklist', 'checklist', tt("Checklist")],
    ['quote', 'formatBlock:blockquote', tt("Quote")],
    ['code', 'formatBlock:pre', tt("Code")],
    ['link', 'link', tt("Link")],
  ];
  const tool = (b: string) => {
    if (b === 'link') {
      void c.ui.prompt(tt("Link address"), 'https://').then((url) => url && cmd('createLink', url));
      return;
    }
    if (b === 'checklist') {
      cmd('insertUnorderedList');
      const node = window.getSelection()?.anchorNode;
      const ul = node && (node.nodeType === 1 ? (node as Element) : node.parentElement)?.closest('ul');
      if (ul) {
        ul.setAttribute('data-checklist', '1');
        ul.querySelectorAll('li').forEach((li) => !li.hasAttribute('data-checked') && li.setAttribute('data-checked', '0'));
      }
      return;
    }
    if (b.startsWith('formatBlock:')) {
      const tag = b.split(':')[1]!;
      const cur = document.queryCommandValue('formatBlock');
      cmd('formatBlock', cur && cur.toLowerCase() === tag ? 'p' : tag);
      return;
    }
    cmd(b);
  };
  return (
    <div className={cls('flxg-desc', focus && 'is-focus')}>
      {edit && (
        <div className="flxg-desc-tb">
          {tools.map(([ic, b, label]) => (
            <Button key={ic} type="button" variant="ghost" size="icon-sm" aria-label={label} title={label} onMouseDown={(ev) => (ev.preventDefault(), tool(b))} onClick={(ev) => ev.detail === 0 && tool(b)}>
              <Ic n={ic} s={15} />
            </Button>
          ))}
        </div>
      )}
      <div
        ref={ed}
        className={cls('flxg-desc-ed', 'flxg-prose', D.pend.description && 'is-pending')}
        contentEditable={edit}
        suppressContentEditableWarning
        role={edit ? 'textbox' : undefined}
        aria-multiline={edit || undefined}
        aria-label={edit ? tt("Description") : undefined}
        data-k="description"
        data-ph={edit ? tt("Add a description… (list, checklist, link)") : ''}
        onFocus={() => ((D.editing = true), setFocus(true))}
        onBlur={() => {
          D.editing = false;
          setFocus(false);
          commit();
        }}
        onClick={(ev) => {
          if ((ev.target as HTMLElement).closest('a')) {
            if (!edit) openSanitizedLink(ev);
            return;
          }
          const li = (ev.target as HTMLElement).closest('ul[data-checklist] > li');
          if (!li || !edit) return;
          const r = li.getBoundingClientRect();
          if (ev.clientX - r.left > 26) return;
          li.setAttribute('data-checked', li.getAttribute('data-checked') === '1' ? '0' : '1');
          commit();
        }}
        onDragOver={(ev) => {
          if (edit && hasFiles(ev)) {
            ev.preventDefault();
            ev.stopPropagation();
          }
        }}
        onDrop={(ev) => {
          if (!edit || !hasFiles(ev)) return;
          ev.preventDefault();
          ev.stopPropagation();
          const doc = document as Document & { caretRangeFromPoint?: (x: number, y: number) => Range | null };
          const r = doc.caretRangeFromPoint?.(ev.clientX, ev.clientY);
          if (r && ed.current!.contains(r.startContainer)) {
            const sl = window.getSelection()!;
            sl.removeAllRanges();
            sl.addRange(r);
          }
          insertFiles(Array.from(ev.dataTransfer.files || []));
        }}
        onPaste={(ev) => {
          const pf = Array.from(ev.clipboardData?.files ?? []);
          if (pf.length && edit) {
            ev.preventDefault();
            insertFiles(pf.map((f, i) => (f.name && f.name !== 'image.png' ? f : new File([f], 'gorsel-' + Date.now() + '-' + i + '.' + (f.type.split('/')[1] || 'png'), { type: f.type }))));
            return;
          }
          // Biçimli yapıştırmada yalnız metin.
          if (ev.clipboardData?.getData('text/html')) {
            ev.preventDefault();
            document.execCommand('insertText', false, ev.clipboardData.getData('text/plain'));
          }
        }}
      />
    </div>
  );
}
