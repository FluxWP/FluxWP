// Settings › Flux GraphQL: state of the GraphQL server, which queries it runs and its limits. Same screen in
// wp-admin and the FluxWP app; everything goes through plugins/flx-graphql/graphql/operations.
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { CircleCheck, CircleX, Info, TriangleAlert, type LucideIcon } from 'lucide-react';
import { createGraphQLClient } from '@fluxwp/graphql';
import { FlxGraphQLProvider, flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxGraphqlScreen, FlxGraphqlSettingsUpdate } from '@fluxwp/graphql/operations';
import type { FlxGraphqlCheckStatus, FlxGraphqlQueryMode, FlxGraphqlScreenQuery } from '@fluxwp/graphql/types';
import { Check, Loading, Screen } from '@fluxwp/ui';
import { Alert, AlertDescription, Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Label, SelectField, SelectOption, Textarea } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { guardNavigation } from '../leaveGuard';
import { translator, type Translate } from './i18n';
import './graphql.css';

type Settings = FlxGraphqlScreenQuery['flxGraphqlSettings'];
type Status = FlxGraphqlScreenQuery['flxGraphqlStatus'];
type Limit = 'maxDepth' | 'maxComplexity' | 'maxPage' | 'batchLimit' | 'cacheTtl' | 'uploadMaxMb';
type Notice = { variant: 'success' | 'destructive'; text: string };

/** What is typed: numbers and origins stay text until they are saved. */
type Draft = Pick<Settings, 'queryMode' | 'ide' | 'introspection' | 'debug'> & Record<Limit, string> & { corsOrigins: string };

const draftOf = (s: Settings): Draft => ({
  queryMode: s.queryMode,
  ide: s.ide,
  introspection: s.introspection,
  debug: s.debug,
  maxDepth: String(s.maxDepth),
  maxComplexity: String(s.maxComplexity),
  maxPage: String(s.maxPage),
  batchLimit: String(s.batchLimit),
  cacheTtl: String(s.cacheTtl),
  uploadMaxMb: String(s.uploadMaxMb),
  corsOrigins: s.corsOrigins.join('\n'),
});

const ICONS: Record<FlxGraphqlCheckStatus, LucideIcon> = { OK: CircleCheck, WARNING: TriangleAlert, ERROR: CircleX, INFO: Info };

export function GraphqlSettingsScreen() {
  const host = useHost();
  const client = useMemo(() => createGraphQLClient({ api: host.client }), [host.client]);
  return (
    <FlxGraphQLProvider client={client} scope={host.scope}>
      <GraphqlSettings />
    </FlxGraphQLProvider>
  );
}

function GraphqlSettings() {
  const host = useHost();
  const { i18n } = useTranslation();
  const t = useMemo(() => translator(i18n.language), [i18n.language]);
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxGraphqlScreen, {});
  const [draft, setDraft] = useState<Draft | null>(null);
  const [originError, setOriginError] = useState('');
  // The link that switches to the built-in copy comes back with this code.
  const [notice, setNotice] = useState<Notice | null>(() =>
    new URLSearchParams(window.location.search).get('flxgql_msg') === 'embedded' ? { variant: 'success', text: t('The separate WPGraphQL plugin was deactivated; the built-in copy is in use.') } : null,
  );
  const dirty = draft !== null;
  useEffect(() => (dirty ? guardNavigation() : undefined), [dirty]);

  const save = useFlxMutation(FlxGraphqlSettingsUpdate, {
    onSuccess: (r) => {
      const p = r.flxGraphqlSettingsUpdate;
      const wrong = p?.errors[0];
      if (!p || wrong) {
        if (wrong?.field === 'corsOrigins') setOriginError(wrong.message);
        else setNotice({ variant: 'destructive', text: wrong?.message || t('The settings could not be saved.') });
        return;
      }
      qc.setQueryData<FlxGraphqlScreenQuery>(flxQueryKey(scope, FlxGraphqlScreen, {}), { flxGraphqlSettings: p.settings, flxGraphqlStatus: p.status });
      setDraft(null);
      setNotice({ variant: 'success', text: t('Settings saved.') });
    },
    onError: (e) => setNotice({ variant: 'destructive', text: e.message || t('The settings could not be saved.') }),
  });

  if (q.isLoading) return <Loading />;
  if (!q.data) {
    return (
      <div className="flxgq-app flx-reui">
        <Alert variant="destructive">
          <AlertDescription>{q.error?.message || t('The settings could not be loaded.')}</AlertDescription>
        </Alert>
      </div>
    );
  }

  const form = draft ?? draftOf(q.data.flxGraphqlSettings);
  const edit = (change: Partial<Draft>) => {
    setDraft({ ...form, ...change });
    setNotice(null);
    if ('corsOrigins' in change) setOriginError('');
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setOriginError('');
    save.mutate({
      input: {
        queryMode: form.queryMode,
        ide: form.ide,
        introspection: form.introspection,
        debug: form.debug,
        maxDepth: Number(form.maxDepth),
        maxComplexity: Number(form.maxComplexity),
        maxPage: Number(form.maxPage),
        batchLimit: Number(form.batchLimit),
        cacheTtl: Number(form.cacheTtl),
        uploadMaxMb: Number(form.uploadMaxMb),
        corsOrigins: form.corsOrigins.split('\n').map((line) => line.trim()).filter(Boolean),
      },
    });
  };

  return (
    <Screen
      className="flxgq-app flx-reui"
      icon={host.appIcon}
      title={t('Flux GraphQL')}
      subtitle={t('One GraphQL API for the FluxWP plugins. Screens in wp-admin, the FluxWP desktop and mobile apps and a headless front end all read the same typed schema.')}
      notice={
        notice && (
          <Alert variant={notice.variant} role={notice.variant === 'destructive' ? 'alert' : 'status'} className="flxgq-notice">
            <AlertDescription>{notice.text}</AlertDescription>
          </Alert>
        )
      }
    >
      <div className="flxgq-grid">
        <StatusCard status={q.data.flxGraphqlStatus} t={t} />
        <form className="flxgq-form" onSubmit={submit}>
          <AccessCard form={form} edit={edit} originError={originError} t={t} />
          <LimitsCard form={form} edit={edit} t={t} />
          <div className="flxgq-row">
            <Button type="submit" disabled={save.isPending}>
              {t('Save')}
            </Button>
            {dirty && <span className="flxgq-hint">{t('Unsaved changes')}</span>}
          </div>
        </form>
      </div>
    </Screen>
  );
}

function StatusCard({ status: s, t }: { status: Status; t: Translate }) {
  const version = s.version ?? '?';
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('Status')}</CardTitle>
      </CardHeader>
      <CardContent className="flxgq-stack">
        <dl className="flxgq-facts">
          <dt>{t('Endpoint')}</dt>
          <dd>
            <code>{s.endpoint}</code>
          </dd>
          <dt>{t('WPGraphQL')}</dt>
          <dd>
            {s.source === 'EMBEDDED' ? t('%s (built in)', version) : s.source === 'EXTERNAL' ? t('%s (separate plugin)', version) : t('not loaded')}{' '}
            <Badge variant={s.working ? 'success-light' : 'destructive-light'}>{s.working ? t('working') : t('off')}</Badge>
          </dd>
          <dt>{t('Known queries')}</dt>
          <dd>{t('%1$d from %2$d packages', s.queryCount, s.packageCount)}</dd>
          <dt>{t('Upload endpoint')}</dt>
          <dd>
            <code>{s.uploadEndpoint}</code>
          </dd>
        </dl>
        {(s.useEmbeddedUrl || s.ideUrl) && (
          <div className="flxgq-row">
            {s.useEmbeddedUrl && (
              <Button asChild variant="outline">
                <a href={s.useEmbeddedUrl}>{t('Use the Flux GraphQL version')}</a>
              </Button>
            )}
            {s.ideUrl && (
              <Button asChild variant="outline">
                <a href={s.ideUrl}>{t('Open GraphiQL IDE')}</a>
              </Button>
            )}
          </div>
        )}
        <ul className="flxgq-checks">
          {s.checks.map((c) => {
            const Icon = ICONS[c.status];
            return (
              <li key={c.id} className={'is-' + c.status.toLowerCase()}>
                <Icon size={18} aria-hidden="true" />
                <div>
                  <strong>{c.label}</strong>
                  <span>{c.message}</span>
                </div>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}

type FieldProps = { form: Draft; edit: (change: Partial<Draft>) => void; t: Translate };

function AccessCard({ form, edit, originError, t }: FieldProps & { originError: string }) {
  const modes: Record<FlxGraphqlQueryMode, string> = {
    STRICT: t('Only queries shipped with FluxWP packages (recommended)'),
    ADMINS: t('Administrators may also send any query'),
    OPEN: t('Anyone may send any query (public headless API)'),
  };
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('Access')}</CardTitle>
      </CardHeader>
      <CardContent className="flxgq-stack">
        <div className="flxgq-field">
          <Label htmlFor="flxgq-mode">{t('Which queries run')}</Label>
          <SelectField id="flxgq-mode" value={form.queryMode} aria-describedby="flxgq-mode-help" onValueChange={(value) => edit({ queryMode: value as FlxGraphqlQueryMode })}>
            {Object.entries(modes).map(([mode, label]) => (
              <SelectOption key={mode} value={mode}>
                {label}
              </SelectOption>
            ))}
          </SelectField>
          <p id="flxgq-mode-help" className="flxgq-hint">
            {t('Persisted queries keep the API small and let LiteSpeed cache public reads.')}
          </p>
        </div>
        <div className="flxgq-field">
          <Label htmlFor="flxgq-origins">{t('Front-end origins')}</Label>
          <Textarea
            id="flxgq-origins"
            rows={3}
            spellCheck={false}
            value={form.corsOrigins}
            placeholder="https://www.example.com"
            aria-invalid={originError ? true : undefined}
            aria-describedby="flxgq-origins-help"
            onChange={(e) => edit({ corsOrigins: e.target.value })}
          />
          <p id="flxgq-origins-help" role={originError ? 'alert' : undefined} className={originError ? 'flxgq-error' : 'flxgq-hint'}>
            {originError || t('Sites allowed to call /graphql from the browser, one per line. This site is always allowed.')}
          </p>
        </div>
        <Check checked={form.ide} onChange={(ide) => edit({ ide })} note={t('Also lets administrators run any query while it is on.')}>
          {t('GraphiQL IDE for administrators')}
        </Check>
        <Check checked={form.introspection} onChange={(introspection) => edit({ introspection })} note={t('Administrators can always read the schema.')}>
          {t('Public schema introspection')}
        </Check>
        <Check checked={form.debug} onChange={(debug) => edit({ debug })}>
          {t('Debug messages for administrators')}
        </Check>
      </CardContent>
    </Card>
  );
}

function LimitsCard({ form, edit, t }: FieldProps) {
  const limits: { id: Limit; label: string; min: number; max: number }[] = [
    { id: 'maxDepth', label: t('Deepest nesting'), min: 3, max: 50 },
    { id: 'maxComplexity', label: t('Highest complexity'), min: 100, max: 20000 },
    { id: 'maxPage', label: t('Records per page'), min: 10, max: 100 },
    { id: 'batchLimit', label: t('Queries per batch'), min: 1, max: 50 },
    { id: 'cacheTtl', label: t('Public cache (seconds)'), min: 0, max: 86400 },
    { id: 'uploadMaxMb', label: t('Largest upload (MB)'), min: 1, max: 512 },
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('Limits')}</CardTitle>
      </CardHeader>
      <CardContent className="flxgq-stack">
        <div className="flxgq-limits">
          {limits.map((x) => (
            <div key={x.id} className="flxgq-field">
              <Label htmlFor={'flxgq-' + x.id}>{x.label}</Label>
              <Input
                id={'flxgq-' + x.id}
                type="number"
                inputMode="numeric"
                required
                step={1}
                min={x.min}
                max={x.max}
                value={form[x.id]}
                aria-describedby={'flxgq-' + x.id + '-range'}
                onChange={(e) => edit({ [x.id]: e.target.value })}
              />
              <span id={'flxgq-' + x.id + '-range'} className="flxgq-hint">
                {x.min}–{x.max}
              </span>
            </div>
          ))}
        </div>
        <p className="flxgq-hint">{t('Nesting and complexity limit only the queries FluxWP does not ship; one that goes over them is refused before it runs. Keep them low on shared hosting.')}</p>
      </CardContent>
    </Card>
  );
}
