import { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { FlxMailTemplateFragment } from '@fluxwp/graphql/types';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxMailPreview, FlxMailTemplate, FlxMailTemplateReset, FlxMailTemplateUpdate, FlxMailTemplates, FlxMailTestSend } from '@fluxwp/graphql/operations';
import { Check, Loading, WpEditor } from '@fluxwp/ui';
import { Button, Field, Input, SaveBar, SelectField, SelectOption, Stat, StatGroup } from '@fluxwp/ui/reui';
import { Lock } from 'lucide-react';
import { useHost } from '../host';
import { ConfirmDialog, EmptyBox, Section, StatusBadge, useLeaveGuard } from '../parts';
import { errorText, LoadError, payloadError, useMail } from './common';
import { Preview, type Device } from './Preview';

type Row = FlxMailTemplateFragment;

export function TemplatesPage({ editKey, onEdit }: { editKey: string | null; onEdit: (key: string | null) => void }) {
  const { t, go, lang } = useMail();
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const list = useFlxQuery(FlxMailTemplates, { search: q || undefined, first: 50 });
  useEffect(() => {
    const timer = window.setTimeout(() => setQ(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  if (editKey) return <Editor templateKey={editKey} onBack={() => onEdit(null)} />;
  if (list.isLoading) return <Loading />;
  if (list.isError) return <LoadError error={list.error} retry={() => void list.refetch()} />;
  const stats = list.data?.flxMailLogStats;
  const nodes = list.data?.flxMailTemplates.nodes ?? [];
  const groups: { name: string; rows: Row[] }[] = [];
  for (const row of nodes) {
    const name = row.group || t('Other');
    const g = groups.find((x) => x.name === name);
    if (g) g.rows.push(row);
    else groups.push({ name, rows: [row] });
  }

  const local = (stats?.senderEmail ?? '').split('@')[0] ?? '';
  return (
    <>
      {stats ? (
        <StatGroup>
          <Stat label={t('sent (7 days)')} value={stats.sent.toLocaleString(lang)} onClick={() => go('logs', { status: 'sent' })} />
          <Stat label={t('failed')} value={stats.failed.toLocaleString(lang)} tone={stats.failed ? 'danger' : 'default'} onClick={() => go('logs', { status: 'failed' })} />
          <Stat label={t('not sent because disabled')} value={stats.blocked.toLocaleString(lang)} onClick={() => go('logs', { status: 'blocked' })} />
          <Stat
            className="flxmail-sender"
            label={t('Sender')}
            value={stats.senderName}
            note={
              <>
                {stats.senderEmail}
                <br />
                {stats.method}
              </>
            }
            onClick={() => go('settings')}
          />
        </StatGroup>
      ) : null}
      <Input type="search" className="flxmail-search" value={search} placeholder={t('Search emails…')} aria-label={t('Search emails')} onChange={(e) => setSearch(e.target.value)} />
      {groups.length ? null : <EmptyBox title={t('No emails found')} />}
      {groups.map((g) => (
        <Section
          key={g.name}
          title={
            <>
              {g.name} <StatusBadge>{g.rows.length.toLocaleString(lang)}</StatusBadge>
            </>
          }
        >
          <ul className="flxmail-list">
            {g.rows.map((row) => (
              <TemplateRow key={row.key} row={row} onEdit={onEdit} local={local} />
            ))}
          </ul>
        </Section>
      ))}
      {list.data?.flxMailTemplates.pageInfo.hasNextPage ? <p className="flxpt-muted">{t('Showing the first 50. Narrow the search to see the rest.')}</p> : null}
      <p className="flxpt-muted">{t('When a plugin not in the list sends an email for the first time, it is added here automatically.')}</p>
    </>
  );
}

function TemplateRow({ row, onEdit, local }: { row: Row; onEdit: (key: string | null) => void; local: string }) {
  const { t, toast } = useMail();
  const host = useHost();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const toggle = useFlxMutation(FlxMailTemplateUpdate);
  const woo = row.kind === 'WOOCOMMERCE';
  const noreply = row.sender === 'NOREPLY';
  const open = () => (woo && row.wooUrl ? host.openUrl(row.wooUrl) : onEdit(row.key));
  const setEnabled = (enabled: boolean) =>
    void toggle
      .mutateAsync({ input: { key: row.key, enabled, toggleOnly: true } })
      .then((r) => {
        const err = payloadError(r.flxMailTemplateUpdate?.errors);
        if (err) toast(err, 'error');
        else void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxMailTemplates) });
      })
      .catch((err) => toast(errorText(err, t('Something went wrong.')), 'error'));
  return (
    <li className="flxmail-row" aria-busy={toggle.isPending}>
      <div className="flxmail-row__toggle">
        {row.canDisable ? (
          <Check switch checked={row.enabled} disabled={toggle.isPending} aria-label={t('%s enabled').replace('%s', row.label)} onChange={setEnabled} />
        ) : (
          <span role="img" title={t('Cannot be disabled')} aria-label={t('Cannot be disabled')}>
            <Lock size={16} aria-hidden="true" />
          </span>
        )}
      </div>
      <div className="flxpt-cell">
        <Button variant="link" size={null} type="button" className="flxpt-link" onClick={open}>
          {row.label}
        </Button>
        {row.description ? <span className="flxpt-muted">{row.description}</span> : null}
      </div>
      <div className="flxpt-row">
        {row.audience ? <StatusBadge>{row.audience}</StatusBadge> : null}
        <StatusBadge tone={noreply ? undefined : 'ok'}>{noreply ? 'no-reply' : local + '@'}</StatusBadge>
        {row.enabled ? null : <StatusBadge tone="warn">{t('Disabled')}</StatusBadge>}
      </div>
      <Button variant="outline" size="sm" type="button" onClick={open}>
        {woo && row.wooUrl ? t('Edit in WooCommerce') : row.editable ? t('Edit') : t('Settings')}
      </Button>
    </li>
  );
}

/** The editor rewrites the markup it is given (paragraphs, line breaks): that alone is not a change. */
const bare = (html: string): string => html.replace(/<\/?p[^>]*>|<br\s*\/?>|&nbsp;|\s+/g, '');

function Editor({ templateKey, onBack }: { templateKey: string; onBack: () => void }) {
  const { t, toast } = useMail();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxMailTemplate, { key: templateKey });
  const save = useFlxMutation(FlxMailTemplateUpdate);
  const reset = useFlxMutation(FlxMailTemplateReset);
  const test = useFlxMutation(FlxMailTestSend);
  const preview = useFlxMutation(FlxMailPreview);
  const row = q.data?.flxMailTemplate ?? null;
  const [subject, setSubject] = useState('');
  const [heading, setHeading] = useState('');
  const [body, setBody] = useState('');
  const [buttonText, setButtonText] = useState('');
  const [buttonUrl, setButtonUrl] = useState('');
  const [sender, setSender] = useState<'INFO' | 'NOREPLY'>('INFO');
  const [enabled, setEnabled] = useState(true);
  const [wrap, setWrap] = useState(false);
  const [device, setDevice] = useState<Device>('desktop');
  const [html, setHtml] = useState('');
  const [subjectLine, setSubjectLine] = useState('');
  const [ready, setReady] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const applyRow = (tpl: Row) => {
    setSubject(tpl.subject ?? '');
    setHeading(tpl.heading ?? '');
    setBody(tpl.body ?? '');
    setButtonText(tpl.buttonText ?? '');
    setButtonUrl(tpl.buttonUrl ?? '');
    setSender(tpl.sender);
    setEnabled(tpl.enabled);
    setWrap(!!tpl.wrap);
    setReady(tpl.key);
  };

  useEffect(() => {
    if (!row || ready === row.key) return;
    applyRow(row);
  }, [row, ready]);

  const sig = useMemo(() => [subject, heading, body, buttonText, buttonUrl, sender, wrap].join('\n'), [subject, heading, body, buttonText, buttonUrl, sender, wrap]);
  useEffect(() => {
    if (!row?.editable || ready !== row.key) return;
    const timer = window.setTimeout(
      () => {
        void preview
          .mutateAsync({ input: { key: row.key, subject, heading, body, buttonText, buttonUrl, sender } })
          .then((r) => {
            const p = r.flxMailPreview?.preview;
            const src = p?.html ?? '';
            setHtml(src);
            setSubjectLine(p?.subject ?? '');
          })
          .catch(() => undefined);
      },
      html ? 450 : 0,
    );
    return () => window.clearTimeout(timer);
  }, [sig, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  const dirty =
    !!row &&
    ready === row.key &&
    (enabled !== row.enabled ||
      sender !== row.sender ||
      wrap !== !!row.wrap ||
      subject !== (row.subject ?? '') ||
      heading !== (row.heading ?? '') ||
      bare(body) !== bare(row.body ?? '') ||
      buttonText !== (row.buttonText ?? '') ||
      buttonUrl !== (row.buttonUrl ?? ''));
  useLeaveGuard(dirty);

  if (q.isLoading) return <Loading />;
  if (q.isError && !row) return <LoadError error={q.error} retry={() => void q.refetch()} />;
  if (!row)
    return (
      <>
        <EmptyBox title={t('No emails found')} />
        <div className="flxpt-row">
          <Button variant="outline" type="button" onClick={onBack}>
            {t('All emails')}
          </Button>
        </div>
      </>
    );

  const insert = (token: string) => {
    const ed = (window as unknown as { tinymce?: { get: (id: string) => { insertContent: (s: string) => void } | null } }).tinymce?.get('flxi_body');
    if (ed) ed.insertContent(token);
    else setBody((b) => b + token);
  };
  const persist = async () => {
    const r = await save.mutateAsync({
      input: { key: row.key, enabled, sender, wrap, subject, heading, body, buttonText, buttonUrl },
    });
    const err = payloadError(r.flxMailTemplateUpdate?.errors);
    if (err) toast(err, 'error');
    else {
      toast(t('Saved'));
      const tpl = r.flxMailTemplateUpdate?.template;
      if (tpl) applyRow(tpl);
      else setReady('');
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxMailTemplate, { key: row.key }) });
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxMailTemplates) });
    }
  };

  const sendTest = () =>
    void test
      .mutateAsync({ input: { key: row.key } })
      .then((r) => toast(payloadError(r.flxMailTestSend?.errors) || (r.flxMailTestSend?.ok ? t('Sent') : r.flxMailTestSend?.error || t('Could not send.')), r.flxMailTestSend?.ok ? 'ok' : 'error'))
      .catch((e) => toast(errorText(e, t('Something went wrong.')), 'error'));
  const restore = () =>
    void reset
      .mutateAsync({ input: { key: row.key } })
      .then((r) => {
        const err = payloadError(r.flxMailTemplateReset?.errors);
        if (err) {
          toast(err, 'error');
          return;
        }
        const tpl = r.flxMailTemplateReset?.template;
        if (tpl) applyRow(tpl);
        else setReady('');
        void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxMailTemplate, { key: row.key }) });
        void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxMailTemplates) });
        toast(t('Default content restored.'));
        setConfirmReset(false);
      })
      .catch((e) => toast(errorText(e, t('Something went wrong.')), 'error'));

  return (
    <>
      <div className={row.editable ? 'flxmail-split' : 'flxmail-narrow'}>
        <Section>
          {row.description ? <p className="flxpt-muted">{row.description}</p> : null}
          {row.lastSubject ? <p className="flxpt-muted">{t('Last subject: {s}', { s: row.lastSubject })}</p> : null}
          {row.canDisable ? (
            <Check switch checked={enabled} onChange={setEnabled}>
              {t('Send this email')}
            </Check>
          ) : (
            <div className="flxpt-row">
              <StatusBadge>
                <Lock aria-hidden="true" /> {t('Always sent')}
              </StatusBadge>
            </div>
          )}
          <Field label={t('Send from')}>
            <SelectField value={sender} onValueChange={(next) => setSender(next === 'NOREPLY' ? 'NOREPLY' : 'INFO')}>
              <SelectOption value="INFO">{row.senderInfo}</SelectOption>
              <SelectOption value="NOREPLY">
                {row.senderNoreply} · {t('no reply expected')}
              </SelectOption>
            </SelectField>
          </Field>
          {row.editable ? (
            <>
              <Field label={t('Subject')}>
                <Input type="text" value={subject} onChange={(e) => setSubject(e.target.value)} />
              </Field>
              <Field label={t('Heading')} help={t('The large heading inside the email.')}>
                <Input type="text" value={heading} onChange={(e) => setHeading(e.target.value)} />
              </Field>
              <Field group label={t('Content')}>
                <WpEditor id="flxi_body" value={body} onChange={setBody} label={t('Content')} />
              </Field>
              <div className="flxpt-fields">
                <Field label={t('Button text')} help={t('If empty, the button is not shown.')}>
                  <Input type="text" value={buttonText} onChange={(e) => setButtonText(e.target.value)} />
                </Field>
                <Field label={t('Button link')}>
                  <Input type="text" value={buttonUrl} onChange={(e) => setButtonUrl(e.target.value)} />
                </Field>
              </div>
              {row.vars?.length ? (
                <Field group label={t('Variables (click to insert at the cursor)')}>
                  <div className="flxpt-row">
                    {row.vars.map((v) => (
                      <Button variant="secondary" size="xs" key={v.name} type="button" title={v.description} onClick={() => insert('{' + v.name + '}')}>
                        {'{' + v.name + '}'}
                      </Button>
                    ))}
                  </div>
                </Field>
              ) : null}
            </>
          ) : (
            <Check switch checked={wrap} onChange={setWrap}>
              {t('Wrap in branded template (logo, organization details). HTML emails with their own design are left untouched.')}
            </Check>
          )}
          <SaveBar
            label={t('Save')}
            busyLabel={t('Saving…')}
            busy={save.isPending}
            dirty={dirty}
            dirtyLabel={t('Unsaved changes')}
            onSave={() => void persist().catch((e) => toast(errorText(e, t('Something went wrong.')), 'error'))}
          >
            {row.editable ? (
              <>
                <Button variant="outline" type="button" disabled={test.isPending} onClick={sendTest}>
                  {t('Send me a test')}
                </Button>
                <Button variant="ghost" type="button" onClick={() => setConfirmReset(true)}>
                  {t('Reset to default')}
                </Button>
              </>
            ) : null}
          </SaveBar>
        </Section>
        {row.editable ? (
          <div className="flxmail-split__side">
            <Preview
              head={
                <>
                  <span className="flxpt-muted">{t('Subject:')}</span> <strong>{subjectLine}</strong>
                </>
              }
              html={html}
              device={device}
              onDevice={setDevice}
              pdf={() => ({ key: row.key, subject, heading, body, buttonText, buttonUrl, sender })}
              note={t('Sample values are used in the preview.')}
            />
          </div>
        ) : null}
      </div>
      {confirmReset ? (
        <ConfirmDialog
          title={t('Reset to default')}
          text={t('Reset content to default?')}
          cancel={t('Cancel')}
          action={t('Reset to default')}
          busy={reset.isPending}
          onConfirm={restore}
          onClose={() => setConfirmReset(false)}
        />
      ) : null}
    </>
  );
}
