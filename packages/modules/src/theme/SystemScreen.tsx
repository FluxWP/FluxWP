// FluxWP theme › System Check. Same screen in wp-admin (wp-embed) and the FluxWP app. It shows every
// plugin's checks (flx_system_checks) from the theme's GraphQL query: status filter, groups with the
// problems first, fix links and the log of fixes made through Flux AI / MCP.
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CircleCheck, CircleX, Info, RefreshCw, TriangleAlert, type LucideIcon } from 'lucide-react';
import { createGraphQLClient } from '@fluxwp/graphql';
import { FlxGraphQLProvider, useFlxQuery } from '@fluxwp/graphql/react';
import { FlxThemeSystem } from '@fluxwp/graphql/operations';
import type { FlxThemeCheckStatus, FlxThemeSystemQuery } from '@fluxwp/graphql/types';
import { Loading, Screen } from '@fluxwp/ui';
import { Badge, Button, Card, CardAction, CardContent, CardHeader, CardTitle, Stat, StatGroup, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, type StatProps } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { LoadError } from './cards';
import { translator } from './i18n';
import './theme.css';

type Check = FlxThemeSystemQuery['flxThemeSystem']['checks'][number];
const STATUSES: { id: FlxThemeCheckStatus; icon: LucideIcon; tone: StatProps['tone'] }[] = [
  { id: 'ERROR', icon: CircleX, tone: 'danger' },
  { id: 'WARNING', icon: TriangleAlert, tone: 'warning' },
  { id: 'OK', icon: CircleCheck, tone: 'success' },
  { id: 'INFO', icon: Info, tone: 'default' },
];
const ICONS = Object.fromEntries(STATUSES.map((x) => [x.id, x.icon])) as Record<FlxThemeCheckStatus, LucideIcon>;

export function SystemScreen() {
  const host = useHost();
  const client = useMemo(() => createGraphQLClient({ api: host.client }), [host.client]);
  return (
    <FlxGraphQLProvider client={client} scope={host.scope}>
      <System />
    </FlxGraphQLProvider>
  );
}

function System() {
  const host = useHost();
  const { i18n } = useTranslation();
  const { t } = useMemo(() => translator(i18n.language), [i18n.language]);
  // The page re-checks every time it opens, and "Check again" runs it once more.
  const q = useFlxQuery(FlxThemeSystem, {}, { staleTime: 0, gcTime: 0, refetchOnWindowFocus: false });
  const [filter, setFilter] = useState<FlxThemeCheckStatus | ''>('');

  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <LoadError text={q.error?.message || t('The action could not be completed.')} />;

  const sys = q.data.flxThemeSystem;
  const names: Record<FlxThemeCheckStatus, string> = { ERROR: t('Error'), WARNING: t('Warning'), OK: t('OK'), INFO: t('Info') };
  const count = (st: FlxThemeCheckStatus) => sys.checks.filter((c) => c.status === st).length;
  const groups = new Map<string, Check[]>();
  for (const c of sys.checks) if (!filter || c.status === filter) groups.set(c.group, [...(groups.get(c.group) ?? []), c]);

  return (
    <Screen
      className="flxt-app flx-reui"
      width="wide"
      icon={host.appIcon}
      title={t('System Check')}
      subtitle={t('Plugins, scheduled tasks and key settings. Red rows mean part of the site is not working; yellow rows are recommended fixes. The page re-checks every time it opens.')}
      actions={
        <Button type="button" variant="outline" disabled={q.isFetching} onClick={() => void q.refetch()}>
          <RefreshCw aria-hidden="true" className={q.isFetching ? 'flxt-spin' : undefined} />
          {t('Check again')}
        </Button>
      }
    >
      <div className="flxt-stack">
        <StatGroup>
          {STATUSES.map(({ id, icon: Icon, tone }) => {
            const n = count(id);
            return (
              <Stat
                key={id}
                icon={<Icon aria-hidden="true" />}
                label={names[id]}
                value={n}
                tone={n ? tone : 'default'}
                active={filter === id}
                onClick={n || filter === id ? () => setFilter(filter === id ? '' : id) : undefined}
              />
            );
          })}
        </StatGroup>
        <p className="flxt-none">{t('Checked: %s', sys.checkedAt.label)}</p>

        {[...groups].map(([group, list]) => {
          const bad = list.filter((c) => c.status === 'ERROR' || c.status === 'WARNING').length;
          return (
            <Card key={group} className="flxt-group">
              <CardHeader>
                <CardTitle role="heading" aria-level={2}>
                  {group}
                </CardTitle>
                <CardAction>
                  <Badge variant={bad ? 'warning-light' : 'success-light'}>{bad ? t('%d issues', bad) : t('All good')}</Badge>
                </CardAction>
              </CardHeader>
              <CardContent>
                <ul className="flxt-checks">
                  {list.map((c) => {
                    const Icon = ICONS[c.status];
                    return (
                      <li key={c.id} className={'is-' + c.status.toLowerCase()}>
                        <Icon size={18} role="img" aria-label={names[c.status]} />
                        <div className="flxt-check-name">
                          <strong>{c.label}</strong>
                          {c.sourceLabel && <small>{c.sourceLabel}</small>}
                        </div>
                        <div className="flxt-check-text">{c.message}</div>
                        {c.actionUrl && (
                          <Button asChild variant="outline" size="sm">
                            <a href={c.actionUrl}>{c.actionLabel || t('Open')}</a>
                          </Button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </CardContent>
            </Card>
          );
        })}

        {sys.fixLogAvailable && (
          <Card className="flxt-group">
            <CardHeader>
              <CardTitle role="heading" aria-level={2}>
                {t('Recent fixes (AI / MCP)')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {sys.fixLog.length === 0 ? (
                <p className="flxt-none flxt-pad">{t('No fixes have been made through MCP yet.')}</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('Time')}</TableHead>
                      <TableHead>{t('User')}</TableHead>
                      <TableHead>{t('Fix')}</TableHead>
                      <TableHead>{t('Before → After')}</TableHead>
                      <TableHead>{t('Result')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sys.fixLog.map((r, i) => (
                      <TableRow key={i}>
                        <TableCell>{r.time.label}</TableCell>
                        <TableCell>{r.user}</TableCell>
                        <TableCell>
                          {r.label}
                          {r.value && (
                            <>
                              {' '}
                              <code>{r.value}</code>
                            </>
                          )}
                        </TableCell>
                        <TableCell className="flxt-wrap">{r.before + ' → ' + r.after}</TableCell>
                        <TableCell className="flxt-wrap">{(r.success ? '✓ ' : '✗ ') + r.message}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </Screen>
  );
}
