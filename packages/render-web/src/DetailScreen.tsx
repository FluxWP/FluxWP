// Detail and dashboard sections. Values are already resolved by the runtime controllers.
import type { ReactNode } from 'react';
import type { DashboardScreen, DetailScreen as DetailModel, Manifest, Tone } from '@fluxwp/manifest';
import { useDashboardController, useDetailController, useRenderer, type SectionView } from '@fluxwp/runtime';
import { openSanitizedLink, sanitizeHtml } from '@fluxwp/ui';
import { Alert, AlertDescription, Badge, Card, CardContent, CardHeader, CardTitle, Stat, StatGroup, type StatProps } from '@fluxwp/ui/reui';
import { ActionButton, HeadActions } from './actions';
import { Waiting } from './blank';

const STAT_TONE: Partial<Record<Tone, StatProps['tone']>> = { ok: 'success', warn: 'warning', danger: 'danger' };
const NOTE_TONE = { ok: 'success', warn: 'warning', danger: 'destructive', info: 'info', accent: 'info', default: 'default', muted: 'default' } as const;

export function DetailScreen({ manifest, screen, params }: { manifest: Manifest; screen: DetailModel; params: Record<string, string> }) {
  const c = useDetailController(manifest, screen, params);
  const { t } = useRenderer();
  return (
    <div className="fx-screen flx-reui">
      <header className="fx-head">
        <div>
          <h1>{c.header?.title || c.title}</h1>
          {c.header?.subtitle && <p className="fx-muted">{c.header.subtitle}</p>}
        </div>
        <HeadActions actions={c.headerActions} running={c.running} onRun={(id) => void c.runAction(id)} />
      </header>
      <div className="fx-body">
        {c.loading && <Waiting />}
        {c.stale && <Alert role="status"><AlertDescription>{t('desktop.offline')}</AlertDescription></Alert>}
        {c.error && !c.sections.length && <Alert variant="destructive"><AlertDescription>{t('states.errorTitle')}</AlertDescription></Alert>}
        <Sections sections={c.sections} run={(id) => void c.runAction(id)} />
        {c.footerActions.length > 0 && (
          <div className="fx-footer">
            {c.footerActions.map((a) => <ActionButton key={a.id} action={a} primary onRun={(id) => void c.runAction(id)} />)}
          </div>
        )}
      </div>
    </div>
  );
}

export function DashboardScreenView({ manifest, screen, params }: { manifest: Manifest; screen: DashboardScreen; params: Record<string, string> }) {
  const c = useDashboardController(manifest, screen, params);
  const { t } = useRenderer();
  return (
    <div className="fx-screen flx-reui">
      <header className="fx-head"><h1>{c.title}</h1></header>
      <div className="fx-body">
        {c.loading && <Waiting />}
        {c.error && <Alert variant="destructive"><AlertDescription>{t('states.errorTitle')}</AlertDescription></Alert>}
        <Sections sections={c.sections} run={(id) => void c.runAction(id)} />
      </div>
    </div>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      {title && <CardHeader><CardTitle>{title}</CardTitle></CardHeader>}
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function Sections({ sections, run }: { sections: SectionView[]; run: (id: string) => void }) {
  return (
    <>
      {sections.map((s, i) => {
        if (s.type === 'stats') {
          return (
            <StatGroup key={i}>
              {s.items.map((item) => <Stat key={item.label} label={item.label} value={item.value} note={item.sub} tone={STAT_TONE[item.tone]} onClick={item.press ?? undefined} />)}
            </StatGroup>
          );
        }
        if (s.type === 'fields') {
          return (
            <Part key={i} title={s.title}>
              <dl className="fx-facts">
                {s.fields.map((f) => (
                  <div key={f.label}>
                    <dt>{f.label}</dt>
                    <dd>{f.link ? <a href={f.link}>{f.value}</a> : f.value}</dd>
                  </div>
                ))}
              </dl>
            </Part>
          );
        }
        if (s.type === 'notice') return <Alert key={i} role="note" variant={NOTE_TONE[s.tone]}><AlertDescription>{s.text}</AlertDescription></Alert>;
        if (s.type === 'chips') {
          return (
            <Part key={i} title={s.title}>
              <div className="fx-row">{s.chips.map((c) => <Badge key={c.text} variant="outline" radius="full" style={c.color ? { borderColor: c.color } : undefined}>{c.text}</Badge>)}</div>
            </Part>
          );
        }
        if (s.type === 'timeline') {
          return (
            <Part key={i} title={s.title}>
              <ol className="fx-time">
                {s.items.map((item, n) => (
                  <li key={n}><strong>{item.title}</strong> {item.at && <small>{item.at}</small>} {item.body && <p>{item.body}</p>}</li>
                ))}
              </ol>
            </Part>
          );
        }
        if (s.type === 'content') {
          return (
            <Part key={i} title={s.title}>
              {s.format === 'html' ? <div className="fx-html" onClick={openSanitizedLink} dangerouslySetInnerHTML={{ __html: sanitizeHtml(s.value) }} /> : <p className="fx-pre">{s.value}</p>}
            </Part>
          );
        }
        if (s.type === 'actions') return <div key={i} className="fx-row">{s.actions.map((a) => <ActionButton key={a.id} action={a} onRun={run} />)}</div>;
        if (s.type === 'list') {
          return (
            <Part key={i} title={s.title}>
              {s.rows.map((row) => <div key={row.key} className="fx-line"><strong>{row.title}</strong><span>{row.subtitle}</span></div>)}
            </Part>
          );
        }
        return null;
      })}
    </>
  );
}
