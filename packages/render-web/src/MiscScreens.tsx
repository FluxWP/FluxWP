// Settings, content and tabs. Settings talks to flxapp/v1/settings/<option> (404 → empty form).
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ApiError } from '@fluxwp/core';
import { getPath, type ContentScreen, type Manifest, type SettingsScreen, type TabsScreen } from '@fluxwp/manifest';
import { runRequest, sourceRequest, useApi, useBaseContext, useRenderer, useText } from '@fluxwp/runtime';
import { Check, openSanitizedLink, sanitizeHtml } from '@fluxwp/ui';
import { Alert, AlertDescription, Button, Card, CardContent, Field, Input, Tabs, TabsContent, TabsList, TabsTrigger } from '@fluxwp/ui/reui';
import { Waiting } from './blank';
import { ManifestScreen } from './ManifestScreen';

export function SettingsScreenView({ manifest, screen }: { manifest: Manifest; screen: SettingsScreen }) {
  const api = useApi();
  const { t, ui } = useRenderer();
  const q = useQuery({
    queryKey: ['settings', screen.option],
    queryFn: async () => {
      try {
        return await api<Record<string, unknown>>(`flxapp/v1/settings/${screen.option}`);
      } catch (e) {
        if (e instanceof ApiError && (e.status === 404 || e.code === 'rest_no_route')) return {};
        throw e;
      }
    },
  });
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [busy, setBusy] = useState(false);
  const data = { ...(q.data ?? {}), ...values };
  const save = async () => {
    setBusy(true);
    try {
      await api(`flxapp/v1/settings/${screen.option}`, { method: 'POST', body: values });
      ui.toast(t('form.saved'), 'ok');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="fx-screen flx-reui">
      <header className="fx-head">
        <h1>{screen.title || manifest.title}</h1>
        <Button type="button" disabled={busy || !Object.keys(values).length} onClick={() => void save()}>{t('form.submit')}</Button>
      </header>
      <div className="fx-fields">
        {screen.fields.filter((f) => f.type !== 'hidden').map((f) => {
          const set = (value: unknown) => setValues((v) => ({ ...v, [f.name]: value }));
          if (f.type === 'switch') return <Check key={f.name} switch checked={!!getPath(data, f.name)} onChange={set} note={f.help}>{f.label}</Check>;
          return (
            <Field key={f.name} label={f.label} help={f.help}>
              {f.type === 'secret' ? (
                <Input type="password" placeholder="••••" onChange={(e) => set(e.target.value)} />
              ) : (
                <Input value={String(getPath(data, f.name) ?? '')} onChange={(e) => set(e.target.value)} />
              )}
            </Field>
          );
        })}
      </div>
    </div>
  );
}

export function ContentScreenView({ manifest, screen, params }: { manifest: Manifest; screen: ContentScreen; params: Record<string, string> }) {
  const api = useApi();
  const text = useText();
  const base = useBaseContext(manifest, params);
  const { t } = useRenderer();
  const src = manifest.sources[screen.source];
  const req = src ? sourceRequest(src, base) : null;
  const q = useQuery({
    queryKey: req ? ['content', manifest.id, screen.source, req.path] : ['content-none'],
    enabled: !!req,
    queryFn: ({ signal }) => runRequest<Record<string, unknown>>(api, req!, signal),
  });
  const raw = q.data ? (screen.path ? getPath(q.data, screen.path) : q.data) : '';
  const html = typeof raw === 'string' ? raw : '';
  return (
    <div className="fx-screen flx-reui">
      <header className="fx-head"><h1>{text(screen.title ?? manifest.title, base)}</h1></header>
      <div className="fx-body">
        {q.isPending && <Waiting />}
        {q.error && <Alert variant="destructive"><AlertDescription>{t('states.errorTitle')}</AlertDescription></Alert>}
        {html && (
          <Card>
            <CardContent>
              {screen.format === 'html' ? <div className="fx-html" onClick={openSanitizedLink} dangerouslySetInnerHTML={{ __html: sanitizeHtml(html) }} /> : <p className="fx-pre">{html}</p>}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

export function TabsScreenView({ manifest, screen, params }: { manifest: Manifest; screen: TabsScreen; params: Record<string, string> }) {
  const [open, setOpen] = useState(screen.tabs[0]?.screen ?? '');
  return (
    <Tabs className="fx-screen fx-tabs flx-reui" value={open} onValueChange={setOpen}>
      <TabsList variant="line">
        {screen.tabs.map((item) => <TabsTrigger key={item.screen} value={item.screen}>{item.title}</TabsTrigger>)}
      </TabsList>
      {screen.tabs.map((item) => (
        <TabsContent key={item.screen} value={item.screen}><ManifestScreen module={manifest.id} screen={item.screen} params={params} /></TabsContent>
      ))}
    </Tabs>
  );
}
