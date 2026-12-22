// Flux AI › Skills: the list, the edit screen (SKILL.md, Files, Tests), import and the brand kit. Everything goes
// over the flxAiSkill* and flxAiBrand* operations.
import { useQueryClient } from '@tanstack/react-query';
import { Download, Plus } from 'lucide-react';
import { useState } from 'react';
import {
  FlxAiSkill,
  FlxAiSkillDelete,
  FlxAiSkillEvalsSave,
  FlxAiSkillFile,
  FlxAiSkillFileDelete,
  FlxAiSkillFileSave,
  FlxAiSkillFileUpload,
  FlxAiSkillSave,
  FlxAiSkills,
  FlxAiSkillsSettings,
  FlxAiSkillTestRun,
  FlxAiSkillToggle,
} from '@fluxwp/graphql/operations';
import type { FlxAiSkillDetailFieldsFragment, FlxAiSkillFieldsFragment } from '@fluxwp/graphql/types';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { Check, Loading, PageActions } from '@fluxwp/ui';
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  DropdownMenuItem,
  Field,
  Input,
  SaveBar,
  SelectField,
  SelectOption,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from '@fluxwp/ui/reui';
import { BackLink, ConfirmDialog, Failed, Lead, NoticeBar, RowMenu, Section, errText, firstError, useAi, useLeaveGuard, type Notice } from './common';
import { Brand, ImportSkills } from './SkillsExtra';

type Skill = FlxAiSkillFieldsFragment;
type Detail = FlxAiSkillDetailFieldsFragment;
type View = { kind: 'list' } | { kind: 'edit'; slug: string | null; tab: string } | { kind: 'file'; slug: string; path: string } | { kind: 'import' } | { kind: 'brand' };

export function toBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

export function Skills() {
  const [view, setView] = useState<View>({ kind: 'list' });
  const back = () => setView({ kind: 'list' });
  if (view.kind === 'brand') return <Brand onBack={back} />;
  if (view.kind === 'import') return <ImportSkills onBack={back} onDone={back} />;
  if (view.kind === 'edit') return <SkillEditor slug={view.slug} tab={view.tab} go={setView} />;
  if (view.kind === 'file') return <FileEditor slug={view.slug} path={view.path} go={setView} />;
  return <SkillList go={setView} />;
}

function SkillList({ go }: { go: (v: View) => void }) {
  const { t, tn, num } = useAi();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const [notice, setNotice] = useState<Notice | null>(null);
  const [asking, setAsking] = useState<Skill | null>(null);
  const q = useFlxQuery(FlxAiSkills, {});
  const key = flxQueryKey(scope, FlxAiSkills, {});
  const refresh = () => qc.invalidateQueries({ queryKey: key });
  const fail = (e: unknown) => setNotice({ kind: 'error', text: errText(e, t('The action could not be completed.')) });
  const toggle = useFlxMutation(FlxAiSkillToggle, {
    onSuccess: (r) => {
      const e = firstError(r.flxAiSkillToggle?.errors);
      if (e) setNotice({ kind: 'error', text: e.text });
      refresh();
    },
    onError: fail,
  });
  const del = useFlxMutation(FlxAiSkillDelete, {
    onSuccess: (r) => {
      const e = firstError(r.flxAiSkillDelete?.errors);
      setNotice(e ? { kind: 'error', text: e.text } : { kind: 'success', text: asking?.bundled ? t('Skill reset to the version its plugin ships.') : t('Skill deleted.') });
      setAsking(null);
      refresh();
    },
    onError: fail,
  });
  const restrict = useFlxMutation(FlxAiSkillsSettings, { onSuccess: refresh, onError: fail });

  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <Failed error={q.error} />;
  const o = q.data.flxAiSkills;
  const site = t('This site');
  const groups = new Map<string, Skill[]>();
  for (const s of o.skills) {
    const g = s.bundled ? s.source : site;
    groups.set(g, [...(groups.get(g) ?? []), s]);
  }
  const rank = (k: string) => (k === site ? 0 : k === 'Flux AI & MCP' ? 1 : 2);
  const names = [...groups.keys()].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  const busy = toggle.isPending || del.isPending;

  return (
    <>
      <NoticeBar notice={notice} onClose={() => setNotice(null)} t={t} />
      <Lead text={t('Instruction folders the assistant follows, in the open Agent Skills format (the same SKILL.md folders Claude uses). Chats and scheduled tasks use them by name; edit a skill once and every task that uses it follows the new version.')} />
      <PageActions>
        <Button type="button" variant="outline" onClick={() => go({ kind: 'brand' })}>
          {t('Brand kit')}
        </Button>
        <Button type="button" variant="outline" onClick={() => go({ kind: 'import' })}>
          {t('Import')}
        </Button>
        <Button type="button" onClick={() => go({ kind: 'edit', slug: null, tab: '' })}>
          <Plus aria-hidden="true" /> {t('New skill')}
        </Button>
      </PageActions>
      {names.map((g) => (
        <section key={g} className="flxai-stack" aria-label={g}>
          {names.length > 1 && (
            <h2 className="flxai-subhead">
              {g} <span className="flxai-note">{num(groups.get(g)?.length ?? 0)}</span>
            </h2>
          )}
          <div className="flxai-skills">
            {groups.get(g)?.map((s) => (
              <Card key={s.slug} size="sm">
                <CardHeader>
                  <CardTitle role="heading" aria-level={3}>
                    {s.name}
                  </CardTitle>
                  <CardAction>
                    <Check switch checked={s.status === 'active'} disabled={busy} aria-label={t('Active') + ' · ' + s.name} onChange={() => toggle.mutate({ input: { slug: s.slug } })} />
                  </CardAction>
                </CardHeader>
                <CardContent className="flxai-skill">
                  <code>/{s.slug}</code>
                  <p className="flxai-clamp3">{s.description}</p>
                  <div className="flxai-row">
                    {s.bundled ? <Badge variant="secondary">{s.source}</Badge> : <Badge variant="success-light">{t('This site')}</Badge>}
                    {s.status !== 'active' && <Badge variant="secondary">{t('Off')}</Badge>}
                    {s.bundled && s.changed && <Badge variant="warning-light">{t('Edited')}</Badge>}
                    {s.hasScripts && <Badge variant="warning-light">{t('Scripts')}</Badge>}
                    <span className="flxai-note">{t('v%s', String(s.version))}</span>
                    {s.fileCount > 0 && <span className="flxai-note">{tn('%s file', '%s files', s.fileCount, num(s.fileCount))}</span>}
                    {s.tasks > 0 && <span className="flxai-note">{t('Tasks: %s', num(s.tasks))}</span>}
                  </div>
                </CardContent>
                <CardFooter className="flxai-row">
                  <Button type="button" variant="outline" size="sm" onClick={() => go({ kind: 'edit', slug: s.slug, tab: '' })}>
                    {t('Edit')}
                  </Button>
                  <Button asChild variant="ghost" size="sm">
                    <a href={s.exportUrl}>
                      <Download aria-hidden="true" /> {t('Export')}
                    </a>
                  </Button>
                  {(!s.bundled || s.changed || s.saved) && (
                    <RowMenu name={s.name} disabled={busy}>
                      <DropdownMenuItem variant={s.bundled ? 'default' : 'destructive'} onSelect={() => setAsking(s)}>
                        {s.bundled ? t('Reset') : t('Delete')}
                      </DropdownMenuItem>
                    </RowMenu>
                  )}
                </CardFooter>
              </Card>
            ))}
          </div>
        </section>
      ))}
      <Section>
        <Check checked={o.restrict} disabled={restrict.isPending} onChange={(v) => restrict.mutate({ input: { restrict: v } })}>
          {t('When a message uses a skill, offer only the tools in its allowed-tools list')}
        </Check>
        <p className="flxai-note">{t('Tip: start a chat message with /name to use a skill, e.g. "/gunluk-brifing only donations"; several work together ("/a /b …"). Ask "/skill-olusturucu" to write and test a new one. Plugins can ship ready skill folders with the flxai_skills filter.')}</p>
      </Section>
      {asking && (
        <ConfirmDialog
          title={asking.bundled ? t('Reset') : t('Delete')}
          text={asking.bundled ? t('Reset "%s" to the version its plugin ships? Your changes are lost.', asking.name) : t('Delete the skill "%s"? Tasks that use it will run without it.', asking.name)}
          action={asking.bundled ? t('Reset') : t('Delete')}
          busy={del.isPending}
          onConfirm={() => del.mutate({ input: { slug: asking.slug } })}
          onClose={() => setAsking(null)}
        />
      )}
    </>
  );
}

const Problem = ({ text }: { text: string }) => (
  <Alert variant="destructive">
    <AlertDescription>{text}</AlertDescription>
  </Alert>
);

const Saved = ({ text }: { text: string }) => (
  <Alert variant="success" role="status">
    <AlertDescription>{text}</AlertDescription>
  </Alert>
);

function SkillEditor({ slug, tab, go }: { slug: string | null; tab: string; go: (v: View) => void }) {
  const { t } = useAi();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxAiSkill, { slug: slug ?? '' }, { enabled: !!slug });
  const refresh = () => qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxAiSkill, { slug: slug ?? '' }) });
  if (slug && q.isLoading) return <Loading />;
  const d = q.data?.flxAiSkill ?? null;
  if (slug && !d) return <Failed error={{ message: q.error?.message || t('Skill not found.') }} />;
  const form = (
    <SkillForm
      d={d}
      onSaved={(s) => {
        refresh();
        go({ kind: 'edit', slug: s, tab: '' });
      }}
      onCancel={() => go({ kind: 'list' })}
    />
  );
  return (
    <>
      <BackLink label={t('Skills')} onClick={() => go({ kind: 'list' })} />
      {d && slug ? (
        <Tabs className="flxai-stack" value={tab || 'skill'} onValueChange={(k) => go({ kind: 'edit', slug, tab: k === 'skill' ? '' : k })}>
          <TabsList variant="line" aria-label={d.skill.name}>
            <TabsTrigger value="skill">{t('SKILL.md')}</TabsTrigger>
            <TabsTrigger value="files">{t('Files')}</TabsTrigger>
            <TabsTrigger value="tests">{t('Tests')}</TabsTrigger>
          </TabsList>
          <TabsContent value="skill">{form}</TabsContent>
          <TabsContent value="files">
            <FilesTab d={d} go={go} refresh={refresh} />
          </TabsContent>
          <TabsContent value="tests" className="flxai-stack">
            <TestsTab d={d} refresh={refresh} />
          </TabsContent>
        </Tabs>
      ) : (
        form
      )}
    </>
  );
}

function SkillForm({ d, onSaved, onCancel }: { d: Detail | null; onSaved: (slug: string) => void; onCancel: () => void }) {
  const { t, num } = useAi();
  const [err, setErr] = useState<{ text: string; field?: string } | null>(null);
  const [ok, setOk] = useState(false);
  const s = d?.skill;
  const [saved, setSaved] = useState(() => ({
    name: s?.name ?? '',
    slug: s?.slug ?? '',
    description: s?.description ?? '',
    body: d?.body ?? '',
    tools: (d?.tools ?? []).join(' '),
    example: d?.example ?? '',
    license: d?.license ?? '',
    compatibility: d?.compatibility ?? '',
    active: !s || s.status === 'active',
  }));
  const [f, setF] = useState(saved);
  const dirty = JSON.stringify(f) !== JSON.stringify(saved);
  useLeaveGuard(dirty);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => {
    setOk(false);
    setF((x) => ({ ...x, [k]: v }));
  };
  const save = useFlxMutation(FlxAiSkillSave, {
    onSuccess: (r) => {
      const p = r.flxAiSkillSave;
      const e = firstError(p?.errors);
      setErr(e);
      if (!e && p?.skill) {
        setOk(true);
        setSaved(f);
        onSaved(p.skill.skill.slug);
      }
    },
    onError: (e) => setErr({ text: errText(e, t('The action could not be completed.')) }),
  });
  const bad = /[<>]/.test(f.description) || f.description.length > 1024;
  const submit = () =>
    save.mutate({
      input: {
        current: s?.slug ?? null,
        slug: f.slug,
        name: f.name,
        description: f.description,
        body: f.body,
        tools: f.tools.split(/\s+/).filter(Boolean),
        example: f.example,
        license: f.license,
        compatibility: f.compatibility,
        active: f.active,
      },
    });
  const e = (field: string) => (err?.field === field ? err.text : undefined);
  return (
    <form
      noValidate
      onSubmit={(x) => {
        x.preventDefault();
        submit();
      }}
    >
      <Section title={s ? t('Edit skill') : t('New skill')}>
        {err && !err.field && <Problem text={err.text} />}
        {ok && <Saved text={t('Saved.')} />}
        {s?.bundled && <p className="flxai-note">{t('This skill comes with %s. Your edits are kept on this site; "Reset" brings back the original.', s.source)}</p>}
        <Field layout="row" label={t('Title')} error={e('name')}>
          <Input value={f.name} maxLength={190} placeholder={t('Donor review')} onChange={(x) => set('name', x.target.value)} />
        </Field>
        <Field layout="row" label={t('Name')} error={e('slug')} help={t('The skill folder name: lowercase letters, numbers and dashes, up to 64; cannot contain "claude" or "anthropic". Used in chat as /name. Left empty, it is made from the title.')}>
          <Input className="flxai-mono" value={f.slug} maxLength={64} placeholder="bagisci-incelemesi" readOnly={!!s?.bundled} onChange={(x) => set('slug', x.target.value)} />
        </Field>
        <Field
          layout="row"
          label={t('Description')}
          error={e('description')}
          help={
            <>
              <span className={bad ? 'flxai-err' : undefined}>{t('%s / 1024', num(f.description.length))}</span> · {t('What it does and when to use it, with the words users actually say (e.g. "Use when the user asks for a donor review or loyal donors"). The assistant picks skills by this. Up to 1024 characters, no < or >.')}
            </>
          }
        >
          <Textarea rows={3} value={f.description} maxLength={1024} aria-invalid={bad || undefined} onChange={(x) => set('description', x.target.value)} />
        </Field>
        <Field layout="row" label={t('Instructions')} error={e('body')} help={t('The SKILL.md body, Markdown. Step by step: what to look at, which tools to use, how the result should look. Put long details in references/ files (Files tab) and mention them here.')}>
          <Textarea className="flxai-mono" rows={16} value={f.body} onChange={(x) => set('body', x.target.value)} />
        </Field>
        <Field layout="row" label={t('Allowed tools')} help={t('allowed-tools: tool names separated by spaces (see Tools); a trailing * matches a prefix (flxcrm_*). A hint for the assistant; with the setting on the Skills page they also limit the tools.')}>
          <Input className="flxai-mono" list="flxai-tool-names" value={f.tools} onChange={(x) => set('tools', x.target.value)} />
        </Field>
        <datalist id="flxai-tool-names">
          {(d?.toolNames ?? []).map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
        <Field layout="row" label={t('Example output')} help={t('Saved as references/examples.md.')}>
          <Textarea className="flxai-mono" rows={6} value={f.example} onChange={(x) => set('example', x.target.value)} />
        </Field>
        <Field layout="row" label={t('License')}>
          <Input value={f.license} maxLength={200} placeholder="MIT" onChange={(x) => set('license', x.target.value)} />
        </Field>
        <Field layout="row" label={t('Compatibility')} error={e('compatibility')}>
          <Input value={f.compatibility} maxLength={500} placeholder={t('Needs Flux CRM')} onChange={(x) => set('compatibility', x.target.value)} />
        </Field>
        <Field layout="row" group label={t('Status')}>
          <Check checked={f.active} onChange={(v) => set('active', v)}>
            {t('Active')}
          </Check>
        </Field>
        <SaveBar label={t('Save')} busy={save.isPending || bad} dirty={dirty} dirtyLabel={t('Unsaved changes')}>
          <Button type="button" variant="outline" onClick={onCancel}>
            {t('Back')}
          </Button>
        </SaveBar>
      </Section>
    </form>
  );
}

function FilesTab({ d, go, refresh }: { d: Detail; go: (v: View) => void; refresh: () => void }) {
  const { t, num } = useAi();
  const [notice, setNotice] = useState<Notice | null>(null);
  const [folder, setFolder] = useState('references');
  const [asking, setAsking] = useState<string | null>(null);
  const slug = d.skill.slug;
  const done = (errors: { message: string }[] | undefined | null, ok: string) => {
    setNotice(errors?.length ? { kind: 'error', text: errors.map((x) => x.message).join(' ') } : { kind: 'success', text: ok });
    setAsking(null);
    refresh();
  };
  const fail = (e: unknown) => setNotice({ kind: 'error', text: errText(e, t('The action could not be completed.')) });
  const del = useFlxMutation(FlxAiSkillFileDelete, { onSuccess: (r) => done(r.flxAiSkillFileDelete?.errors, t('File deleted.')), onError: fail });
  const up = useFlxMutation(FlxAiSkillFileUpload, { onSuccess: (r) => done(r.flxAiSkillFileUpload?.errors, t('File saved.')), onError: fail });
  const size = (n: number) => (n < 1024 ? `${num(n)} B` : n < 1048576 ? `${num(n / 1024, 1)} KB` : `${num(n / 1048576, 1)} MB`);
  const upload = async (file: File | undefined) => {
    if (!file) return setNotice({ kind: 'error', text: t('Choose a file to upload.') });
    up.mutate({ input: { slug, folder, fileName: file.name, contentBase64: await toBase64(file) } });
  };
  return (
    <Section title={t('Skill folder')}>
      <NoticeBar notice={notice} onClose={() => setNotice(null)} t={t} />
      <p className="flxai-note">{t('references/ holds documents the assistant reads only when needed, assets/ templates and images, scripts/ code (stored, not run on this server), evals/ tests. Files are also visible in Flux Files.')}</p>
      {d.skill.bundled && !d.skill.saved && <p className="flxai-note">{t('Changing a file keeps an edited copy of this skill on the site.')}</p>}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t('File')}</TableHead>
            <TableHead>{t('Size')}</TableHead>
            <TableHead className="flxai-end">{t('Actions')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell>
              <code>SKILL.md</code>
            </TableCell>
            <TableCell>—</TableCell>
            <TableCell className="flxai-end">
              <Button type="button" variant="ghost" size="sm" onClick={() => go({ kind: 'edit', slug, tab: '' })}>
                {t('Edit')}
              </Button>
            </TableCell>
          </TableRow>
          {d.files.map((f) => (
            <TableRow key={f.path}>
              <TableCell>
                <code>{f.path}</code>
              </TableCell>
              <TableCell>{size(f.size)}</TableCell>
              <TableCell className="flxai-end">
                <Button type="button" variant="ghost" size="sm" onClick={() => go({ kind: 'file', slug, path: f.path })}>
                  {t('Open')}
                </Button>
                <Button asChild variant="ghost" size="sm">
                  <a href={f.downloadUrl}>{t('Download')}</a>
                </Button>
                <Button type="button" variant="destructive" size="sm" onClick={() => setAsking(f.path)}>
                  {t('Delete')}
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <div className="flxai-row">
        <SelectField className="flxai-short" value={folder} aria-label={t('Upload to')} onValueChange={setFolder}>
          {['references', 'assets', 'scripts', 'evals'].map((x) => (
            <SelectOption key={x} value={x}>
              {x}/
            </SelectOption>
          ))}
        </SelectField>
        <Input type="file" className="flxai-medium" disabled={up.isPending} aria-label={t('Upload to') + ' ' + folder + '/'} onChange={(e) => void upload(e.target.files?.[0])} />
        <Button type="button" variant="outline" onClick={() => go({ kind: 'file', slug, path: 'references/' })}>
          {t('New text file')}
        </Button>
      </div>
      {asking && <ConfirmDialog title={t('Delete')} text={t('Delete %s?', asking)} action={t('Delete')} busy={del.isPending} onConfirm={() => del.mutate({ input: { slug, path: asking } })} onClose={() => setAsking(null)} />}
    </Section>
  );
}

function FileEditor({ slug, path, go }: { slug: string; path: string; go: (v: View) => void }) {
  const { t, num } = useAi();
  const isNew = path === '' || path.endsWith('/');
  const q = useFlxQuery(FlxAiSkillFile, { slug, path }, { enabled: !isNew });
  const files: View = { kind: 'edit', slug, tab: 'files' };
  if (!isNew && q.isLoading) return <Loading />;
  const file = q.data?.flxAiSkillFile ?? null;
  if (!isNew && !file) return <Failed error={{ message: q.error?.message || t('The skill has no file "%s".', path) }} />;
  if (file && !file.text)
    return (
      <>
        <BackLink label={t('Files')} onClick={() => go(files)} />
        <Section title={t('%s · file', slug)}>
          <p className="flxai-note">
            {file.note} ({num(file.size)} B)
          </p>
        </Section>
      </>
    );
  return <FileForm slug={slug} path={path} isNew={isNew} initial={file?.content ?? ''} back={() => go(files)} />;
}

function FileForm({ slug, path, isNew, initial, back }: { slug: string; path: string; isNew: boolean; initial: string; back: () => void }) {
  const { t } = useAi();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const [p, setP] = useState(path);
  const [content, setContent] = useState(initial);
  const [err, setErr] = useState<string | null>(null);
  const dirty = content !== initial || p !== path;
  useLeaveGuard(dirty);
  const save = useFlxMutation(FlxAiSkillFileSave, {
    onSuccess: (r) => {
      const e = firstError(r.flxAiSkillFileSave?.errors);
      setErr(e?.text ?? null);
      if (!e) {
        void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxAiSkill, { slug }) });
        void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxAiSkillFile, { slug, path: p }) });
        back();
      }
    },
    onError: (e) => setErr(errText(e, t('The action could not be completed.'))),
  });
  return (
    <>
      <BackLink label={t('Files')} onClick={back} />
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (p && !p.endsWith('/')) save.mutate({ input: { slug, path: p, content } });
        }}
      >
        <Section title={t('%s · file', slug)}>
          {err && <Problem text={err} />}
          <Field label={t('Path')}>
            <Input className="flxai-mono" value={p} readOnly={!isNew} placeholder="references/guide.md" onChange={(e) => setP(e.target.value)} />
          </Field>
          <Field label={t('Content')}>
            <Textarea className="flxai-mono" rows={24} value={content} onChange={(e) => setContent(e.target.value)} />
          </Field>
          <SaveBar label={t('Save')} busy={save.isPending || !p || p.endsWith('/')} dirty={dirty} dirtyLabel={t('Unsaved changes')}>
            <Button type="button" variant="outline" onClick={back}>
              {t('Back')}
            </Button>
          </SaveBar>
        </Section>
      </form>
    </>
  );
}

const yes = (b: boolean) => <Badge variant={b ? 'success-light' : 'destructive-light'}>{b ? '✓' : '✕'}</Badge>;

function TestsTab({ d, refresh }: { d: Detail; refresh: () => void }) {
  const { t, num, usd } = useAi();
  const slug = d.skill.slug;
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [trig, setTrig] = useState(() => d.evals.triggers.map((x) => (x.shouldTrigger ? '+ ' : '- ') + x.query).join('\n'));
  const [cases, setCases] = useState(() => [...d.evals.cases.map((c) => ({ prompt: c.prompt, expect: c.expectations.join('\n') })), { prompt: '', expect: '' }].slice(0, 10));
  const [running, setRunning] = useState('');
  const fail = (e: unknown) => setErr(errText(e, t('The action could not be completed.')));
  const save = useFlxMutation(FlxAiSkillEvalsSave, {
    onSuccess: (r) => {
      const e = firstError(r.flxAiSkillEvalsSave?.errors);
      setErr(e?.text ?? null);
      setSaved(!e);
      refresh();
    },
    onError: fail,
  });
  const run = useFlxMutation(FlxAiSkillTestRun, {
    onSuccess: (r) => {
      setErr(firstError(r.flxAiSkillTestRun?.errors)?.text ?? null);
      setRunning('');
      refresh();
    },
    onError: (e) => {
      fail(e);
      setRunning('');
    },
  });
  const triggers = trig
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => ({ query: l.replace(/^[+-]\s*/, '').trim(), shouldTrigger: !l.startsWith('-') }));
  const submit = () =>
    save.mutate({
      input: {
        slug,
        triggers,
        cases: cases.filter((c) => c.prompt.trim()).map((c) => ({ prompt: c.prompt, expectations: c.expect.split(/\r?\n/).map((x) => x.trim()).filter(Boolean) })),
      },
    });
  const go = (kind: string, id = '') => {
    setRunning(kind + id);
    run.mutate({ input: { slug, kind, id } });
  };
  const r = d.results;
  const side = (label: string, s: Detail['results']['functional'][number]['with']) => (
    <div className="flxai-stack">
      <h4>
        {label} · {t('%1$s/%2$s checks', num(s.passed), num(s.total))}
      </h4>
      <p className="flxai-note">{t('%1$s in · %2$s out tokens · %3$s · %4$s s', num(s.in), num(s.out), usd(s.cost), num(s.ms / 1000, 1))}</p>
      <pre className="flxai-pre">{s.output}</pre>
    </div>
  );
  const edit = (i: number, v: Partial<(typeof cases)[number]>) => {
    setSaved(false);
    setCases((x) => x.map((y, j) => (j === i ? { ...y, ...v } : y)));
  };
  return (
    <>
      {err && <Problem text={err} />}
      {saved && <Saved text={t('Saved.')} />}
      <Section title={t('Trigger test')}>
        <p className="flxai-note">{t('Does the assistant pick this skill from its name and description alone? One prompt per line: "+" should use the skill, "-" should not. Aim for 90% or more.')}</p>
        <Textarea className="flxai-mono" rows={8} value={trig} placeholder={'+ …\n- …'} aria-label={t('Trigger test')} onChange={(e) => (setSaved(false), setTrig(e.target.value))} />
      </Section>
      <Section title={t('Functional tests')}>
        <p className="flxai-note">{t('A request and what a good answer must contain (one check per line). The test answers it with and without the skill (no tools, nothing is changed) and compares checks, tokens and cost.')}</p>
        {cases.map((c, i) => (
          <Field key={i} group label={i < d.evals.cases.length ? `#${d.evals.cases[i]?.id}` : t('New test')}>
            <Textarea rows={2} value={c.prompt} placeholder={t('Request')} aria-label={t('Request')} onChange={(e) => edit(i, { prompt: e.target.value })} />
            <Textarea className="flxai-mono" rows={3} value={c.expect} placeholder={t('Checks, one per line')} aria-label={t('Checks, one per line')} onChange={(e) => edit(i, { expect: e.target.value })} />
          </Field>
        ))}
        <div>
          <Button type="button" variant="outline" disabled={save.isPending} onClick={submit}>
            {t('Save tests')}
          </Button>
        </div>
      </Section>
      <Section title={t('Run')}>
        <p className="flxai-note">{t('Each run uses the chat model and is billed like a short chat (purpose "skill_test" in Logs).')}</p>
        <div className="flxai-row">
          <Button type="button" disabled={run.isPending || !d.evals.triggers.length} onClick={() => go('trigger')}>
            {running === 'trigger' ? t('Running…') : t('Run trigger test')}
          </Button>
          {d.evals.cases.map((c) => (
            <Button key={c.id} type="button" variant="outline" disabled={run.isPending} onClick={() => go('functional', c.id)}>
              {running === 'functional' + c.id ? t('Running…') : t('Run test #%s', c.id)}
            </Button>
          ))}
        </div>
        {!r.trigger && !r.functional.length && <p className="flxai-note">{t('No results yet.')}</p>}
        {r.trigger && (
          <>
            <h3 className="flxai-subhead">
              {t('Trigger test')} <Badge variant={r.trigger.rate >= 90 ? 'success-light' : 'warning-light'}>{t('%s% correct', num(r.trigger.rate))}</Badge>
            </h3>
            <p className="flxai-note">
              {t('%1$s of %2$s prompts · %3$s · %4$s', num(r.trigger.hits), num(r.trigger.total), usd(r.trigger.cost), r.trigger.ts.label)}
              {r.trigger.partial ? ' · ' + t('Stopped early (time limit); run again for the rest.') : ''}
            </p>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('Prompt')}</TableHead>
                  <TableHead>{t('Expected')}</TableHead>
                  <TableHead>{t('Picked skills')}</TableHead>
                  <TableHead>{t('Result')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {r.trigger.rows.map((x, i) => (
                  <TableRow key={i}>
                    <TableCell>{x.query}</TableCell>
                    <TableCell>{x.shouldTrigger ? t('Use') : t('Do not use')}</TableCell>
                    <TableCell>
                      <code>{x.picked.join(', ') || '—'}</code>
                    </TableCell>
                    <TableCell>{yes(x.triggered === x.shouldTrigger)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </>
        )}
        {r.functional.map((f) => (
          <div key={f.id} className="flxai-stack">
            <h3 className="flxai-subhead">{t('Test #%s', f.id)}</h3>
            <p className="flxai-note">
              {f.prompt} · {f.ts.label}
            </p>
            {f.checks.length > 0 && (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('Check')}</TableHead>
                    <TableHead>{t('With skill')}</TableHead>
                    <TableHead>{t('Without')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {f.checks.map((c, i) => (
                    <TableRow key={i}>
                      <TableCell>{c.text}</TableCell>
                      <TableCell>{yes(c.with)}</TableCell>
                      <TableCell>{yes(c.without)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
            {f.note && (
              <p>
                <em>{f.note}</em>
              </p>
            )}
            <div className="flxai-sides">
              {side(t('With skill'), f.with)}
              {side(t('Without'), f.without)}
            </div>
          </div>
        ))}
      </Section>
    </>
  );
}
