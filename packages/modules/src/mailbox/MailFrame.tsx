// The body of an email. It was written by someone else: the frame runs no script, and until the reader asks for it
// nothing is loaded from other servers (a remote image tells the sender that the email was opened).
import { useEffect, useRef } from 'react';

const FONT = 'body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;font-size:14px;line-height:1.5;color:#1d2327}';
const REMOTE = /<[a-z][^<>]*\s(?:src|srcset|background|poster)\s*=\s*["']?\s*(?:https?:)?\/\/|url\(\s*["']?\s*(?:https?:)?\/\//i;

/** Does the body load anything from another server? Inline images of the email come from this site. */
export const hasRemote = (html: string): boolean => REMOTE.test(html.replaceAll(window.location.origin, ''));

function documentOf(html: string, policy: 'none' | 'local' | 'images'): string {
  const site = window.location.origin;
  const images = policy === 'images';
  const csp =
    policy === 'none'
      ? ''
      : `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: ${images ? 'https: http:' : site}; style-src 'unsafe-inline' ${images ? 'https: http:' : site}; font-src data:${images ? ' https:' : ''}">`;
  const head = `${csp}<meta name="referrer" content="no-referrer"><base target="_blank"><style>${FONT}</style>`;
  // First in the document, before anything the sender wrote: a head tag inside a comment must not swallow the policy.
  const doctype = /^\s*<!doctype[^>]*>/i.exec(html)?.[0] ?? '';
  return doctype + head + html.slice(doctype.length);
}

export function MailFrame({ title, html, imported, images }: { title: string; html: string; imported: boolean; images: boolean }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const watch = useRef<ResizeObserver | null>(null);
  useEffect(() => () => watch.current?.disconnect(), []);
  const fit = () => {
    const f = frame.current;
    const doc = f?.contentDocument;
    if (!f || !doc?.body) return;
    const size = () => {
      f.style.height = Math.max(160, doc.documentElement.scrollHeight + 4) + 'px';
    };
    f.style.height = '160px';
    size();
    watch.current?.disconnect();
    watch.current = new ResizeObserver(size);
    watch.current.observe(doc.body);
  };
  return (
    <iframe
      ref={frame}
      className="flxm-body"
      title={title}
      sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
      srcDoc={documentOf(html, imported ? (images ? 'images' : 'local') : 'none')}
      onLoad={fit}
    />
  );
}
