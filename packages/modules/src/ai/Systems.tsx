// Flux AI › Connected systems: AI on/off per plugin with its model and 30-day use. The per-plugin AI
// settings (declared with the Flux AI SDK) open from each row (?system=<plugin>, SystemSettings).
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { FlxAiSystems, FlxAiSystemsUpdate } from '@fluxwp/graphql/operations';
import type { FlxAiSystemsQuery } from '@fluxwp/graphql/types';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { Check, DataTable, Loading, type DataTableColumn } from '@fluxwp/ui';
import { Badge, Button } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { Failed, Lead, NoticeBar, errText, useAi, type Notice } from './common';
import { SystemSettings } from './SystemSettings';

type System = FlxAiSystemsQuery['flxAiSystems'][number];

export function Systems() {
  const system = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('system');
  return system ? <SystemSettings source={system} /> : <SystemList />;
}

function SystemList() {
  const { t, num, usd, lang } = useAi();
  const host = useHost();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const [notice, setNotice] = useState<Notice | null>(null);
  const q = useFlxQuery(FlxAiSystems, {});
  const update = useFlxMutation(FlxAiSystemsUpdate, {
    onSuccess: (r) => {
      const p = r.flxAiSystemsUpdate;
      if (!p || p.errors.length) return setNotice({ kind: 'error', text: p?.errors.map((e) => e.message).join(' ') || t('The action could not be completed.') });
      qc.setQueryData(flxQueryKey(scope, FlxAiSystems, {}), { flxAiSystems: p.systems });
    },
    onError: (e) => setNotice({ kind: 'error', text: errText(e, t('The action could not be completed.')) }),
  });
  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <Failed error={q.error} />;
  const adminUrl = host.adminUrl ?? '';
  const columns: DataTableColumn<System>[] = [
    {
      id: 'system',
      label: t('System'),
      minPreset: 'simple',
      render: (s) => (
        <div className="flxai-cell">
          <strong>{s.label}</strong>
          <code>{s.source}</code>
        </div>
      ),
    },
    { id: 'on', label: t('On'), minPreset: 'simple', locked: true, render: (s) => <Check switch checked={s.on} aria-label={s.label} disabled={update.isPending} onChange={(on) => update.mutate({ input: { systems: [{ source: s.source, on }] } })} /> },
    {
      id: 'status',
      label: t('Status'),
      render: (s) => (!s.installed ? <Badge variant="secondary">{t('not installed')}</Badge> : !s.active ? <Badge variant="secondary">{t('plugin inactive')}</Badge> : !s.on ? <Badge variant="destructive-light">{t('AI off')}</Badge> : <Badge variant="success-light">{t('working')}</Badge>),
    },
    { id: 'model', label: t('Model'), render: (s) => s.modelLabel || s.model || '—' },
    { id: 'calls', label: t('Requests (30 days)'), className: 'flxai-num', render: (s) => num(s.calls) + (s.tools ? ' + ' + num(s.tools) : '') },
    { id: 'tokens', label: t('Tokens'), className: 'flxai-num', render: (s) => num(s.tokens) },
    { id: 'cost', label: t('Cost'), minPreset: 'simple', className: 'flxai-num', render: (s) => usd(s.cost) },
    { id: 'errors', label: t('Errors'), className: 'flxai-num', render: (s) => num(s.errors) },
    { id: 'used', label: t('Last used'), render: (s) => s.lastUsed?.label ?? '—' },
    {
      id: 'actions',
      label: t('Actions'),
      minPreset: 'simple',
      locked: true,
      render: (s) => (
        <div className="flxai-row is-end is-tight">
          <Button asChild variant="ghost" size="xs">
            <a href={adminUrl + 'admin.php?page=flx-ai-log&days=30&source=' + encodeURIComponent(s.source)}>{t('Logs')}</a>
          </Button>
          {s.hasAiSettings && (
            <Button asChild variant="ghost" size="xs">
              <a href={adminUrl + 'admin.php?page=flx-ai-systems&system=' + encodeURIComponent(s.source)}>{t('AI settings')}</a>
            </Button>
          )}
          {s.settingsPage && s.active && (
            <Button asChild variant="ghost" size="xs">
              <a href={adminUrl + s.settingsPage.replace(/^\//, '')}>{t('Its settings')}</a>
            </Button>
          )}
        </div>
      ),
    },
  ];
  return (
    <>
      <NoticeBar notice={notice} onClose={() => setNotice(null)} t={t} />
      <Lead text={t('Plugins that use Flux AI. A system switched off here cannot send AI requests; its own settings stay as they are.')} />
      <DataTable<System> id="flxai-systems" label={t('Connected systems')} locale={lang} rows={q.data.flxAiSystems} rowId={(s) => s.source} columns={columns} features={['resizing', 'reordering']} busy={update.isPending} />
      <p className="flxai-note">{t('The Model column is the model that system uses. Change it under Settings › Per-plugin model. Requests to a disabled system are rejected and show as "Disabled" in the log.')}</p>
    </>
  );
}
