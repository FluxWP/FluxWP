// Small text editor for emails (Send, Mailbox): the same in wp-admin and the FluxWP app, no WordPress script needed.
// Pasted text loses its formatting, as mail written in an office program breaks the template.
import { forwardRef, useEffect, useId, useImperativeHandle, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Bold, Code, ImagePlus, Italic, Link2, List, ListOrdered, Quote, Redo2, RemoveFormatting, Undo2 } from 'lucide-react';
import { Button, Input, Textarea } from '@fluxwp/ui/reui';
import type { Translate } from './i18n';
import './RichText.css';

export interface RichTextHandle {
  /** Writes text at the last cursor position. */
  insert: (text: string) => void;
  focus: () => void;
}

interface Props {
  t: Translate;
  value: string;
  onChange: (html: string) => void;
  label: string;
  /** Uploads an image and returns its address. Without it there is no image button. */
  onImage?: (file: File) => Promise<string | null>;
  onFocus?: () => void;
  minHeight?: number;
  disabled?: boolean;
}

const DROP = 'script,style,iframe,frame,frameset,object,embed,applet,link,meta,base,noscript,template,svg,math,form,input,button,select,textarea,title';
const LINK = /^(https?:|mailto:|tel:)/i;
/** Links may also be a path of the site or a template variable ({link}). */
const HREF = /^(https?:|mailto:|tel:|\/|#|\{)/i;
const IMAGE = /^(https?:|\/|cid:|data:image\/(png|jpeg|gif|webp);base64,)/i;

/** Keeps the look of an email body and drops everything that could run or leave the editor. */
export function cleanHtml(html: string): string {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.body.querySelectorAll(DROP).forEach((n) => n.remove());
  doc.body.querySelectorAll('*').forEach((n) => {
    for (const a of Array.from(n.attributes)) {
      const v = a.value.trim();
      const bad =
        a.name.startsWith('on') ||
        ['id', 'name', 'srcset', 'action', 'formaction', 'background', 'contenteditable', 'autofocus', 'tabindex'].includes(a.name) ||
        a.name.includes(':') ||
        (a.name === 'href' && !HREF.test(v)) ||
        (a.name === 'src' && !IMAGE.test(v)) ||
        (a.name === 'style' && /position\s*:|url\s*\(|expression|@import/i.test(v));
      if (bad) n.removeAttribute(a.name);
    }
  });
  return doc.body.innerHTML;
}

const isEmpty = (el: HTMLElement): boolean => !el.querySelector('img,hr,table') && !(el.textContent ?? '').trim();

export const RichText = forwardRef<RichTextHandle, Props>(function RichText({ t, value, onChange, label, onImage, onFocus, minHeight = 200, disabled = false }, ref) {
  const box = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const range = useRef<Range | null>(null);
  const last = useRef<string | null>(null);
  const [source, setSource] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const id = useId();

  // React does not own what is inside the editable box: write it only when the value comes from outside.
  useEffect(() => {
    if (source || !box.current || value === last.current) return;
    box.current.innerHTML = cleanHtml(value) || '<p><br></p>';
    last.current = value;
    range.current = null;
  }, [value, source]);
  useEffect(() => {
    const keep = () => {
      const s = document.getSelection();
      if (s?.rangeCount && box.current?.contains(s.anchorNode)) range.current = s.getRangeAt(0).cloneRange();
    };
    document.addEventListener('selectionchange', keep);
    return () => document.removeEventListener('selectionchange', keep);
  }, []);

  const emit = () => {
    const el = box.current;
    if (!el) return;
    const html = isEmpty(el) ? '' : el.innerHTML;
    if (html === last.current) return;
    last.current = html;
    onChange(html);
  };
  const focus = () => {
    const el = box.current;
    if (!el) return;
    const r = range.current;
    el.focus({ preventScroll: true });
    const s = document.getSelection();
    if (!s) return;
    s.removeAllRanges();
    if (r && el.contains(r.commonAncestorContainer)) s.addRange(r);
    else {
      const end = document.createRange();
      end.selectNodeContents(el.lastElementChild ?? el);
      end.collapse(false);
      s.addRange(end);
    }
  };
  const run = (command: string, arg?: string) => {
    focus();
    document.execCommand(command, false, arg);
    emit();
  };

  useImperativeHandle(ref, () => ({
    focus: () => (area.current ? area.current.focus() : focus()),
    insert: (text) => {
      const ta = area.current;
      if (!ta) return run('insertText', text);
      const from = ta.selectionStart;
      onChange(ta.value.slice(0, from) + text + ta.value.slice(ta.selectionEnd));
      window.requestAnimationFrame(() => {
        ta.focus();
        ta.setSelectionRange(from + text.length, from + text.length);
      });
    },
  }));

  const applyLink = () => {
    const url = (link ?? '').trim();
    setLink(null);
    if (!url) return run('unlink');
    const href = LINK.test(url) ? url : 'https://' + url.replace(/^\/+/, '');
    if (range.current && !range.current.collapsed) return run('createLink', href);
    // Commands instead of insertHTML: Chrome adds the look of the editor to inserted HTML as inline styles.
    focus();
    document.execCommand('insertText', false, url);
    const s = document.getSelection();
    for (let i = 0; i < Array.from(url).length; i++) s?.modify('extend', 'backward', 'character');
    document.execCommand('createLink', false, href);
    s?.collapseToEnd();
    emit();
  };
  const addImage = async (file: File | undefined) => {
    if (!file || !onImage) return;
    setBusy(true);
    const url = await onImage(file);
    setBusy(false);
    if (!url || !IMAGE.test(url)) return;
    focus();
    document.execCommand('insertImage', false, url);
    box.current?.querySelectorAll('img:not([alt])').forEach((img) => {
      img.setAttribute('alt', '');
      img.setAttribute('style', 'max-width:100%');
    });
    emit();
  };
  const openLink = () => {
    const node = range.current?.startContainer;
    const el = node instanceof Element ? node : node?.parentElement;
    setLink(el?.closest('a')?.getAttribute('href') ?? '');
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      e.stopPropagation();
      openLink();
    }
  };

  const tool = (name: string, icon: ReactNode, onClick: () => void, off = source) => (
    <Button key={name} type="button" variant="ghost" size="icon-sm" title={name} aria-label={name} disabled={off || disabled} onMouseDown={(e) => e.preventDefault()} onClick={onClick}>
      {icon}
    </Button>
  );

  return (
    <div className={'flxi-rt' + (disabled ? ' is-off' : '')}>
      <div className="flxi-rt__bar" role="toolbar" aria-label={label} aria-controls={id}>
        {tool(t('Bold'), <Bold />, () => run('bold'))}
        {tool(t('Italic'), <Italic />, () => run('italic'))}
        {tool(t('Link'), <Link2 />, openLink)}
        {tool(t('List'), <List />, () => run('insertUnorderedList'))}
        {tool(t('Numbered list'), <ListOrdered />, () => run('insertOrderedList'))}
        {tool(t('Quote'), <Quote />, () => run('formatBlock', 'blockquote'))}
        {onImage ? tool(t('Add image'), <ImagePlus />, () => picker.current?.click(), source || busy) : null}
        {tool(t('Clear formatting'), <RemoveFormatting />, () => {
          run('removeFormat');
          run('formatBlock', 'p');
        })}
        {tool(t('Undo'), <Undo2 />, () => run('undo'))}
        {tool(t('Redo'), <Redo2 />, () => run('redo'))}
        <Button type="button" variant="ghost" size="icon-sm" className={'flxi-rt__html' + (source ? ' is-active' : '')} title={t('HTML source')} aria-label={t('HTML source')} aria-pressed={source} disabled={disabled} onClick={() => {
          last.current = null;
          setSource(!source);
          setLink(null);
        }}>
          <Code />
        </Button>
      </div>
      {link !== null ? (
        <div className="flxi-rt__link">
          <Input
            type="text"
            inputMode="url"
            autoFocus
            value={link}
            placeholder="https://"
            aria-label={t('Link address')}
            onChange={(e) => setLink(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                applyLink();
              }
              if (e.key === 'Escape') {
                e.stopPropagation();
                setLink(null);
                focus();
              }
            }}
          />
          <Button type="button" size="sm" onClick={applyLink}>
            {link.trim() ? t('Add') : t('Remove')}
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => setLink(null)}>
            {t('Cancel')}
          </Button>
        </div>
      ) : null}
      {source ? (
        <Textarea ref={area} id={id} className="flxi-rt__source" style={{ minHeight }} value={value} aria-label={label} spellCheck={false} disabled={disabled} onFocus={onFocus} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <div
          ref={box}
          id={id}
          className="flxi-rt__body"
          style={{ minHeight }}
          contentEditable={!disabled}
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label={label}
          onInput={emit}
          onBlur={emit}
          onFocus={onFocus}
          onKeyDown={onKeyDown}
          onDrop={(e) => e.preventDefault()}
          onPaste={(e) => {
            e.preventDefault();
            const text = e.clipboardData.getData('text/plain');
            if (text) document.execCommand('insertText', false, text);
          }}
        />
      )}
      {onImage ? (
        <input
          ref={picker}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            void addImage(file);
          }}
        />
      ) : null}
    </div>
  );
});
