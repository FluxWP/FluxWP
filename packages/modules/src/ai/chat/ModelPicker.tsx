// Model choice for a chat (managers only): search, provider chips, recent models, price and context size.
import { useEffect, useMemo, useState } from 'react';
import { Loading } from '@fluxwp/ui';
import { Alert, AlertDescription, Badge, Button, Input } from '@fluxwp/ui/reui';
import { AiDialog, useAi } from '../common';
import type { ChatApi } from './api';
import type { ModelInfo } from './types';

const RECENT = 'flxai-recent-models';
const fmtCtx = (n: number) => (n >= 1000000 ? Math.round(n / 100000) / 10 + 'M' : n >= 1000 ? Math.round(n / 1000) + 'K' : '');
const norm = (x: string) => x.toLowerCase().replace(/[-_/:()]+/g, ' ');

function readRecent(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(RECENT) || '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function ModelPicker({ api, current, defaultLabel, onPick, onClose }: { api: ChatApi; current: string; defaultLabel: string; onPick: (id: string) => void; onClose: () => void }) {
  const { t } = useAi();
  const [models, setModels] = useState<ModelInfo[] | null>(null);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [fam, setFam] = useState('');
  useEffect(() => {
    api.models().then(setModels, (e: unknown) => setErr(e instanceof Error ? e.message : String(e)));
  }, [api]);
  const fams = useMemo(() => {
    const cnt = new Map<string, number>();
    for (const m of models ?? []) if (m.family) cnt.set(m.family, (cnt.get(m.family) ?? 0) + 1);
    return [...cnt.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 8).map(([f]) => f);
  }, [models]);
  const words = norm(q).split(/\s+/).filter(Boolean);
  const list = (models ?? []).filter((m) => {
    if (fam && m.family !== fam) return false;
    const h = norm(`${m.id} ${m.name} ${m.family}`);
    const hc = h.replace(/\s+/g, '');
    return words.every((w) => h.includes(w) || hc.includes(w));
  }).sort((a, b) => Number(!!a.locked) - Number(!!b.locked));
  const byId = new Map((models ?? []).map((m) => [m.id, m]));
  const recent = readRecent().map((id) => byId.get(id)).filter((m): m is ModelInfo => !!m && !m.locked);
  const pick = (id: string) => {
    if (id) {
      try {
        localStorage.setItem(RECENT, JSON.stringify([id, ...readRecent().filter((x) => x !== id)].slice(0, 5)));
      } catch {
        /* storage may be blocked */
      }
    }
    onPick(id);
  };
  const row = (m: ModelInfo) => (
    <Button
      key={m.id}
      type="button"
      variant={m.id === current ? 'secondary' : 'ghost'}
      size={null}
      className="flxai-mrow"
      aria-pressed={m.id === current}
      disabled={m.locked && m.id !== current}
      title={m.locked ? t('Your Flux Cloud plan does not include this model. Upgrade the plan or enter your own key.') : undefined}
      onClick={() => pick(m.id)}
    >
      <b>
        {m.name} {m.locked && <Badge variant="info-light">{t('Pro')}</Badge>}
      </b>
      <small>{[m.id, fmtCtx(m.ctx), `$${Number(m.in).toFixed(2)} / $${Number(m.out).toFixed(2)}`].filter(Boolean).join(' · ')}</small>
    </Button>
  );
  return (
    <AiDialog title={t('Choose a model')} className="flxai-dialog" onClose={onClose}>
      <Input autoFocus type="search" value={q} placeholder={t('Search models')} aria-label={t('Search models')} onChange={(e) => setQ(e.target.value)} />
      {fams.length > 0 && (
        <div className="flxai-chips" role="group" aria-label={t('Search models')}>
          {['', ...fams].map((f) => (
            <Button key={f} type="button" variant={fam === f ? 'default' : 'outline'} size="xs" aria-pressed={fam === f} onClick={() => setFam(f)}>
              {f || t('All')}
            </Button>
          ))}
        </div>
      )}
      {!models && !err && <Loading />}
      {err && (
        <Alert variant="destructive">
          <AlertDescription>{err}</AlertDescription>
        </Alert>
      )}
      {models && (
        <div className="flxai-mlist">
          <Button type="button" variant={!current ? 'secondary' : 'ghost'} size={null} className="flxai-mrow" aria-pressed={!current} onClick={() => pick('')}>
            <b>{t('Default')}</b>
            <small>{defaultLabel}</small>
          </Button>
          {!words.length && !fam && recent.length > 0 && (
            <>
              <h3 className="flxai-msec">{t('Recently used')}</h3>
              {recent.map(row)}
              <h3 className="flxai-msec">{t('All models')}</h3>
            </>
          )}
          {list.slice(0, 150).map(row)}
          {!list.length && <p className="flxai-empty">{t('No results.')}</p>}
          {list.length > 150 && <p className="flxai-note">{t('%s more models: narrow the search.', list.length - 150)}</p>}
        </div>
      )}
    </AiDialog>
  );
}
