// Users › Two-step verification (Flux Admin's Roles module): the administrator's policy. Which methods people may use,
// which roles must use it, who is protected, and the reset for someone who lost their phone. Setting up one's own
// account is another page (selfUrl). Only what changed is sent, and only with Save; Reset runs at once.
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Mail, MessageCircle, MessageSquareText, RotateCcw, ShieldCheck, Smartphone, Users as UsersIcon, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { createGraphQLClient } from '@fluxwp/graphql';
import { FlxGraphQLProvider, flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxSecurityScreen, FlxTwoFactorReset, FlxTwoFactorSave } from '@fluxwp/graphql/operations';
import type { FlxSecurityScreenQuery, FlxTwoFactorSaveInput } from '@fluxwp/graphql/types';
import { Avatar, Check, DataTable, Empty, ListFilters, Loading, Screen, listPerPage, textKey, type DataTableColumn } from '@fluxwp/ui';
import { Badge, Button, Field, Progress, SaveBar, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { Callout, ConfirmDialog, NoticeBar, Section, useLeaveGuard, type PanelNotice } from '../panelParts';
import { translator } from './i18n';
import './roles.css';

type Policy = NonNullable<FlxSecurityScreenQuery['flxTwoFactor']>;
type Person = Policy['people'][number];
type Answer = { settings: Policy | null; errors: ReadonlyArray<{ message: string }> } | null | undefined;

interface Draft {
  enabled: boolean;
  customers: boolean;
  remind: boolean;
  graceDays: number;
  trustedDays: number;
  methods: string[];
  requiredRoles: string[];
}

const TABLE_ID = 'flxr-security';
const GRACE_DAYS = [0, 1, 3, 7, 14, 30];
const TRUSTED_DAYS = [0, 7, 30, 90];
const ICONS: Record<string, LucideIcon> = { totp: Smartphone, email: Mail, sms: MessageSquareText, whatsapp: MessageCircle };

const savedOf = (d: Policy): Draft => ({
  enabled: d.enabled,
  customers: d.customers,
  remind: d.remind,
  graceDays: d.graceDays,
  trustedDays: d.trustedDays,
  methods: d.methods.filter((m) => m.enabled).map((m) => m.key),
  requiredRoles: d.roles.filter((r) => r.required).map((r) => r.key),
});
const same = (a: Draft[keyof Draft], b: Draft[keyof Draft]) => (Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((x) => b.includes(x)) : a === b);
/** The edited fields that differ from what is saved. */
const changesOf = (edit: Partial<Draft>, saved: Draft): FlxTwoFactorSaveInput =>
  Object.fromEntries((Object.entries(edit) as [keyof Draft, Draft[keyof Draft]][]).filter(([k, v]) => !same(v, saved[k])));
const flip = (list: string[], key: string, on: boolean) => (on ? [...list.filter((k) => k !== key), key] : list.filter((k) => k !== key));

export function SecurityScreen() {
  const host = useHost();
  const client = useMemo(() => createGraphQLClient({ api: host.client }), [host.client]);
  return (
    <FlxGraphQLProvider client={client} scope={host.scope}>
      <Security />
    </FlxGraphQLProvider>
  );
}

function Security() {
  const host = useHost();
  const { i18n } = useTranslation();
  const lang = i18n.language;
  const { t, tn } = useMemo(() => translator(lang), [lang]);
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxSecurityScreen, {});
  const [edit, setEdit] = useState<Partial<Draft>>({});
  const [notice, setNotice] = useState<PanelNotice | null>(null);
  const [ask, setAsk] = useState<Person | null>(null);
  const [onlyOff, setOnlyOff] = useState(false);
  const list = useRef<HTMLDivElement>(null);

  const d = q.data?.flxTwoFactor;
  const changes = d ? changesOf(edit, savedOf(d)) : {};
  const dirty = Object.keys(changes).length > 0;
  useLeaveGuard(dirty);

  const fail = (text?: string) => setNotice({ kind: 'error', text: text || t('The action could not be completed.') });
  const done = (r: Answer, text: string): boolean => {
    if (!r || r.errors.length) {
      fail(r?.errors.map((e) => e.message).join(' '));
      return false;
    }
    if (r.settings) qc.setQueryData<FlxSecurityScreenQuery>(flxQueryKey(scope, FlxSecurityScreen, {}), { flxTwoFactor: r.settings });
    else void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxSecurityScreen) });
    setNotice({ kind: 'success', text });
    window.scrollTo?.({ top: 0, behavior: 'smooth' });
    return true;
  };
  const save = useFlxMutation(FlxTwoFactorSave, {
    onSuccess: (r) => {
      if (done(r.flxTwoFactorSave, t('Saved.'))) setEdit({});
    },
    onError: (e) => fail(e.message),
  });
  const reset = useFlxMutation(FlxTwoFactorReset, {
    onSuccess: (r) => void done(r.flxTwoFactorReset, t('Two-step verification was reset. The person can set it up again.')),
    onError: (e) => fail(e.message),
  });

  if (q.isLoading) return <Loading />;
  if (!d)
    return (
      <div className="flxpp-app flx-reui">
        <Callout kind="error">{q.error?.message || t('The action could not be completed.')}</Callout>
      </div>
    );

  const draft: Draft = { ...savedOf(d), ...edit };
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setEdit((o) => ({ ...o, [key]: value }));
  const num = (n: number) => n.toLocaleString(lang);
  const days = (n: number) => tn('%s day', '%s days', n, num(n));
  /** The app opens the site's pages itself. */
  const link = (url: string) => ({
    href: url,
    ...(host.mode === 'app' && {
      onClick: (e: { preventDefault: () => void }) => {
        e.preventDefault();
        host.openUrl(url);
      },
    }),
  });

  const total = d.peopleTotal;
  const off = d.people.filter((p) => !p.methods.length).length; // The list holds at most 200 people, unprotected first.
  const covered = d.peopleProtected;
  // A method without its connection cannot send anything, so it does not count.
  const noMethod = draft.enabled && !d.methods.some((m) => m.available && draft.methods.includes(m.key));

  return (
    <Screen
      className="flxpp-app flxr-security flx-reui"
      width="md"
      icon={host.appIcon}
      title={t('Two-step verification')}
      subtitle={t('After the password, people confirm the sign-in with a second step. A stolen password alone does not open an account.')}
      notice={<NoticeBar notice={notice} onClose={() => setNotice(null)} closeLabel={t('Close')} />}
    >
      {!d.selfProtected && (
        <Callout>
          <div className="flxpp-row is-between">
            <span>{t('Your own account is not protected yet')}</span>
            <Button asChild size="sm">
              <a {...link(d.selfUrl)}>{t('Protect my account')}</a>
            </Button>
          </div>
        </Callout>
      )}

      <form
        className="flxpp-stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (dirty && !noMethod) save.mutate({ input: changes });
        }}
      >
        <Section>
          <Head
            level={2}
            icon={ShieldCheck}
            on={draft.enabled}
            title={t('Two-step verification')}
            text={draft.enabled ? t('People can protect their accounts, and required roles must.') : t('Off: everyone signs in with only their password.')}
          >
            <Check switch checked={draft.enabled} onChange={(v) => set('enabled', v)} aria-label={t('Two-step verification')} />
          </Head>
          {total > 0 && (
            <div className="flxr-share">
              <Progress value={covered} max={total} tone={off ? 'default' : 'success'} aria-label={t('Protected people')} />
              <div className="flxpp-row is-between">
                <span>{tn('%1$s of %2$s person with panel access is protected', '%1$s of %2$s people with panel access are protected', total, num(covered), num(total))}</span>
                {off > 0 && (
                  <Button
                    type="button"
                    variant="link"
                    size={null}
                    onClick={() => {
                      setOnlyOff(true);
                      list.current?.scrollIntoView({ behavior: 'smooth' });
                    }}
                  >
                    {t('Show who is not protected')}
                  </Button>
                )}
              </div>
            </div>
          )}
        </Section>

        <div className="flxr-lead">
          <h2 className="flxpp-sub">{t('Methods')}</h2>
          <p className="flxpp-note">{t('Each person chooses from the methods that are on.')}</p>
        </div>
        <div className="flxr-methods" role="group" aria-label={t('Methods')}>
          {d.methods.map((m) => {
            const on = m.available && draft.methods.includes(m.key);
            return (
              <Section key={m.key}>
                <Head
                  level={3}
                  icon={ICONS[m.key] ?? ShieldCheck}
                  on={on}
                  title={m.label}
                  badge={m.key === 'totp' && <Badge variant="success-light">{t('Recommended')}</Badge>}
                  text={m.description}
                >
                  <Check switch checked={on} disabled={!m.available} onChange={(v) => set('methods', flip(draft.methods, m.key, v))} aria-label={m.label} />
                </Head>
                {!m.available && (m.hint || m.setupUrl) && (
                  <div className="flxr-missing flxpp-row is-between">
                    {m.hint && <span className="flxpp-note is-grow">{m.hint}</span>}
                    {m.setupUrl && (
                      <Button asChild variant="outline" size="sm">
                        <a {...link(m.setupUrl)}>{t('Connect')}</a>
                      </Button>
                    )}
                  </div>
                )}
              </Section>
            );
          })}
        </div>
        {noMethod && <Callout kind="error">{t('Keep at least one method on, or turn two-step verification off.')}</Callout>}

        <Section title={t('Who must use it')}>
          <p className="flxpp-note">{t('Everyone else may turn it on for their own account.')}</p>
          <ul className="flxpp-list">
            {d.roles.map((r) => {
              const required = draft.requiredRoles.includes(r.key);
              return (
                <li key={r.key}>
                  <div className="is-main">
                    <strong>{r.label}</strong>
                    <span className="flxpp-note">
                      {r.people > 0 ? tn('%1$s of %2$s person protected', '%1$s of %2$s people protected', r.people, num(r.protected), num(r.people)) : t('Nobody has this role')}
                    </span>
                  </div>
                  <span className="flxr-need" aria-hidden="true">
                    {required ? t('Required') : t('Optional')}
                  </span>
                  <Check switch checked={required} onChange={(v) => set('requiredRoles', flip(draft.requiredRoles, r.key, v))} aria-label={t('Required for %s', r.label)} />
                </li>
              );
            })}
          </ul>
          <Field
            layout="row"
            id="flxr-grace"
            label={t('Time to set it up')}
            help={t('When this time ends, a person in a required role is taken to the setup page after signing in and cannot continue without it.')}
          >
            <SelectField className="flxpp-medium" value={draft.graceDays} onValueChange={(v) => set('graceDays', Number(v))}>
              {GRACE_DAYS.map((n) => (
                <SelectOption key={n} value={n}>
                  {n ? days(n) : t('Right away')}
                </SelectOption>
              ))}
            </SelectField>
          </Field>
        </Section>

        <Section title={t('More settings')}>
          <Field
            layout="row"
            id="flxr-trusted"
            label={t('Trusted devices')}
            help={t('A person can tick "Don\'t ask on this device" and is not asked again on it for this long.')}
          >
            <SelectField className="flxpp-medium" value={draft.trustedDays} onValueChange={(v) => set('trustedDays', Number(v))}>
              {TRUSTED_DAYS.map((n) => (
                <SelectOption key={n} value={n}>
                  {n ? days(n) : t('Off, ask every time')}
                </SelectOption>
              ))}
            </SelectField>
          </Field>
          <Field layout="row" label={t('Customers')} group>
            <Check
              switch
              checked={draft.customers}
              onChange={(v) => set('customers', v)}
              note={d.customersProtected > 0 && tn('%s customer turned it on', '%s customers turned it on', d.customersProtected, num(d.customersProtected))}
            >
              {t('Customers can turn it on in My account')}
            </Check>
          </Field>
          <Field layout="row" label={t('Weekly reminder')} group>
            <Check switch checked={draft.remind} onChange={(v) => set('remind', v)}>
              {t('Remind people without it once a week in the panel')}
            </Check>
          </Field>
        </Section>
        <SaveBar label={t('Save')} busy={save.isPending} dirty={dirty} disabled={noMethod} dirtyLabel={t('Unsaved changes')} resetLabel={t('Cancel')} onReset={() => setEdit({})} />
      </form>

      <div ref={list} className="flxr-people">
        <People people={d.people} off={off} onlyOff={onlyOff} onOnlyOff={setOnlyOff} busy={reset.isPending} link={link} onReset={setAsk} />
      </div>

      {ask && (
        <ConfirmDialog
          confirm={{
            title: t('Reset two-step verification for %s?', ask.name),
            text: t('Use this when they lost their phone. Their methods, backup codes and trusted devices are removed, and they sign in with only their password until they set it up again.'),
            action: t('Reset'),
            run: () => {
              reset.mutate({ input: { userId: ask.databaseId } });
              setAsk(null);
            },
          }}
          onClose={() => setAsk(null)}
          cancelLabel={t('Cancel')}
        />
      )}
    </Screen>
  );
}

/** Top of a card: the icon (in the accent colour while it is on), name, one line of text and the switch. */
function Head({ level, icon: Icon, on, title, badge, text, children }: { level: 2 | 3; icon: LucideIcon; on: boolean; title: string; badge?: ReactNode; text: string; children: ReactNode }) {
  return (
    <div className="flxr-card">
      <span className="flxr-card__icon" data-on={on || undefined}>
        <Icon aria-hidden="true" />
      </span>
      <div className="flxr-card__text">
        <div className="flxpp-row">
          <strong role="heading" aria-level={level}>
            {title}
          </strong>
          {badge}
        </div>
        <p className="flxpp-note">{text}</p>
      </div>
      {children}
    </div>
  );
}

/** Everyone with panel access. The server sends the whole list, so search and pages work in the browser. */
function People({ people, off, onlyOff, onOnlyOff, busy, link, onReset }: {
  people: Policy['people'];
  off: number;
  onlyOff: boolean;
  onOnlyOff: (v: boolean) => void;
  busy: boolean;
  link: (url: string) => { href: string };
  onReset: (p: Person) => void;
}) {
  const { i18n } = useTranslation();
  const lang = i18n.language;
  const { t } = useMemo(() => translator(lang), [lang]);
  const [typed, setTyped] = useState('');
  const [page, setPage] = useState(1);
  const [per, setPer] = useState(() => listPerPage(TABLE_ID, 20));
  const term = textKey(typed.trim(), lang);
  const found = people.filter((p) => (!onlyOff || !p.methods.length) && (!term || textKey([p.name, p.email, p.roleLabel].join(' '), lang).includes(term)));
  // A shorter list (a filter, a reset) can leave the page number behind.
  const at = Math.min(page, Math.max(1, Math.ceil(found.length / per)));

  const columns: DataTableColumn<Person>[] = [
    {
      id: 'name',
      label: t('Name'),
      render: (p) => (
        <div className="flxr-person">
          <Avatar name={p.name} size={34} />
          <div>
            <span className="flxpp-row">
              <a {...link(p.editUrl)}>{p.name}</a>
              {p.isSelf && <Badge variant="outline">{t('You')}</Badge>}
            </span>
            <span className="flxpp-note">{p.email}</span>
          </div>
        </div>
      ),
    },
    { id: 'role', label: t('Role'), render: (p) => p.roleLabel || <span className="flxpp-note">{t('No role')}</span> },
    { id: 'status', label: t('Status'), render: (p) => <Status p={p} /> },
    {
      id: 'actions',
      label: t('Actions'),
      locked: true,
      className: 'flxr-end',
      render: (p) =>
        p.canReset && p.methods.length > 0 ? (
          <Button type="button" variant="outline" size="sm" disabled={busy} aria-label={t('Reset') + ' · ' + p.name} onClick={() => onReset(p)}>
            <RotateCcw aria-hidden="true" />
            {t('Reset')}
          </Button>
        ) : null,
    },
  ];
  const chip = (value: boolean, label: string, count: number) => (
    <Button
      type="button"
      size="sm"
      variant={onlyOff === value ? 'secondary' : 'ghost'}
      aria-pressed={onlyOff === value}
      onClick={() => {
        onOnlyOff(value);
        setPage(1);
      }}
    >
      {label}
      <Badge variant={onlyOff === value ? 'default' : 'outline'} size="sm" radius="full">
        {count.toLocaleString(lang)}
      </Badge>
    </Button>
  );

  return (
    <DataTable<Person>
      id={TABLE_ID}
      label={t('People with panel access')}
      locale={lang}
      header={<h2 className="flxpp-sub">{t('People with panel access')}</h2>}
      rows={found.slice((at - 1) * per, at * per)}
      rowId={(p) => String(p.databaseId)}
      columns={columns}
      pagination={{ total: found.length, page: at, per, onPage: setPage, onPer: setPer }}
      searchActive={!!term}
      filtersActive={onlyOff}
      status={found.length ? null : <Empty icon={<UsersIcon size={28} aria-hidden="true" />} title={onlyOff && !term ? t('Everyone is protected.') : t('Nobody matches.')} />}
      toolbar={({ search, filters }) => (
        <ListFilters
          id={TABLE_ID}
          locale={lang}
          chips={
            filters && (
              <div className="flxpp-row flxr-chips" role="group" aria-label={t('Status')}>
                {chip(false, t('All'), people.length)}
                {chip(true, t('Not protected'), off)}
              </div>
            )
          }
          search={
            search && {
              label: t('Search'),
              value: typed,
              onChange: (v) => {
                setTyped(v);
                setPage(1);
              },
              onSubmit: () => undefined,
              ...(typed && { onClear: () => setTyped('') }),
            }
          }
        />
      )}
    />
  );
}

/** The methods that are on, or Off with the day it has to be set up by. */
function Status({ p }: { p: Person }) {
  const { i18n } = useTranslation();
  const { t } = useMemo(() => translator(i18n.language), [i18n.language]);
  if (p.methods.length)
    return (
      <span className="flxr-state">
        {p.methods.map((m) => (
          <Badge key={m} variant="success-light">
            {m}
          </Badge>
        ))}
      </span>
    );
  const due = p.dueAt ? new Date(p.dueAt) : null;
  return (
    <span className="flxr-state">
      <Badge variant={p.required ? 'warning-light' : 'secondary'}>{t('Off')}</Badge>
      {due && !Number.isNaN(due.getTime()) && (
        <span className="flxpp-note">
          {due.getTime() > Date.now() ? t('Set up by %s', new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium' }).format(due)) : t('Must set it up at the next sign-in')}
        </span>
      )}
    </span>
  );
}
