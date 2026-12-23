import { useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { FilePreview, Loading } from '@fluxwp/ui';
import { useHost } from '../host';
import { Button, Dialog, DialogClose, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@fluxwp/ui/reui';
import { Download, File as FileIcon, Printer } from 'lucide-react';
import { Note } from '../parts';
import { useDonate } from './shared';

type Receipt = { name: string; url: string; kind?: string };

/** Approval links can be opaque. Older history entries carry only a filename and URL. */
export function receiptKind({ kind, name, url }: Receipt): 'pdf' | 'image' | 'video' | 'audio' | 'file' {
  if (kind === 'pdf' || kind === 'image' || kind === 'video' || kind === 'audio') return kind;
  for (const source of [name, url]) {
    const path = source.split(/[?#]/, 1)[0] ?? '';
    if (/\.pdf$/i.test(path)) return 'pdf';
    if (/\.(?:jpe?g|jpe|png|webp|gif|avif|heic|heif|bmp|svg)$/i.test(path)) return 'image';
    if (/\.(?:mp4|webm|mov|m4v|ogv)$/i.test(path)) return 'video';
    if (/\.(?:mp3|ogg|wav|m4a|aac|opus)$/i.test(path)) return 'audio';
  }
  return 'file';
}

/** Never put an unverified upload or an HTML login response in a frame. The app
 * also needs a client request for private media because media tags cannot send its token. */
function ReceiptMedia({ file, actions }: { file: Receipt; actions: ReactNode }) {
  const { t } = useDonate();
  const { client, mode, blobMedia } = useHost();
  const kind = receiptKind(file);
  const needsBlob = mode === 'app' || blobMedia || kind === 'pdf' || kind === 'file';
  const [media, setMedia] = useState<{ kind: string; url: string } | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!needsBlob) return;
    const controller = new AbortController();
    const { signal } = controller;
    let objectUrl = '';
    async function read() {
      const blob = mode === 'app' || blobMedia
        ? await client<Blob>(file.url, { as: 'blob', signal })
        : await fetch(file.url, { signal, referrerPolicy: 'no-referrer' }).then((response) => {
          if (!response.ok) throw new Error(String(response.status));
          return response.blob();
        });
      const mime = blob.type.split(';')[0];
      const isPdf = mime === 'application/pdf' && await blob.slice(0, 5).text() === '%PDF-';
      const detected = isPdf ? 'pdf' : mime?.match(/^(image|video|audio)\//)?.[1];
      if (!detected && (kind !== 'file' || mime === 'text/html')) throw new Error('Unexpected receipt type');
      if (signal.aborted) return;
      objectUrl = URL.createObjectURL(detected ? blob : blob.slice(0, blob.size, 'application/octet-stream'));
      setMedia({ kind: detected ?? 'file', url: objectUrl });
    }
    void read().catch(() => { if (!signal.aborted) setError(true); });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file.url, kind, needsBlob, mode, blobMedia, client]);
  if (error) return <Note kind="bad">{t('The data could not be loaded.')}</Note>;
  const source = needsBlob ? media : { kind, url: file.url };
  if (!source) return <Loading />;
  return (
    <>
      <FilePreview inline kind={source.kind} url={source.url} name={file.name} />
      <div className="flxpt-row is-end">
        <DialogClose asChild><Button type="button" variant="outline">{t('Close')}</Button></DialogClose>
        <Button variant="outline" asChild>
          <a href={source.url} download={file.name}><Download aria-hidden="true" /> {t('Download')}</a>
        </Button>
        {actions}
      </div>
    </>
  );
}

/** Nest a Radix dialog in the drawer so Escape and focus restoration affect only the preview. */
export function ReceiptPreview({ file, children, actions, printable = false }: {
  file: Receipt;
  children?: ReactElement;
  actions?: ReactNode;
  printable?: boolean;
}) {
  const { t } = useDonate();
  if (!file.url) return <>{file.name}</>;
  return (
    <Dialog>
      <DialogTrigger asChild>
        {children ?? (
          <Button type="button" variant="link" size={null} className="flxpt-link" aria-label={t('Preview') + ' · ' + file.name}>
            <FileIcon aria-hidden="true" />
            {file.name}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="flxdn-receipt-preview" aria-describedby={undefined}>
        <DialogHeader><DialogTitle>{file.name}</DialogTitle></DialogHeader>
        {printable ? (
          <iframe className="flx-fp-frame" sandbox="allow-scripts allow-modals" src={file.url} title={file.name} />
        ) : (
          <ReceiptMedia key={file.url} file={file} actions={actions} />
        )}
      </DialogContent>
    </Dialog>
  );
}

/** The signed receipt page contains its own print button and print stylesheet. */
export function PrintReceipt({ url }: { url: string }) {
  const { t } = useDonate();
  return (
    <ReceiptPreview file={{ url, name: t('Print receipt') }} printable>
      <Button type="button" variant="outline"><Printer aria-hidden="true" /> {t('Print receipt')}</Button>
    </ReceiptPreview>
  );
}
