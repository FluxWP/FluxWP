// Flux Tasks diğer sayfalar (WP assets/js/pages.js karşılığı): kullanım panosu, ayarlar (sistem kontrolü dahil),
// profil, yapay zekâ asistanı paneli. Görünüm ReUI parçalarından gelir.
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { FlxgAiAction, FlxgDashboard, FlxgSettings } from '@fluxwp/core';
import { Check, openSanitizedLink, sanitizeHtml, SystemChecks, useWpGlobal } from '@fluxwp/ui';
import { Chart } from '../deferred';
import { useHost } from '../host';
import { guardNavigation } from '../leaveGuard';
import { store } from './engine';
import { flxgLocale, tt } from './i18n';
import { Toggle } from './fields';
import { Avatar, bytes, cls, Ic, richText, useYtg, type Ctx } from './ui';
import {
  Alert, AlertAction, AlertDescription, Badge, Button, Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle, Field, Input, Progress, SaveBar, Segmented, Stat, StatGroup,
  Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow, Textarea,
} from '@fluxwp/ui/reui';
import { Skel } from './admin';

const num = (n: number) => (n || 0).toLocaleString(flxgLocale());

/* ---------------- Tema tercihi (WP ile aynı anahtar: flxg-theme) ---------------- */
export type ThemeMode = 'auto' | 'light' | 'dark';
const themeSubs = new Set<() => void>();
export const themeMode = {
  get: (): ThemeMode => {
    const v = store.get('theme');
    return v === 'light' || v === 'dark' ? v : 'auto';
  },
  set(m: ThemeMode) {
    store.set('theme', m === 'auto' ? null : m);
    themeSubs.forEach((f) => f());
  },
  subscribe(f: () => void) {
    themeSubs.add(f);
    return () => void themeSubs.delete(f);
  },
};
export const useThemeMode = () => useSyncExternalStore(themeMode.subscribe, themeMode.get, themeMode.get);
export function themeMenu(c: Ctx, anchor: HTMLElement) {
  const m = themeMode.get();
  c.ui.menu(anchor, [
    { label: tt("System"), checked: m === 'auto', onClick: () => themeMode.set('auto') },
    { label: tt("Light"), icon: 'sun', checked: m === 'light', onClick: () => themeMode.set('light') },
    { label: tt("Dark"), icon: 'moon', checked: m === 'dark', onClick: () => themeMode.set('dark') },
  ]);
}

type Top = (p: { title: ReactNode; extra?: ReactNode }) => ReactNode;

function Page({ wide, children }: { wide?: boolean; children: ReactNode }) {
  return (
    <div className="flxg-content is-page">
      <div className={cls('flxg-page-inner', wide && 'is-wide')}>{children}</div>
    </div>
  );
}
const Crumb = ({ t }: { t: string }) => (
  <div className="flxg-crumbs">
    <h1>{t}</h1>
  </div>
);

/* ---------------- Kullanım panosu (yönetici) ---------------- */
function Box({ title, note, action, children }: { title: string; note?: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{title}</h2>
        </CardTitle>
        {note && <CardDescription>{note}</CardDescription>}
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      <CardContent className="flxg-box">{children}</CardContent>
    </Card>
  );
}
const Fail = ({ text }: { text: string }) => (
  <Alert variant="destructive">
    <AlertDescription>{text}</AlertDescription>
  </Alert>
);
/** Ad ve değer satırları. */
function Facts({ rows }: { rows: ([string, ReactNode, ReactNode?] | false)[] }) {
  return (
    <dl className="flxg-dl">
      {rows.map(
        (r) =>
          r && (
            <div key={r[0]}>
              <dt>{r[0]}</dt>
              <dd>
                <b>{r[1]}</b>
                {r[2]}
              </dd>
            </div>
          ),
      )}
    </dl>
  );
}
function MonthBars({ months }: { months: Record<string, number> }) {
  const keys = Object.keys(months ?? {});
  if (!keys.length) return <p className="flxg-muted">{tt("No data.")}</p>;
  const month = (k: string, o: Intl.DateTimeFormatOptions) => {
    const [y, m] = k.split('-');
    return new Date(+y!, +m! - 1, 1).toLocaleDateString(flxgLocale(), o);
  };
  return (
    <Chart
      kind="bar"
      height={180}
      labels={keys}
      tickLabel={(k) => month(k, { month: 'short' })}
      formatLabel={(k) => month(k, { month: 'long', year: 'numeric' })}
      series={[{ label: tt("Monthly uploads"), data: keys.map((k) => months[k] ?? 0), color: 'var(--flux-primary)' }]}
      format={(v) => bytes(v)}
    />
  );
}

export function DashboardPage({ Top }: { Top: Top }) {
  const c = useYtg();
  const { e, ui } = c;
  const host = useHost();
  const [d, setD] = useState<FlxgDashboard | null>(null);
  const [err, setErr] = useState('');
  const [scan, setScan] = useState(false);
  const load = () => {
    setD(null);
    e.api.dashboard().then(setD, (x: unknown) => setErr(x instanceof Error ? x.message : String(x)));
  };
  useEffect(load, []); // eslint-disable-line react-hooks/exhaustive-deps
  const fileUrl = (id: number) => (host.siteUrl ?? '') + '/wp-json/flx-tasks/v1/files/' + id + '?download=1';
  const body = (() => {
    if (err) return <Fail text={err} />;
    if (!d) return <Skel rows={4} />;
    const s = d.storage;
    const tk = d.tasks;
    const kinds: Record<string, [string, string]> = {
      image: [tt("Images"), 'var(--flxg-kind-image)'], pdf: [tt("PDF"), 'var(--flxg-kind-pdf)'], doc: [tt("Documents"), 'var(--flxg-kind-doc)'], video: [tt("Video"), 'var(--flxg-kind-video)'],
      audio: [tt("Audio"), 'var(--flxg-kind-audio)'], archive: [tt("Archives"), 'var(--flxg-kind-archive)'], other: [tt("Other"), 'var(--flxg-kind-other)'],
    };
    const ks = Object.keys(kinds).filter((k) => s.kinds[k]);
    const up = s.uploads;
    const maxL = Math.max(1, ...d.lists.map((x) => x.size));
    const maxU = Math.max(1, ...d.users.map((x) => x.size));
    return (
      <>
        <StatGroup>
          <Stat label={tt("File storage")} value={bytes(s.total)} note={tt("{n} files", { n: num(s.count) }) + (s.thumbs ? ' · ' + tt("previews {s}", { s: bytes(s.thumbs) }) : '')} />
          <Stat label={tt("Open tasks")} value={num(tk.open)} note={tt("{n} completed", { n: num(tk.done) })} />
          <Stat label={tt("Overdue")} value={num(tk.overdue)} note={tt("open tasks past their due date")} tone={tk.overdue ? 'warning' : 'default'} />
          <Stat label={tt("Last 30 days")} value={'+' + num(tk.created30)} note={tt("{n} tasks completed", { n: num(tk.completed30) })} />
          <Stat label={tt("Comments")} value={num(tk.comments)} note={tt("{n} active users (30 days)", { n: num(tk.active30) })} />
          <Stat label={tt("Structure")} value={num(tk.spaces) + ' / ' + num(tk.lists)} note={tt("projects / lists · {n} users", { n: num(tk.users) })} />
        </StatGroup>
        <Box title={tt("Storage")}>
          {s.total ? (
            <div className="flxg-stack">
              {ks.map((k) => (
                <span key={k} style={{ width: (s.kinds[k]!.size / s.total) * 100 + '%', background: kinds[k]![1] }} title={kinds[k]![0] + ': ' + bytes(s.kinds[k]!.size)} />
              ))}
            </div>
          ) : (
            <p className="flxg-muted">{tt("No files uploaded yet.")}</p>
          )}
          <div className="flxg-legend">
            {ks.map((k) => (
              <span key={k} className="flxg-legend-item">
                <span className="flxg-dot" style={{ background: kinds[k]![1] }} />
                {kinds[k]![0]}
                <b>{bytes(s.kinds[k]!.size)}</b>
                <span className="flxg-muted">{'(' + num(s.kinds[k]!.count) + ')'}</span>
              </span>
            ))}
          </div>
          <Facts
            rows={[
              [tt("Task files (uploads/flx-tasks)"), bytes(s.total + s.thumbs)],
              s.pending.count > 0 && [tt("Unsent comment attachments (deleted after 24 hours)"), bytes(s.pending.size) + ' · ' + num(s.pending.count)],
              [tt("Single file limit"), bytes(s.limit)],
              s.free !== null && [tt("Free space on server"), bytes(s.free)],
              [
                tt("Entire media folder (wp-content/uploads)"),
                up ? bytes(up.size) + ' · ' + tt("{n} files", { n: num(up.count) }) + (up.complete ? '' : ' +') : '—',
                <Button key="scan" type="button" variant="outline" size="sm" disabled={scan} onClick={() => (setScan(true), e.api.dashboardScan().then(load, ui.fail).finally(() => setScan(false)))}>
                  {scan ? tt("Calculating…") : up ? tt("Recalculate") : tt("Calculate")}
                </Button>,
              ],
            ]}
          />
        </Box>
        <Box title={tt("By list")}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{tt("List")}</TableHead>
                  <TableHead>{tt("Project")}</TableHead>
                  <TableHead className="is-num">{tt("Task")}</TableHead>
                  <TableHead className="is-num">{tt("File")}</TableHead>
                  <TableHead className="is-num">{tt("Size")}</TableHead>
                  <TableHead aria-hidden="true" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {d.lists.map((x) => (
                  <TableRow key={x.id}>
                    <TableCell>
                      <a href={'#/list/' + x.id} onClick={(ev) => (ev.preventDefault(), void e.go({ page: 'list', id: x.id }))}>
                        {x.name}
                      </a>
                    </TableCell>
                    <TableCell className="flxg-muted">{x.space}</TableCell>
                    <TableCell className="is-num">{num(x.tasks)}</TableCell>
                    <TableCell className="is-num">{num(x.files)}</TableCell>
                    <TableCell className="is-num">{bytes(x.size)}</TableCell>
                    <TableCell className="is-bar">
                      <Progress value={x.size} max={maxL} aria-label={x.name} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
        </Box>
        <div className="flxg-two">
          <Box title={tt("Uploaded by person")}>
            {d.users.length ? (
                <Table>
                  <TableBody>
                    {d.users.map((x) => (
                      <TableRow key={x.user}>
                        <TableCell>
                          <span className="flxg-person">
                            <Avatar u={e.S.users[x.user]} size={22} />
                            {x.name}
                          </span>
                        </TableCell>
                        <TableCell className="is-num">{num(x.count)}</TableCell>
                        <TableCell className="is-num">{bytes(x.size)}</TableCell>
                        <TableCell className="is-bar">
                          <Progress value={x.size} max={maxU} aria-label={x.name} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
            ) : (
              <p className="flxg-muted">{tt("No data.")}</p>
            )}
          </Box>
          <Box title={tt("Monthly uploads")}>
            <MonthBars months={s.months} />
          </Box>
        </div>
        <Box title={tt("Largest files")}>
          {d.largest.length ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{tt("File")}</TableHead>
                    <TableHead>{tt("Task")}</TableHead>
                    <TableHead>{tt("Uploader")}</TableHead>
                    <TableHead className="is-num">{tt("Size")}</TableHead>
                    <TableHead aria-hidden="true" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {d.largest.map((x) => (
                    <TableRow key={x.id}>
                      <TableCell>
                        <a href={fileUrl(x.id)} target="_blank" rel="noopener noreferrer">
                          {x.name}
                        </a>
                      </TableCell>
                      <TableCell>
                        {x.task ? (
                          <a href={'#/task/' + x.task} onClick={(ev) => (ev.preventDefault(), e.openTask(x.task))}>
                            {x.title || '#' + x.task}
                          </a>
                        ) : (
                          <span className="flxg-muted">{tt("unlinked")}</span>
                        )}
                        {x.list && <span className="flxg-muted">{' · ' + x.list}</span>}
                      </TableCell>
                      <TableCell className="flxg-muted">{x.user}</TableCell>
                      <TableCell className="is-num">{bytes(x.size)}</TableCell>
                      <TableCell>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={tt("Delete") + ': ' + x.name}
                          title={tt("Delete")}
                          onClick={() =>
                            void ui.confirm(tt("Delete file"), x.name + ' (' + bytes(x.size) + ')', tt("Delete"), true).then((ok) => {
                              if (ok) e.api.deleteFile(x.id).then(load, ui.fail);
                            })
                          }
                        >
                          <Ic n="trash" s={15} />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
          ) : (
            <p className="flxg-muted">{tt("No files uploaded yet.")}</p>
          )}
        </Box>
        <div className="flxg-two">
          <Box title={tt("Database")}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{tt("Table")}</TableHead>
                    <TableHead className="is-num">{tt("Rows")}</TableHead>
                    <TableHead className="is-num">{tt("Size")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {d.db.tables.map((x) => (
                    <TableRow key={x.name}>
                      <TableCell>
                        <code>{'flxg_' + x.name}</code>
                      </TableCell>
                      <TableCell className="is-num">{num(x.rows)}</TableCell>
                      <TableCell className="is-num">{x.size === null ? '—' : bytes(x.size)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                {d.db.total !== null && (
                  <TableFooter>
                    <TableRow>
                      <TableCell>{tt("Total")}</TableCell>
                      <TableCell />
                      <TableCell className="is-num">{bytes(d.db.total)}</TableCell>
                    </TableRow>
                  </TableFooter>
                )}
              </Table>
          </Box>
          <Box title={tt("AI usage")}>
            {d.ai ? (
              <Facts
                rows={[
                  [tt("Month"), d.ai.month],
                  [tt("Requests"), num(d.ai.calls)],
                  [tt("Tokens"), num(d.ai.tokens)],
                  [tt("Cost (OpenRouter)"), '$' + (d.ai.cost || 0).toFixed(4)],
                ]}
              />
            ) : (
              <p className="flxg-muted">{tt("No usage this month.")}</p>
            )}
          </Box>
        </div>
      </>
    );
  })();
  return (
    <>
      {Top({
        title: <Crumb t={tt("Usage dashboard")} />,
        extra: (
          <Button type="button" variant="outline" size="sm" onClick={load}>
            {tt("Refresh")}
          </Button>
        ),
      })}
      <Page wide>{body}</Page>
    </>
  );
}

/* ---------------- Ayarlar (yönetici) ---------------- */
/** Ortak sistem kontrolü ekranı; bu sayfanın kendisine giden işlem bağlantısı gösterilmez. */
function Checks({ checks, refresh }: { checks: NonNullable<FlxgSettings['checks']>; refresh: () => void }) {
  const [at] = useState(() => new Date().toLocaleTimeString(flxgLocale(), { hour: '2-digit', minute: '2-digit' }));
  return (
    <SystemChecks
      lang={flxgLocale()}
      checkedAt={at}
      onRecheck={refresh}
      checks={checks.map((x) => {
        const own = !x.action_url || x.action_url.includes('page=flx-tasks-ayarlar');
        return { id: x.id, source: x.source ?? '', group: x.group ?? '', groupLabel: x.group ?? '', label: x.label, status: x.status, message: x.message, actionUrl: own ? null : x.action_url, actionLabel: own ? null : x.action_label || tt("Open") };
      })}
    />
  );
}

type ModelPicker = { attach: (el: HTMLInputElement) => void };
type FlxAIChat = { mount: (el: HTMLElement, o: Record<string, unknown>) => { destroy: () => void; focus: () => void } };

function SettingsForm({ d, reload }: { d: FlxgSettings; reload: (r: FlxgSettings) => void }) {
  const c = useYtg();
  const { e, ui } = c;
  const s = d.settings as Record<string, unknown> & FlxgSettings['settings'];
  const vals = useRef<Record<string, unknown>>({}).current;
  const [dirty, setDirty] = useState(false);
  useEffect(() => (dirty ? guardNavigation() : undefined), [dirty]);
  const put = (key: string, v: unknown) => ((vals[key] = v), setDirty(true));
  const [busy, setBusy] = useState(false);
  const modelRef = useRef<HTMLInputElement>(null);
  const { load: loadPicker } = useWpGlobal<ModelPicker>('FLXAIModelPicker');
  useEffect(() => {
    if (s.ai_hub) void loadPicker().then((picker) => modelRef.current && picker?.attach(modelRef.current));
  }, [s.ai_hub, loadPicker]);
  const roleChecks = (key: 'roles_use' | 'roles_create' | 'ai_roles', label: string) => (
    <Field group layout="row" label={label}>
      <div className="flxg-checks">
        {d.roles.map((r) => (
          <Toggle
            key={r.key}
            initial={(s[key] ?? []).includes(r.key) || r.key === 'administrator'}
            disabled={r.key === 'administrator'}
            onPick={(on) => {
              const arr = ((vals[key] as string[] | undefined) ?? s[key] ?? []).filter((x) => x !== r.key);
              put(key, on ? [...arr, r.key] : arr);
            }}
          >
            {r.name}
          </Toggle>
        ))}
      </div>
    </Field>
  );
  const sw = (key: string, label: string, help?: string) => (
    <Toggle switch initial={!!s[key]} onPick={(on) => put(key, on ? 1 : 0)} note={help}>
      {label}
    </Toggle>
  );
  const numIn = (key: string, label: string, min: number, max: number, help?: string, step?: string) => (
    <Field layout="row" label={label} help={help}>
      <Input type="number" min={min} max={max} step={step} defaultValue={String(s[key] ?? '')} onChange={(ev) => put(key, +ev.target.value)} />
    </Field>
  );
  const str = (k: string) => (typeof s[k] === 'string' ? (s[k] as string) : '');
  return (
    <>
      <Box title={tt("Access")} note={tt("Choose which WordPress roles can use Tasks. Administrators always see all projects.")}>
        {roleChecks('roles_use', tt("Can use Tasks"))}
        {roleChecks('roles_create', tt("Can create projects, folders and lists"))}
        {roleChecks('ai_roles', tt("Can use AI"))}
      </Box>
      <Box title={tt("Notifications and updates")}>
        {numIn('poll_interval', tt("Live update interval (seconds)"), 15, 600, tt("An open tab sends a single lightweight request at this interval; a background tab sends none. Increase it if the server is busy (default 45)."))}
        {sw('email_notify', tt("Email notifications"), tt("Emails are sent for assignments, mentions and upcoming due dates. People can turn them off in their profile."))}
      </Box>
      <Box title={tt("Files")}>
        {numIn('max_upload_mb', tt("Single file limit (MB)"), 1, 512, tt("If the server's PHP limit is lower, that limit applies."))}
        {sw('yt_preview', tt("Preview image for YouTube links"), tt("A YouTube link on its own line in a document shows as a card with the video thumbnail. The thumbnail is loaded from YouTube; when off, the link stays plain text."))}
      </Box>
      <Box title={tt("AI")}>
        {s.ai_ready ? (
          <p className="flxg-muted">
            {tt("Keys, spending limit and reports come from the Flux AI & MCP plugin. Leave the model empty to use the Flux AI default.")}{' '}
            <a href={str('ai_hub_url')}>{tt("Flux AI settings")}</a>
          </p>
        ) : (
          <Alert variant="warning">
            <Ic n="alert" s={16} />
            <AlertDescription>{s.ai_hub ? tt("AI is off: a key or model is missing in Flux AI.") : tt("AI is off: the Flux AI & MCP plugin is not installed. The assistant and quick actions work through Flux AI.")}</AlertDescription>
            <AlertAction>
              <Button asChild variant="outline" size="sm">
                <a href={str('ai_hub_url')}>{s.ai_hub ? tt("Flux AI settings") : tt("Plugins")}</a>
              </Button>
            </AlertAction>
          </Alert>
        )}
        {!!s.ai_hub && (
          <Field layout="row" label={tt("Model (optional)")}>
            <Input
              ref={modelRef}
              data-flxai-model=""
              type="text"
              defaultValue={str('ai_model')}
              placeholder={str('ai_model_eff') ? tt("Flux AI default: {m}", { m: str('ai_model_eff') }) : tt("Flux AI default")}
              onChange={(ev) => put('ai_model', ev.target.value.trim())}
            />
          </Field>
        )}
        {numIn('ai_temperature', tt("Creativity (temperature)"), 0, 1.5, undefined, '0.1')}
        <Field layout="row" label={tt("Organization notes (the assistant knows this on every request)")}>
          <Textarea
            rows={4}
            defaultValue={str('ai_instructions')}
            placeholder={tt("E.g. Association Istanbul branch. Add the \"Event\" tag to event tasks. Write dates as day.month.year.")}
            onChange={(ev) => put('ai_instructions', ev.target.value)}
          />
        </Field>
        {d.usage && <p className="flxg-muted">{tt("This month: {c} requests, {t} tokens, ${m}", { c: num(d.usage.calls), t: num(d.usage.tokens), m: (d.usage.cost || 0).toFixed(4) })}</p>}
      </Box>
      <Box title={tt("Data")}>
        {sw('delete_data', tt("Also delete all task data when the plugin is deleted"), tt("When off, deleting the plugin leaves your data untouched."))}
      </Box>
      <SaveBar
        label={tt("Save")}
        busy={busy}
        dirty={dirty}
        dirtyLabel={tt("Unsaved changes")}
        onSave={() => {
          setBusy(true);
          e.api.saveSettings(vals).then(
            (r) => {
              setBusy(false);
              setDirty(false);
              ui.toast(tt("Settings saved"));
              e.S.config.poll = Math.max(15, r.settings.poll_interval);
              e.api.boot().then((b) => e.applyStructure(b), () => {});
              reload(r);
            },
            (er) => (setBusy(false), ui.fail(er)),
          );
        }}
      />
    </>
  );
}

export function SettingsPage({ Top }: { Top: Top }) {
  const { e } = useYtg();
  const [d, setD] = useState<FlxgSettings | null>(null);
  const [err, setErr] = useState('');
  const [ver, setVer] = useState(0);
  const load = () => {
    setD(null);
    e.api.settings().then(setD, (x: unknown) => setErr(x instanceof Error ? x.message : String(x)));
  };
  useEffect(load, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      {Top({ title: <Crumb t={tt("Settings")} /> })}
      <Page>
        {err ? (
          <Fail text={err} />
        ) : !d ? (
          <Skel rows={5} />
        ) : (
          <>
            {!!d.checks?.length && <Checks checks={d.checks} refresh={load} />}
            <SettingsForm key={ver} d={d} reload={(r) => (setD(r), setVer((v) => v + 1))} />
          </>
        )}
      </Page>
    </>
  );
}

/* ---------------- Profil ---------------- */
export function ProfilePage({ Top }: { Top: Top }) {
  const c = useYtg();
  const host = useHost();
  const { e, ui } = c;
  const S = e.S;
  const mode = useThemeMode();
  const [, force] = useState(0);
  const cfg = S.config as typeof S.config & { emailOn?: boolean; aiMcpUrl?: string };
  const hasNotif = typeof window !== 'undefined' && 'Notification' in window;
  return (
    <>
      {Top({ title: <Crumb t={tt("Profile")} /> })}
      <Page>
        <Card>
          <CardContent className="flxg-box">
            <div className="flxg-profile-head">
              <Avatar u={S.me} size={48} />
              <div>
                <b>{S.me?.name}</b>
                <span className="flxg-muted">{tt("Your profile photo and name come from your WordPress profile.")}</span>
              </div>
            </div>
            <Field group layout="row" label={tt("Theme")}>
              <Segmented
                aria-label={tt("Theme")}
                value={mode}
                onValueChange={themeMode.set}
                options={[
                  { value: 'auto', label: tt("System") },
                  { value: 'light', label: tt("Light") },
                  { value: 'dark', label: tt("Dark") },
                ]}
              />
            </Field>
            {cfg.emailOn && (
              <Toggle
                switch
                initial={!!S.me?.email}
                onPick={(on) => {
                  if (S.me) S.me.email = on;
                  e.api.me({ email: on }).then(() => ui.toast(tt("Saved")), ui.fail);
                }}
                note={tt("Get emails when you are assigned, mentioned, or a due date approaches.")}
              >
                {tt("Email notifications")}
              </Toggle>
            )}
            {hasNotif && (
              <Check
                switch
                checked={store.get('desktop') === '1' && Notification.permission === 'granted'}
                onChange={(on) => {
                  if (on)
                    void Notification.requestPermission().then((p) => {
                      store.set('desktop', p === 'granted' ? '1' : null);
                      if (p !== 'granted') ui.toast(tt("The browser did not allow it."), { error: true });
                      force((n) => n + 1);
                    });
                  else {
                    store.set('desktop', null);
                    force((n) => n + 1);
                  }
                }}
                note={tt("While the Tasks tab is open, new notifications also arrive as browser notifications.")}
              >
                {tt("Desktop notifications")}
              </Check>
            )}
          </CardContent>
        </Card>
        <Box title={tt("MCP")}>
          {cfg.aiMcpUrl ? (
            <p className="flxg-muted">
              {tt("Flux Tasks tools are available through Flux AI & MCP.")} <a href={cfg.aiMcpUrl}>{tt("Flux AI & MCP")}</a>
            </p>
          ) : (
            <p className="flxg-muted">{tt("Flux Tasks tools require Flux AI & MCP.")}</p>
          )}
        </Box>
      </Page>
    </>
  );
}

/* ---------------- Yapay zekâ asistanı (sayfa geneli) ---------------- */
type AiMsg = { role: 'user' | 'assistant'; content: string; actions?: FlxgAiAction[] };
const aiState = {
  read(): AiMsg[] {
    try {
      return JSON.parse(sessionStorage.getItem('flxg-ai') ?? '[]') as AiMsg[];
    } catch {
      return [];
    }
  },
  save(m: AiMsg[]) {
    try {
      sessionStorage.setItem('flxg-ai', JSON.stringify(m.slice(-30)));
    } catch {
      /* yok */
    }
  },
};
const aiLabel = (a: FlxgAiAction) => {
  const map: Record<string, string> = {
    create_task: tt("Task created"), update_task: tt("Task updated"), add_comment: tt("Comment added"), delete_task: tt("Task deleted"),
    create_list: tt("List created"), edit_doc_page: tt("Document page edited"), create_doc: tt("Document created"), create_doc_page: tt("Page added to document"),
  };
  return (map[a.tool] ?? a.tool) + (a.task ? ' #' + a.task : '') + (a.title ? ': ' + a.title : '') + (a.error ? ' – ' + a.error : '');
};
const PLACEHOLDER = () => tt("What do you want to do? e.g. \"Show tasks in this list due tomorrow\" or \"Open a poster task for Ayşe due Friday\"");

/** Flux AI'ın ortak sohbeti (WP'de flx-ai betiği yüklüyse): dosya/PDF, araç adımları, onay kartları. */
function AiEmbed({ close, dark }: { close: () => void; dark: boolean }) {
  const { e, ui } = useYtg();
  const box = useRef<HTMLDivElement>(null);
  const chat = useRef<{ destroy: () => void; focus: () => void } | null>(null);
  const [url, setUrl] = useState('');
  const darkRef = useRef(dark);
  darkRef.current = dark;
  const { load: loadChat } = useWpGlobal<FlxAIChat>('FlxAIChat');
  const thread = (fresh: boolean) =>
    Promise.all([e.api.aiThread(fresh), loadChat()]).then(([r, ai]) => {
      chat.current?.destroy();
      if (!box.current || !ai) return;
      box.current.textContent = '';
      chat.current = ai.mount(box.current, {
        chat: r.chat,
        head: false,
        placeholder: PLACEHOLDER(),
        emptyText: tt("Hi! What should we do with your tasks? You can also attach meeting notes or a PDF and say \"create tasks from this\"."),
        dark: () => darkRef.current,
        themeEl: box.current.closest('.flxg') ?? undefined,
      });
      setUrl(r.url ?? '');
      setTimeout(() => chat.current?.focus(), 50);
    }, ui.fail);
  useEffect(() => {
    void thread(false);
    return () => chat.current?.destroy();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <aside className="flxg-ai is-embed">
      <header className="flxg-ai-head">
        <Ic n="sparkle" s={18} />
        <b>{tt("AI assistant")}</b>
        <span className="flxg-grow" />
        <Button type="button" variant="ghost" size="icon-sm" aria-label={tt("New chat")} title={tt("New chat")} onClick={() => void thread(true)}>
          <Ic n="plus" s={16} />
        </Button>
        {url && (
          <Button asChild variant="ghost" size="icon-sm">
            <a aria-label={tt("Open full screen")} href={url} target="_blank" rel="noopener noreferrer" title={tt("Open full screen")}>
              <Ic n="external" s={16} />
            </a>
          </Button>
        )}
        <Button type="button" variant="ghost" size="icon-sm" aria-label={tt("Close")} title={tt("Close")} onClick={close}>
          <Ic n="x" s={18} />
        </Button>
      </header>
      <div className="flxg-ai-embed" ref={box} />
    </aside>
  );
}

function AiSimple({ close, ctx }: { close: () => void; ctx: { task?: number; page?: { id: number; title: string } | null } }) {
  const { e, ui } = useYtg();
  const S = e.S;
  const [msgs, setMsgs] = useState<AiMsg[]>(aiState.read);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState('');
  const [taskCtx, setTaskCtx] = useState(ctx.task ?? S.openTask ?? 0);
  const [pageCtx, setPageCtx] = useState(ctx.page ?? null);
  const log = useRef<HTMLDivElement>(null);
  const ta = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [msgs, busy]);
  useEffect(() => void setTimeout(() => ta.current?.focus(), 50), []);
  const put = (m: AiMsg[]) => (aiState.save(m), setMsgs(m));
  const send = () => {
    const t = text.trim();
    if (!t || busy) return;
    const next: AiMsg[] = [...msgs, { role: 'user', content: t }];
    put(next);
    setText('');
    setBusy(true);
    const list = S.scope?.type === 'list' ? S.scope.id : 0;
    e.api.aiChat({ messages: next.map((m) => ({ role: m.role, content: m.content })), context: { list_id: list, task_id: taskCtx, doc_page: pageCtx?.id ?? 0 } }).then(
      (r) => {
        setBusy(false);
        put([...next, { role: 'assistant', content: r.reply || '…', actions: r.actions ?? [] }]);
        if (r.actions?.length) {
          // Asistanın dokunduğu görevler filtreye uymasa da ekranda kalsın.
          for (const a of r.actions) if (a.ok && a.task && a.tool !== 'delete_task') e.keepTask(a.task);
          void e.reloadTasks();
          e.emit('task-remote');
          if (r.actions.some((a) => a.ok && a.doc)) e.emit('doc-remote');
        }
      },
      (er: unknown) => {
        setBusy(false);
        put([...next, { role: 'assistant', content: '⚠️ ' + (er instanceof Error ? er.message : String(er)) }]);
      },
    );
  };
  const listCtx = S.scope?.type === 'list' ? e.list(S.scope.id) : null;
  const go = (a: FlxgAiAction) => (a.task ? e.openTask(a.task) : a.doc ? void e.go({ page: 'doc', id: a.doc, pg: a.page ?? 0 }) : undefined);
  return (
    <aside className="flxg-ai">
      <header className="flxg-ai-head">
        <Ic n="sparkle" s={18} />
        <b>{tt("AI assistant")}</b>
        <span className="flxg-grow" />
        <Button type="button" variant="ghost" size="icon-sm" aria-label={tt("Clear chat")} title={tt("Clear chat")} onClick={() => put([])}>
          <Ic n="trash" s={16} />
        </Button>
        <Button type="button" variant="ghost" size="icon-sm" aria-label={tt("Close")} title={tt("Close")} onClick={close}>
          <Ic n="x" s={18} />
        </Button>
      </header>
      <div className="flxg-ai-log" ref={log}>
        {!msgs.length && (
          <div className="flxg-ai-hello">
            <Ic n="sparkle" s={28} />
            <b>{tt("Hi! What shall we do with your tasks?")}</b>
            <div className="flxg-ai-sugs">
              {[tt("List my overdue tasks assigned to me"), tt("Add 3 tasks to this list: …"), tt("Summarize this week")].map((s) => (
                <Button key={s} type="button" variant="outline" size="sm" onClick={() => (setText(s), ta.current?.focus())}>
                  {s}
                </Button>
              ))}
            </div>
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={'flxg-ai-msg is-' + m.role}>
            {m.role === 'assistant' ? (
              <div
                className="flxg-prose"
                onClick={(ev) => {
                  const a = (ev.target as HTMLElement).closest('a');
                  const m = /^#\/task\/(\d+)$/.exec(a?.getAttribute('href') ?? '');
                  if (m) {
                    ev.preventDefault();
                    e.openTask(+m[1]!);
                  } else openSanitizedLink(ev);
                }}
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(richText(m.content, S.users, S.me?.id ?? 0).replace(/#(\d+)/g, '<a href="#/task/$1">#$1</a>')) }}
              />
            ) : (
              <div>{m.content}</div>
            )}
            {!!m.actions?.length && (
              <div className="flxg-ai-actions">
                {m.actions.map((a, j) =>
                  a.task || a.doc ? (
                    <Button key={j} type="button" variant={a.ok ? 'outline' : 'destructive'} size="xs" onClick={() => go(a)}>
                      <Ic n={a.ok ? 'check' : 'x'} s={12} />
                      {aiLabel(a)}
                    </Button>
                  ) : (
                    <Badge key={j} size="xl" variant={a.ok ? 'outline' : 'destructive-light'}>
                      <Ic n={a.ok ? 'check' : 'x'} s={12} />
                      {aiLabel(a)}
                    </Badge>
                  ),
                )}
              </div>
            )}
          </div>
        ))}
        {busy && (
          <div className="flxg-ai-msg is-assistant">
            <Progress aria-label={tt("AI is thinking…")} />
          </div>
        )}
      </div>
      <div className="flxg-ai-foot">
        <div className="flxg-ai-ctx">
          {listCtx && (
            <Badge size="xl" variant="outline">
              <span className="flxg-dot" style={{ background: listCtx.color }} />
              {listCtx.name}
            </Badge>
          )}
          {!!taskCtx && (
            <Badge size="xl" variant="outline">
              {'#' + taskCtx}
              <Button type="button" variant="ghost" size="icon-xs" aria-label={tt("Remove")} onClick={() => setTaskCtx(0)}>
                <Ic n="x" s={12} />
              </Button>
            </Badge>
          )}
          {pageCtx && (
            <Badge size="xl" variant="outline">
              <Ic n="doc" s={12} />
              {pageCtx.title || tt("Untitled")}
              <Button type="button" variant="ghost" size="icon-xs" aria-label={tt("Remove")} onClick={() => setPageCtx(null)}>
                <Ic n="x" s={12} />
              </Button>
            </Badge>
          )}
        </div>
        <div className="flxg-composer">
          <Textarea
            ref={ta}
            className="flxg-composer-input"
            rows={2}
            value={text}
            aria-label={PLACEHOLDER()}
            placeholder={PLACEHOLDER()}
            onChange={(ev) => setText(ev.target.value)}
            onKeyDown={(ev) => {
              if (ev.key === 'Enter' && !ev.shiftKey) {
                ev.preventDefault();
                send();
              }
            }}
          />
          <div className="flxg-composer-bar">
            <span className="flxg-muted flxg-hint">{tt("The assistant adds and changes tasks with your permissions.")}</span>
            <span className="flxg-grow" />
            <Button type="button" size="sm" onClick={send}>
              <Ic n="send" s={14} />
              {tt("Send")}
            </Button>
          </div>
        </div>
      </div>
    </aside>
  );
}

/* Panel durumu: açık/kapalı + bağlam (görev, doküman sayfası). */
type AiOpen = { task?: number; page?: { id: number; title: string } | null; n: number } | null;
let aiOpen: AiOpen = null;
const aiSubs = new Set<() => void>();
export function openAI(ctx: { task?: number; page?: { id: number; title: string } | null } = {}) {
  aiOpen = aiOpen && !ctx.task && !ctx.page ? null : { ...ctx, n: (aiOpen?.n ?? 0) + 1 };
  aiSubs.forEach((f) => f());
}
const closeAI = () => ((aiOpen = null), aiSubs.forEach((f) => f()));
export function AiPanel({ embed, dark }: { embed: boolean; dark: boolean }) {
  const st = useSyncExternalStore(
    (f) => (aiSubs.add(f), () => void aiSubs.delete(f)),
    () => aiOpen,
    () => aiOpen,
  );
  const chat = useWpGlobal<FlxAIChat>('FlxAIChat');
  if (!st) return null;
  return embed && chat.can ? <AiEmbed key={st.n} close={closeAI} dark={dark} /> : <AiSimple key={st.n} close={closeAI} ctx={st} />;
}
