// Media picker: the media library, Flux Studio, upload and "add from address".
// Upload goes through the shared POST /flx/v1/upload (REST exception), then FlxSocialMediaAdd takes the file over.
import { useRef, useState } from 'react';
import { useFlxMutation, useFlxQuery } from '@fluxwp/graphql/react';
import { FlxSocialMedia, FlxSocialMediaAdd, FlxSocialMediaImport, FlxSocialStudioMedia } from '@fluxwp/graphql/operations';
import { Check, ChevronLeft, ChevronRight, Link, Play, Search, Upload } from 'lucide-react';
import { Loading } from '@fluxwp/ui';
import { Button, Input, Segmented } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { errorText, payloadError, useSocial, type Media } from './common';
import { Win } from './parts';

interface Item {
  key: string;
  media?: Media;
  url: string;
  thumb: string;
  kind: string;
  name: string;
}

export function MediaPicker({ onClose, onPick }: { onClose: () => void; onPick: (items: Media[]) => void }) {
  const s = useSocial();
  const { t } = s;
  const cfg = s.boot.flxSocialConfig;
  const host = useHost();
  const [tab, setTab] = useState<'lib' | 'studio'>('lib');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [chosen, setChosen] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [urlOpen, setUrlOpen] = useState(false);
  const [url, setUrl] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const add = useFlxMutation(FlxSocialMediaAdd);
  const imp = useFlxMutation(FlxSocialMediaImport);

  const lib = useFlxQuery(FlxSocialMedia, { search: q || undefined, page }, { enabled: tab === 'lib', placeholderData: (p) => p });
  const studio = useFlxQuery(FlxSocialStudioMedia, {}, { enabled: tab === 'studio' && cfg.studio });

  const libItems: Item[] = (lib.data?.flxSocialMedia.items ?? []).map((m) => ({ key: 'm' + m.databaseId, media: m, url: m.url, thumb: m.thumb, kind: m.kind, name: m.name }));
  const studioItems: Item[] = (studio.data?.flxSocialStudioMedia ?? []).map((x) => ({
    key: 's' + x.databaseId,
    url: x.url,
    thumb: x.thumb,
    kind: x.kind,
    name: x.title || x.prompt,
  }));
  const items = tab === 'lib' ? libItems : studioItems;
  const toggle = (it: Item) => setChosen((c) => (c.some((x) => x.key === it.key) ? c.filter((x) => x.key !== it.key) : [...c, it]));

  const importUrl = async (u: string): Promise<Media | null> => {
    const r = await imp.mutateAsync({ input: { url: u } });
    const err = payloadError(r.flxSocialMediaImport?.errors);
    if (err) throw new Error(err);
    return r.flxSocialMediaImport?.media ?? null;
  };

  const finish = async () => {
    setBusy(true);
    try {
      const out: Media[] = [];
      for (const it of chosen) {
        if (it.media) out.push(it.media);
        else {
          const m = await importUrl(it.url);
          if (m) out.push(m);
        }
      }
      onPick(out);
    } catch (e) {
      s.toast(errorText(e, t('Something went wrong.')), 'error');
      setBusy(false);
    }
  };

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    s.toast(t('Uploading {n} files…', { n: files.length }));
    try {
      const out: Media[] = [];
      for (const f of Array.from(files)) {
        const fd = new FormData();
        fd.append('file', f);
        const up = await host.client<{ uploadId: string }>('flx/v1/upload', { method: 'POST', query: { context: 'flx-social/media' }, formData: fd });
        const r = await add.mutateAsync({ input: { uploadId: up.uploadId } });
        const err = payloadError(r.flxSocialMediaAdd?.errors);
        if (err) throw new Error(err);
        if (r.flxSocialMediaAdd?.media) out.push(r.flxSocialMediaAdd.media);
      }
      onPick([...chosen.flatMap((c) => (c.media ? [c.media] : [])), ...out]);
    } catch (e) {
      s.toast(errorText(e, t('Something went wrong.')), 'error');
      setBusy(false);
    }
  };

  const pages = lib.data?.flxSocialMedia.pages ?? 1;
  const find = () => {
    if (search.trim() === q) return;
    setQ(search.trim());
    setPage(1);
  };
  const loading = tab === 'lib' ? lib.isLoading : studio.isLoading;
  return (
    <Win
      title={t('Pick images or videos')}
      onClose={onClose}
      size="lg"
      footer={
        <>
          <span className="flxsm-muted flxsm-first" aria-live="polite">
            {chosen.length ? t('{n} selected', { n: chosen.length }) : ''}
          </span>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button type="button" disabled={!chosen.length || busy} onClick={() => void finish()}>
            {t('Add')}
          </Button>
        </>
      }
    >
      <div className="flxsm-row">
        {cfg.studio && (
          <Segmented
            aria-label={t('Pick images or videos')}
            value={tab}
            onValueChange={setTab}
            options={[
              { value: 'lib', label: t('Media library') },
              { value: 'studio', label: t('Flux Studio') },
            ]}
          />
        )}
        {tab === 'lib' && (
          <div className="flxsm-searchbox">
            <Search size={16} aria-hidden="true" />
            <Input
              type="search"
              value={search}
              placeholder={t('Search')}
              aria-label={t('Search')}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') find();
              }}
              onBlur={find}
            />
          </div>
        )}
        <span className="flxsm-grow" />
        {cfg.canUpload && (
          <>
            <Button type="button" variant="outline" disabled={busy} onClick={() => file.current?.click()}>
              <Upload /> {t('Upload')}
            </Button>
            <Button type="button" variant="outline" disabled={busy} aria-expanded={urlOpen} onClick={() => setUrlOpen((v) => !v)}>
              <Link /> {t('Add from address')}
            </Button>
            <input ref={file} type="file" hidden multiple accept="image/*,video/*" onChange={(e) => void upload(e.target.files)} />
          </>
        )}
      </div>
      {urlOpen && (
        <form
          className="flxsm-inline"
          onSubmit={(e) => {
            e.preventDefault();
            if (!url.trim()) return;
            setBusy(true);
            s.toast(t('Downloading…'));
            importUrl(url.trim())
              .then((m) => m && onPick([...chosen.flatMap((c) => (c.media ? [c.media] : [])), m]))
              .catch((er: unknown) => {
                s.toast(errorText(er, t('Something went wrong.')), 'error');
                setBusy(false);
              });
          }}
        >
          <Input type="url" value={url} autoFocus placeholder="https://…" aria-label={t('Add from address')} onChange={(e) => setUrl(e.target.value)} />
          <Button type="submit" disabled={busy}>
            {t('Add')}
          </Button>
        </form>
      )}
      {loading ? (
        <Loading />
      ) : !items.length ? (
        <p className="flxsm-muted">{t('No files.')}</p>
      ) : (
        <div className="flxsm-mp-grid">
          {items.map((it) => {
            const on = chosen.some((x) => x.key === it.key);
            return (
              <Button key={it.key} type="button" variant="ghost" size={null} className="flxsm-mp-i" title={it.name} aria-label={it.name} aria-pressed={on} onClick={() => toggle(it)}>
                {it.kind === 'video' && !it.thumb ? <video src={it.url} muted preload="metadata" /> : <img src={it.thumb || it.url} alt="" loading="lazy" />}
                {it.kind === 'video' && (
                  <span className="flxsm-mkind">
                    <Play size={10} aria-hidden="true" />
                  </span>
                )}
                {on && (
                  <span className="flxsm-ck">
                    <Check size={12} aria-hidden="true" />
                  </span>
                )}
              </Button>
            );
          })}
        </div>
      )}
      {tab === 'lib' && pages > 1 && (
        <div className="flxsm-pager">
          <Button type="button" variant="ghost" size="icon-sm" aria-label={t('Previous page')} disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            <ChevronLeft className="flxsm-flip" />
          </Button>
          <span className="flxsm-muted">{t('Page {n} of {total}', { n: page, total: pages })}</span>
          <Button type="button" variant="ghost" size="icon-sm" aria-label={t('Next page')} disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
            <ChevronRight className="flxsm-flip" />
          </Button>
        </div>
      )}
    </Win>
  );
}
