// Chooses a picture or a PDF from the media library, or adds one to it (the wp.media dialog of the classic pages).
import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { FileText, Upload } from 'lucide-react';
import { Loading } from '@fluxwp/ui';
import { Button, Input } from '@fluxwp/ui/reui';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxCertificateMedia, FlxCertificateMediaAdd } from '@fluxwp/graphql/operations';
import type { FlxCertificateMediaKind, FlxCertificateMediaQuery } from '@fluxwp/graphql/types';
import { useHost } from '../host';
import { FormDialog, Note } from '../parts';
import type { Translate } from './i18n';
import { LoadError, afterOf, errText } from './shared';
import { uploadFile } from './upload';

export type MediaFile = FlxCertificateMediaQuery['flxCertificateMedia']['nodes'][number];
const PER = 24;
const ACCEPT: Record<FlxCertificateMediaKind, string> = { IMAGE: 'image/jpeg,image/png,image/webp,image/gif', PDF: 'application/pdf' };

export function MediaPicker({ t, kind, title, onPick, onClose }: { t: Translate; kind: FlxCertificateMediaKind; title: string; onPick: (file: MediaFile) => void; onClose: () => void }) {
  const host = useHost();
  const qc = useQueryClient();
  const { scope } = useGraphQL();
  const add = useFlxMutation(FlxCertificateMediaAdd);
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [at, setAt] = useState({ search: '', page: 1 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const list = useFlxQuery(FlxCertificateMedia, { kind, search: at.search, first: PER, after: afterOf((at.page - 1) * PER) }, { placeholderData: (old) => old });
  const files = list.data?.flxCertificateMedia.nodes ?? [];
  const pages = Math.ceil((list.data?.flxCertificateMedia.totalCount ?? 0) / PER);
  const pick = (file: MediaFile) => {
    onPick(file);
    onClose();
  };
  const upload = async (file: File | undefined) => {
    if (!file) return;
    if (!ACCEPT[kind].split(',').includes(file.type)) {
      setError(kind === 'PDF' ? t('Choose a PDF file.') : t('Choose a JPG, PNG, WebP or GIF picture.'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      const uploadId = await uploadFile(host.client, 'media', file, file.name);
      const res = (await add.mutateAsync({ input: { uploadId } })).flxCertificateMediaAdd;
      if (!res?.media || res.errors.length) throw new Error(errText(res?.errors) || t('The file could not be uploaded.'));
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxCertificateMedia) });
      pick(res.media);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('The file could not be uploaded.'));
      setBusy(false);
    }
  };
  return (
    <FormDialog title={title} size="lg" onClose={onClose}>
      <div className="flxpt-row flxs-media__bar">
        <Input
          type="search"
          value={text}
          placeholder={t('Search the media library')}
          aria-label={t('Search the media library')}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            setAt({ search: text.trim(), page: 1 });
          }}
          onBlur={() => text.trim() !== at.search && setAt({ search: text.trim(), page: 1 })}
        />
        <Button type="button" disabled={busy} onClick={() => input.current?.click()}>
          <Upload aria-hidden="true" />
          {busy ? t('Uploading…') : t('Upload a file')}
        </Button>
        <input
          ref={input}
          type="file"
          accept={ACCEPT[kind]}
          hidden
          onChange={(e) => {
            void upload(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </div>
      {error ? <Note kind="bad">{error}</Note> : null}
      {list.isError ? <LoadError t={t} error={list.error} onRetry={() => void list.refetch()} /> : null}
      <div className="flxs-media" aria-busy={list.isFetching}>
        {list.isLoading ? <Loading /> : null}
        {!list.isLoading && !files.length && !list.isError ? <p className="flxpt-muted">{at.search ? t('Nothing matches.') : t('The media library has no such file yet. Upload one.')}</p> : null}
        {files.map((f) => (
          <Button variant="outline" size={null} key={f.databaseId} type="button" className="flxs-media__item" title={f.title} onClick={() => pick(f)}>
            {f.thumbUrl ? <img src={f.thumbUrl} alt="" loading="lazy" /> : <FileText aria-hidden="true" />}
            <span>{f.title}</span>
          </Button>
        ))}
      </div>
      {pages > 1 ? (
        <div className="flxpt-row is-end">
          <Button variant="outline" size="sm" type="button" disabled={at.page < 2} onClick={() => setAt({ ...at, page: at.page - 1 })}>
            {t('Newer')}
          </Button>
          <span>{t('%1$s / %2$s', at.page, pages)}</span>
          <Button variant="outline" size="sm" type="button" disabled={at.page >= pages} onClick={() => setAt({ ...at, page: at.page + 1 })}>
            {t('Older')}
          </Button>
        </div>
      ) : null}
    </FormDialog>
  );
}
