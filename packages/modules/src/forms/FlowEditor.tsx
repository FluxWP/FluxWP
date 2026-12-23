// Forms › Automations › one flow: a vertical editor (trigger with conditions, then steps) over
// flxFormsAutomationEditor / flxFormsAutomationSave. The flow is an open JSON document (same shape the engine
// reads); the server whitelists every field when it saves.
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Award, ChevronDown, ChevronUp, Flag, GripVertical, Mail, MonitorCheck, Plus, Send, Trash2, TriangleAlert, Webhook, Zap, type LucideIcon } from 'lucide-react';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxFormsAutomationEditor, FlxFormsAutomationSave, FlxFormsAutomations } from '@fluxwp/graphql/operations';
import { Check, Loading, usePageHead } from '@fluxwp/ui';
import {
  Button,
  Card,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Field,
  Input,
  SelectField,
  SelectGroup,
  SelectLabel,
  SelectOption,
  Textarea,
} from '@fluxwp/ui/reui';
import { ConfirmDialog, Note, useLeaveGuard } from '../parts';
import type { Translate } from './i18n';
import { FormsError, errorText, follow, payloadError, useForms } from './common';

interface FormField {
  id: string;
  label: string;
  type: string;
  options: { id: string; label: string }[];
}
interface FormInfo {
  id: number;
  title: string;
  type: string;
  currency: string;
  fields: FormField[];
  guess: Partial<Record<PersonKey, string>>;
}
interface Template {
  id: number;
  name: string;
  fields: { key: string; label: string; type: string; default: string }[];
}
interface EditorData {
  flow: Flow | null;
  forms: FormInfo[];
  templates: Template[];
  events: { id: number; name: string; date: string }[];
  providers: Record<string, { id: number; name: string }[]>;
  channels: Record<string, string>;
  certAvailable: boolean;
  saplingPrice: number;
  adminEmail: string;
}
interface VarMap {
  mode: string;
  field: string;
  value: string;
  unit_price: number;
}
export interface Action {
  id: string;
  type: ActionType;
  [k: string]: unknown;
}
interface Flow {
  id: number;
  title: string;
  enabled: boolean;
  trigger: { type: string; form_id: number };
  match: string;
  conditions: { field: string; op: string; value: string }[];
  actions: Action[];
}
type PersonKey = 'name_field' | 'surname_field' | 'phone_field' | 'email_field';

export const ACTIONS = ['create_certificate', 'send_certificate', 'show_on_thankyou', 'send_email', 'webhook'] as const;
export type ActionType = (typeof ACTIONS)[number];
const ICONS: Record<ActionType, LucideIcon> = { create_certificate: Award, send_certificate: Send, show_on_thankyou: MonitorCheck, send_email: Mail, webhook: Webhook };
const CERT: ActionType[] = ['create_certificate', 'send_certificate', 'show_on_thankyou'];
const TAGS = ['{ad_soyad}', '{fidan_sayisi}', '{sertifika_link}', '{sertifika_no}', '{amount}', '{track}', '{form_title}', '{all_fields}', '{field:ID}'];
const OPS = ['eq', 'neq', 'contains', 'gt', 'lt', 'filled', 'empty'];

export function actionLabel(type: string, t: Translate): string {
  const m: Record<string, string> = {
    create_certificate: t('Create certificate'),
    send_certificate: t('Send certificate'),
    show_on_thankyou: t('Show on thank-you screen'),
    send_email: t('Send e-mail'),
    webhook: t('Webhook'),
  };
  return m[type] ?? type;
}

function actionDesc(type: ActionType, t: Translate): string {
  const m: Record<ActionType, string> = {
    create_certificate: t('Creates a certificate from a Flux Certificates template.'),
    send_certificate: t('Sends the certificate link by e-mail, SMS or WhatsApp.'),
    show_on_thankyou: t('Shows a certificate card right after the submission.'),
    send_email: t('Sends a notification e-mail.'),
    webhook: t('POSTs the submission as JSON to a URL.'),
  };
  return m[type];
}

const s = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');
const n = (v: unknown): number => (typeof v === 'number' ? v : Number(v) || 0);
const b = (v: unknown): boolean => v === true || v === 1 || v === '1';
const uid = () => 'a' + Math.random().toString(36).slice(2, 10);

export function FlowEditor({ id }: { id: number }) {
  const { t, go } = useForms();
  const q = useFlxQuery(FlxFormsAutomationEditor, { id: Math.max(0, id) });
  const data = q.data?.flxFormsAutomationEditor as EditorData | undefined;
  if (q.isError) return <FormsError error={q.error} retry={() => void q.refetch()} />;
  if (!data) return <Loading />;
  if (!data.flow) {
    return (
      <Note
        kind="warn"
        action={
          <Button variant="outline" size="sm" type="button" onClick={() => go('automations')}>
            {t('All automations')}
          </Button>
        }
      >
        {t('Automation not found.')}
      </Note>
    );
  }
  return <Editor key={data.flow.id} data={data} initial={data.flow} />;
}

function Editor({ data, initial }: { data: EditorData; initial: Flow }) {
  const { t, go } = useForms();
  const qc = useQueryClient();
  const { scope } = useGraphQL();
  const [flow, setFlow] = useState<Flow>(() => structuredClone(initial));
  const [dirty, setDirty] = useState(false);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [deleteAt, setDeleteAt] = useState<number | null>(null);
  const [state, setState] = useState<'' | 'saving' | 'saved' | 'error'>('');
  const [stateText, setStateText] = useState('');
  const [dragFrom, setDragFrom] = useState(-1);
  const [dragOver, setDragOver] = useState(-1);
  const save = useFlxMutation(FlxFormsAutomationSave);
  usePageHead(t('Automations'));

  const form = useMemo(() => data.forms.find((f) => f.id === flow.trigger.form_id) ?? null, [data.forms, flow.trigger.form_id]);
  const currency = form?.currency || 'TRY';
  const money = (v: number) => {
    try {
      return new Intl.NumberFormat(document.documentElement.lang || undefined, { style: 'currency', currency, maximumFractionDigits: 2 }).format(v);
    } catch {
      return String(v);
    }
  };
  const edit = (fn: (f: Flow) => void) => {
    setFlow((f) => {
      const next = structuredClone(f);
      fn(next);
      return next;
    });
    setDirty(true);
    setState('');
  };
  const editAction = (i: number, fn: (a: Action) => void) =>
    edit((f) => {
      const a = f.actions[i];
      if (a) fn(a);
    });

  const submit = async () => {
    setState('saving');
    try {
      const r = (await save.mutateAsync({ input: { flow } })).flxFormsAutomationSave;
      const err = payloadError(r?.errors);
      if (err) throw new Error(err);
      const saved = r?.flow as Flow | null | undefined;
      if (saved) {
        setFlow(structuredClone(saved));
        qc.setQueryData(flxQueryKey(scope, FlxFormsAutomationEditor, { id: saved.id }), { flxFormsAutomationEditor: { ...data, flow: saved } });
        if (!flow.id) go('automations', { flow: saved.id });
      }
      setDirty(false);
      setState('saved');
      setStateText(t('Saved.'));
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxFormsAutomations) });
    } catch (e) {
      setState('error');
      setStateText(errorText(e, t('Could not save. Please try again.')));
    }
  };
  const submitRef = useRef(submit);
  submitRef.current = submit;

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        void submitRef.current();
      }
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, []);
  useLeaveGuard(dirty);

  const fieldLabel = (fid: string) => {
    if (!fid) return '—';
    for (const fm of form ? [form] : data.forms) {
      const f = fm.fields.find((x) => x.id === fid);
      if (f) return f.label;
    }
    return fid;
  };
  const tplById = (tid: unknown) => data.templates.find((x) => x.id === n(tid)) ?? null;

  const defaultsFor = (type: ActionType): Record<string, unknown> => {
    const g = form?.guess ?? {};
    switch (type) {
      case 'create_certificate': {
        const tpl = data.templates.find((x) => /fidan bağış/i.test(x.name)) ?? data.templates[0];
        const vars: Record<string, VarMap> = {};
        tpl?.fields.forEach((fl) => {
          if (fl.key === 'fidan_sayisi') vars[fl.key] = { mode: flow.trigger.type === 'payment_completed' ? 'amount_div' : 'default', field: '', value: '', unit_price: data.saplingPrice || 150 };
        });
        return { template_id: tpl ? tpl.id : 0, name_field: g.name_field ?? '', surname_field: g.surname_field ?? '', phone_field: g.phone_field ?? '', email_field: g.email_field ?? '', event_id: 0, vars };
      }
      case 'send_certificate':
        return { channels: ['whatsapp', 'email'], providers: { email: 0, sms: 0, whatsapp: 0 } };
      case 'show_on_thankyou':
        return {
          title: t('Your certificate is ready'),
          message: '',
          preview: true,
          btn_view: true,
          btn_pdf: true,
          btn_share: true,
          view_label: t('View certificate'),
          pdf_label: t('Download PDF'),
          share_label: t('Share'),
          redirect: 0,
        };
      case 'send_email':
        return { to: 'admin', to_field: g.email_field ?? '', to_custom: '', subject: '', body: '{all_fields}\n\n{sertifika_link}' };
      case 'webhook':
        return { url: '', secret: '' };
    }
  };

  const summaryOf = (a: Action): string => {
    switch (a.type) {
      case 'create_certificate': {
        const tpl = tplById(a.template_id);
        const bits = [tpl ? tpl.name : t('Choose a template')];
        const vars = (a.vars ?? {}) as Record<string, VarMap>;
        for (const [k, m] of Object.entries(vars)) {
          if (m.mode === 'amount_div') bits.push(k + ' = ' + t('Payment amount') + ' ÷ ' + money(n(m.unit_price) || 1));
          else if (m.mode === 'fixed') bits.push(k + ' = ' + m.value);
          else if (m.mode === 'field' || m.mode === 'option_qty') bits.push(k + ' ← ' + fieldLabel(m.field));
        }
        return bits.join(' · ');
      }
      case 'send_certificate':
        return ((a.channels as string[] | undefined) ?? []).map((c) => data.channels[c] ?? c).join(', ') || '—';
      case 'show_on_thankyou':
        return (s(a.title) || t('Your certificate is ready')) + (n(a.redirect) ? ' · ↗ ' + n(a.redirect) + 's' : '');
      case 'send_email':
        return a.to === 'admin' ? t('Site administrator') : a.to === 'field' ? fieldLabel(s(a.to_field)) : s(a.to_custom) || '—';
      case 'webhook':
        try {
          return a.url ? new URL(s(a.url)).host : '—';
        } catch {
          return s(a.url) || '—';
        }
    }
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= flow.actions.length || from === to) return;
    edit((f) => {
      const [a] = f.actions.splice(from, 1);
      if (a) f.actions.splice(to, 0, a);
    });
  };
  const insert = (at: number, type: ActionType) => {
    const a: Action = { id: uid(), type, ...defaultsFor(type) };
    edit((f) => {
      f.actions.splice(at, 0, a);
    });
    setOpen((o) => ({ ...o, [a.id]: true }));
  };
  const changeForm = (fid: number) =>
    edit((f) => {
      f.trigger.form_id = fid;
      const fm = data.forms.find((x) => x.id === fid);
      const g = fm?.guess ?? {};
      for (const a of f.actions) {
        if (a.type !== 'create_certificate') continue;
        for (const k of ['name_field', 'surname_field', 'phone_field', 'email_field'] as PersonKey[]) {
          const cur = s(a[k]);
          if (!cur || (fm && !fm.fields.some((x) => x.id === cur))) a[k] = g[k] ?? '';
        }
      }
    });

  const fieldPicker = (value: string, onChange: (v: string) => void, filter?: (f: FormField) => boolean, label?: string) => {
    // Cloned forms can share field IDs. Radix needs distinct values, but a flow stores only the field ID.
    const groups = (form ? [form] : data.forms).map((fm) => ({
      id: fm.id, title: fm.title, fields: filter ? fm.fields.filter(filter) : fm.fields,
    }));
    const owner = groups.find((g) => g.fields.some((f) => f.id === value));
    const selected = value ? (owner?.id ?? 0) + ':' + value : '';
    return (
      <SelectField value={selected} aria-label={label} onValueChange={(next) => onChange(next.slice(next.indexOf(':') + 1))}>
        <SelectOption value="">{t('— none —')}</SelectOption>
        {groups.map((g) => {
          if (!g.fields.length) return null;
          const options = g.fields.map((f) => (
            <SelectOption key={f.id} value={g.id + ':' + f.id}>
              {f.label + ' (' + f.type + ')'}
            </SelectOption>
          ));
          return form ? options : (
            <SelectGroup key={g.id}>
              <SelectLabel>{g.title}</SelectLabel>
              {options}
            </SelectGroup>
          );
        })}
        {value && !owner ? <SelectOption value={selected}>{value}</SelectOption> : null}
      </SelectField>
    );
  };

  const tagChips = (onTag: (tag: string) => void) => (
    <div className="flxpt-row flxfrm-tags" aria-label={t('Tags')}>
      {TAGS.map((tag) => (
        <Button variant="secondary" size="xs" key={tag} type="button" onClick={() => onTag(tag)}>
          {tag}
        </Button>
      ))}
    </div>
  );

  /* ---------- step settings ---------- */
  const settings = (a: Action, i: number): ReactNode => {
    const set = (k: string, v: unknown) => editAction(i, (x) => void (x[k] = v));
    const text = (k: string, label: string, opts?: { type?: string; placeholder?: string; note?: string }) => (
      <Field label={label} help={opts?.note}>
        <Input
          type={opts?.type ?? 'text'}
          className={opts?.type === 'number' ? 'flxfrm-num' : undefined}
          value={s(a[k])}
          placeholder={opts?.placeholder}
          onChange={(e) => set(k, opts?.type === 'number' ? (e.target.value === '' ? 0 : Number(e.target.value)) : e.target.value)}
        />
      </Field>
    );
    const area = (k: string, label: string, rows: number) => <TagArea label={label} rows={rows} value={s(a[k])} onChange={(v) => set(k, v)} chips={tagChips} />;
    const certOff = !data.certAvailable && CERT.includes(a.type) ? <Note kind="warn">{t('Flux Certificates is not active: certificate steps are disabled.')}</Note> : null;

    if (a.type === 'create_certificate') {
      const tpl = tplById(a.template_id);
      const vars = (a.vars ?? {}) as Record<string, VarMap>;
      const g = form?.guess ?? {};
      const person: [PersonKey, string, (f: FormField) => boolean][] = [
        ['name_field', t('Name field'), (f) => ['text', 'textarea', 'select', 'radio'].includes(f.type)],
        ['surname_field', t('Surname field (optional)'), (f) => f.type === 'text'],
        ['phone_field', t('Phone field'), (f) => ['mobile', 'tel', 'text', 'number'].includes(f.type)],
        ['email_field', t('E-mail field'), (f) => ['email', 'text'].includes(f.type)],
      ];
      const setVar = (key: string, patch: Partial<VarMap>) =>
        editAction(i, (x) => {
          const v = (x.vars ??= {}) as Record<string, VarMap>;
          v[key] = { ...(v[key] ?? { mode: 'default', field: '', value: '', unit_price: data.saplingPrice || 150 }), ...patch };
        });
      return (
        <>
          {certOff}
          <Field label={t('Certificate template')}>
            <SelectField value={n(a.template_id)} onValueChange={(next) => set('template_id', Number(next))}>
              <SelectOption value={0}>{t('Choose a template')}</SelectOption>
              {data.templates.map((x) => (
                <SelectOption key={x.id} value={x.id}>
                  {x.name}
                </SelectOption>
              ))}
            </SelectField>
          </Field>
          <fieldset className="flxfrm-fieldset">
            <legend>{t('Certificate owner')}</legend>
            <div className="flxpt-fields">
              {person.map(([k, label, filter]) => (
                <Field key={k} label={label} help={s(a[k]) && g[k] === s(a[k]) ? '✓ ' + t('auto-detected') : undefined}>
                  {fieldPicker(s(a[k]), (v) => set(k, v), filter)}
                </Field>
              ))}
            </div>
          </fieldset>
          {tpl ? (
            <fieldset className="flxfrm-fieldset">
              <legend>{t('Template variables')}</legend>
              {tpl.fields.map((fl) => {
                if (fl.key === 'ad_soyad') {
                  return (
                    <div key={fl.key} className="flxfrm-var">
                      <div className="flxpt-cell">
                        <strong>{fl.label}</strong>
                        <code>{fl.key}</code>
                      </div>
                      <p className="flxpt-muted">{t('Filled from the owner name above.')}</p>
                    </div>
                  );
                }
                const m = vars[fl.key] ?? { mode: 'default', field: '', value: '', unit_price: data.saplingPrice || 150 };
                const modes: [string, string][] = [
                  ['default', t('Template default') + (fl.default ? ' (' + fl.default + ')' : '')],
                  ['field', t('Form field')],
                  ['fixed', t('Fixed value')],
                ];
                if (fl.type === 'number' || fl.type === 'text') modes.push(['amount_div', t('Payment amount ÷ unit price')], ['option_qty', t('Number in the selected option (e.g. “5 saplings” → 5)')]);
                const unit = n(m.unit_price) || 1;
                return (
                  <div key={fl.key} className="flxfrm-var">
                    <div className="flxpt-cell">
                      <strong>{fl.label}</strong>
                      <code>{fl.key}</code>
                    </div>
                    <div className="flxpt-stack">
                      <SelectField aria-label={fl.label} value={m.mode} onValueChange={(next) => setVar(fl.key, { mode: next })}>
                        {modes.map(([v, l]) => (
                          <SelectOption key={v} value={v}>
                            {l}
                          </SelectOption>
                        ))}
                      </SelectField>
                      {m.mode === 'field' || m.mode === 'option_qty'
                        ? fieldPicker(m.field, (v) => setVar(fl.key, { field: v }), m.mode === 'option_qty' ? (f) => /^(pay|radio|select|chl)/i.test(f.type) || f.options.length > 0 : undefined, t('Field'))
                        : null}
                      {m.mode === 'fixed' ? (
                        <Input
                          type={fl.type === 'number' ? 'number' : fl.type === 'date' ? 'date' : 'text'}
                          aria-label={t('Value')}
                          value={m.value}
                          onChange={(e) => setVar(fl.key, { value: e.target.value })}
                        />
                      ) : null}
                      {m.mode === 'amount_div' ? (
                        <>
                          <label className="flxpt-row">
                            {t('Unit price')}
                            <Input
                              type="number"
                              min="0.01"
                              step="0.01"
                              className="flxfrm-num"
                              value={m.unit_price}
                              onChange={(e) => setVar(fl.key, { unit_price: Number(e.target.value) || 0 })}
                            />
                            <span className="flxpt-muted">{money(unit * 5) + ' ÷ ' + money(unit) + ' = 5'}</span>
                          </label>
                          <p className="flxpt-muted">
                            {t('Verified paid amount divided by the unit price, rounded down, at least 1.')}
                            {flow.trigger.type !== 'payment_completed' ? ' — ' + t('Runs only after the payment gateway has confirmed the payment.') : ''}
                          </p>
                        </>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </fieldset>
          ) : null}
          <Field label={t('Event (optional)')}>
            <SelectField value={n(a.event_id)} onValueChange={(next) => set('event_id', Number(next))}>
              <SelectOption value={0}>{t('No event')}</SelectOption>
              {data.events.map((ev) => (
                <SelectOption key={ev.id} value={ev.id}>
                  {ev.name + (ev.date ? ' · ' + ev.date : '')}
                </SelectOption>
              ))}
            </SelectField>
          </Field>
        </>
      );
    }

    if (a.type === 'send_certificate') {
      const channels = (a.channels as string[] | undefined) ?? [];
      const providers = (a.providers ?? {}) as Record<string, number>;
      return (
        <>
          {certOff}
          <fieldset className="flxfrm-fieldset">
            <legend>{t('Channels')}</legend>
            {Object.entries(data.channels).map(([ch, name]) => {
              const on = channels.includes(ch);
              const list = data.providers[ch] ?? [];
              return (
                <div key={ch} className="flxfrm-channel">
                  <Check checked={on} onChange={(v) => set('channels', v ? [...channels.filter((x) => x !== ch), ch] : channels.filter((x) => x !== ch))}>
                    {name}
                  </Check>
                  <SelectField aria-label={t('Provider') + ' · ' + name} disabled={!on} value={n(providers[ch])} onValueChange={(next) => set('providers', { ...providers, [ch]: Number(next) })}>
                    <SelectOption value={0}>{t('Default provider')}</SelectOption>
                    {list.map((p) => (
                      <SelectOption key={p.id} value={p.id}>
                        {p.name}
                      </SelectOption>
                    ))}
                  </SelectField>
                  {!list.length && ch !== 'email' ? <p className="flxfrm-warn">{t('No active provider for this channel yet (Flux Certificates › Providers).')}</p> : null}
                </div>
              );
            })}
          </fieldset>
        </>
      );
    }

    if (a.type === 'show_on_thankyou') {
      const btn = (k: string, labelKey: string, label: string) => (
        <div className="flxfrm-channel">
          <Check checked={b(a[k])} onChange={(v) => set(k, v)}>
            {label}
          </Check>
          <Input type="text" aria-label={t('Label')} value={s(a[labelKey])} onChange={(e) => set(labelKey, e.target.value)} />
        </div>
      );
      const sample = (v: string) =>
        v
          .replace(/\{ad_soyad\}/g, 'Ayşe Yılmaz')
          .replace(/\{fidan_sayisi\}/g, '5')
          .replace(/\{sertifika_link\}/g, window.location.origin + '/sertifika/abc123')
          .replace(/\{amount\}/g, money(500))
          .replace(/\{sertifika_no\}/g, 'FLX-2026-00042');
      return (
        <div className="flxfrm-show">
          <div className="flxpt-stack">
            {text('title', t('Card title'))}
            {area('message', t('Message'), 3)}
            <Check checked={a.preview === undefined ? true : b(a.preview)} onChange={(v) => set('preview', v)}>
              {t('Show the certificate itself on the screen')}
            </Check>
            {btn('btn_pdf', 'pdf_label', t('“Download PDF” button'))}
            {btn('btn_share', 'share_label', t('“Share” button'))}
            {btn('btn_view', 'view_label', t('“View certificate” link'))}
            {text('redirect', t('Open the certificate page automatically after (seconds, 0 = off)'), { type: 'number' })}
          </div>
          <div className="flxfrm-cert" aria-hidden="true">
            <div className={'flxf-cert-card' + (a.preview === undefined || b(a.preview) ? ' flxf-cert-card--preview' : '')}>
              <div className="flxf-cert-card__head">
                <div className="flxf-cert-card__icon">
                  <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="9" r="6" />
                    <path d="M8.5 13.9 7 22l5-3 5 3-1.5-8.1" />
                    <path d="m9.5 9 1.7 1.7L14.8 7.3" />
                  </svg>
                </div>
                <div className="flxf-cert-card__body">
                  <p className="flxf-cert-card__title">{sample(s(a.title) || t('Your certificate is ready'))}</p>
                  {s(a.message) ? <p className="flxf-cert-card__msg">{sample(s(a.message))}</p> : null}
                </div>
              </div>
              {a.preview === undefined || b(a.preview) ? <figure className="flxf-cert-card__figure" style={{ aspectRatio: '1060/1500' }} /> : null}
              {b(a.btn_pdf) || b(a.btn_share) ? (
                <div className="flxf-cert-card__actions">
                  {b(a.btn_pdf) ? <span className="flxf-cert-btn flxf-cert-btn--primary">{s(a.pdf_label) || t('Download PDF')}</span> : null}
                  {b(a.btn_share) ? <span className="flxf-cert-btn">{s(a.share_label) || t('Share')}</span> : null}
                </div>
              ) : null}
              <p className="flxf-cert-card__no">
                FLX-2026-00042
                {b(a.btn_view) ? ' · ' : ''}
                {b(a.btn_view) ? <span className="flxf-cert-card__link">{s(a.view_label) || t('View certificate')}</span> : null}
              </p>
            </div>
          </div>
        </div>
      );
    }

    if (a.type === 'send_email') {
      return (
        <>
          <Field group label={t('To')}>
            <div className="flxpt-stack">
              <SelectField aria-label={t('To')} value={s(a.to) || 'admin'} onValueChange={(next) => set('to', next)}>
                <SelectOption value="admin">{t('Site administrator') + (data.adminEmail ? ' (' + data.adminEmail + ')' : '')}</SelectOption>
                <SelectOption value="field">{t('E-mail from a form field')}</SelectOption>
                <SelectOption value="custom">{t('Custom addresses')}</SelectOption>
              </SelectField>
              {a.to === 'field'
                ? fieldPicker(
                    s(a.to_field),
                    (v) => set('to_field', v),
                    (f) => f.type === 'email',
                    t('E-mail from a form field'),
                  )
                : null}
              {a.to === 'custom' ? (
                <Input type="text" aria-label={t('Custom addresses')} placeholder="ornek@site.com, diger@site.com" value={s(a.to_custom)} onChange={(e) => set('to_custom', e.target.value)} />
              ) : null}
            </div>
          </Field>
          {text('subject', t('Subject'), { placeholder: '{form_title} · {track}' })}
          {area('body', t('Body'), 6)}
        </>
      );
    }

    return (
      <>
        {text('url', t('URL (https only)'), { type: 'url', placeholder: 'https://example.com/hook', note: t('Only https:// URLs to public hosts are allowed.') })}
        <Field group label={t('Signing secret (optional)')} help={b(a.secret_set) ? t('A secret key is saved. Enter a new one to replace it.') : t('Adds an X-FLXF-Signature: sha256=HMAC header.')}>
          <div className="flxpt-row flxfrm-secret">
            <Input
              type="password"
              aria-label={t('Signing secret (optional)')}
              autoComplete="new-password"
              value={s(a.secret)}
              placeholder={b(a.secret_set) ? '••••••••' : ''}
              onChange={(e) => set('secret', e.target.value)}
            />
            {b(a.secret_set) ? (
              <Button variant="outline" type="button" onClick={() => set('secret_set', false)}>
                {t('Remove')}
              </Button>
            ) : null}
          </div>
        </Field>
      </>
    );
  };

  const connector = (at: number) => (
    <div className="flxfrm-link">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon-sm" type="button" className="flxfrm-add" title={t('Insert a step here')} aria-label={t('Insert a step here')}>
            <Plus aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="center" className="flxfrm-insert">
          {ACTIONS.map((type) => {
            const off = !data.certAvailable && CERT.includes(type);
            return (
              <DropdownMenuItem key={type} disabled={off} onSelect={() => insert(at, type)}>
                <StepIcon type={type} />
                <span className="flxpt-cell">
                  <strong>{actionLabel(type, t)}</strong>
                  <small>{off ? t('Flux Certificates is not active: certificate steps are disabled.') : actionDesc(type, t)}</small>
                </span>
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );

  const triggerSummary = (flow.trigger.type === 'payment_completed' ? t('A payment is completed') : t('A form is submitted')) + ' · ' + (form ? form.title : t('Any form'));

  const stateLabel = state === 'saving' ? t('Saving…') : state ? stateText : dirty ? t('You have unsaved changes.') : '';

  return (
    <>
      <Card className="flxfrm-flowbar">
        <a href="#/automations" onClick={follow(() => go('automations'))}>
          <ArrowLeft size={15} aria-hidden="true" className="flxpt-flip" />
          {t('All automations')}
        </a>
        <div className="flxpt-row">
          <Input
            type="text"
            className="flxfrm-flowname"
            value={flow.title}
            placeholder={t('Automation name')}
            aria-label={t('Automation name')}
            onChange={(e) => edit((f) => void (f.title = e.target.value))}
          />
          <Check switch checked={flow.enabled} onChange={(on) => edit((f) => void (f.enabled = on))}>
            {t('Enabled')}
          </Check>
          <span className="flxfrm-state" data-state={state || (dirty ? 'dirty' : undefined)} role="status">
            {stateLabel}
          </span>
          <Button type="button" disabled={save.isPending} onClick={() => void submit()}>
            {t('Save')}
          </Button>
        </div>
      </Card>
      {!data.certAvailable ? <Note kind="warn">{t('Flux Certificates is not active: certificate steps are disabled.')}</Note> : null}

      <div className="flxfrm-canvas">
        <Card className="flxfrm-node is-trigger" role="group" aria-label={t('Trigger')}>
          <header className="flxfrm-node__head">
            <StepIcon />
            <span className="flxpt-cell">
              <small>{t('Trigger')}</small>
              <strong>{triggerSummary}</strong>
            </span>
          </header>
          <div className="flxfrm-node__body flxpt-stack">
            <Field label={t('When')} help={flow.trigger.type === 'payment_completed' ? t('Runs only after the payment gateway has confirmed the payment.') : undefined}>
              <SelectField value={flow.trigger.type} onValueChange={(next) => edit((f) => void (f.trigger.type = next))}>
                <SelectOption value="form_submitted">{t('A form is submitted')}</SelectOption>
                <SelectOption value="payment_completed">{t('A payment is completed')}</SelectOption>
              </SelectField>
            </Field>
            <Field label={t('Form')}>
              <SelectField value={flow.trigger.form_id} onValueChange={(next) => changeForm(Number(next))}>
                <SelectOption value={0}>{t('Any form')}</SelectOption>
                {data.forms.map((x) => (
                  <SelectOption key={x.id} value={x.id}>
                    {x.title + ' (#' + x.id + (x.type === 'payment' ? ' · ' + x.type : '') + ')'}
                  </SelectOption>
                ))}
              </SelectField>
            </Field>
            <section className="flxpt-group">
              <h3>{t('Conditions')}</h3>
              {flow.conditions.length > 1 ? (
                <SelectField aria-label={t('Conditions')} value={flow.match} onValueChange={(next) => edit((f) => void (f.match = next))}>
                  <SelectOption value="all">{t('All conditions must match')}</SelectOption>
                  <SelectOption value="any">{t('Any condition may match')}</SelectOption>
                </SelectField>
              ) : null}
              {!flow.conditions.length ? <p className="flxpt-muted">{t('No conditions: runs for every submission.')}</p> : null}
              {flow.conditions.map((c, ci) => (
                <div key={ci} className="flxfrm-cond">
                  {fieldPicker(c.field, (v) => edit((f) => void (f.conditions[ci] && (f.conditions[ci].field = v))), undefined, t('Field'))}
                  <SelectField aria-label={t('Conditions')} value={c.op} onValueChange={(next) => edit((f) => void (f.conditions[ci] && (f.conditions[ci].op = next)))}>
                    {OPS.map((o) => (
                      <SelectOption key={o} value={o}>
                        {opLabel(o, t)}
                      </SelectOption>
                    ))}
                  </SelectField>
                  {c.op === 'filled' || c.op === 'empty' ? null : (
                    <Input type="text" aria-label={t('Value')} value={c.value} onChange={(e) => edit((f) => void (f.conditions[ci] && (f.conditions[ci].value = e.target.value)))} />
                  )}
                  <Button variant="ghost" size="icon-sm" type="button" className="flxfrm-cond__del" aria-label={t('Remove')} title={t('Remove')} onClick={() => edit((f) => void f.conditions.splice(ci, 1))}>
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
              ))}
              <div className="flxpt-row">
                <Button variant="outline" size="sm" type="button" onClick={() => edit((f) => void f.conditions.push({ field: '', op: 'eq', value: '' }))}>
                  <Plus aria-hidden="true" />
                  {t('Add condition')}
                </Button>
              </div>
            </section>
          </div>
        </Card>

        {connector(0)}
        {!flow.actions.length ? <p className="flxpt-muted flxfrm-none">{t('No steps yet. Add the first one below.')}</p> : null}
        {flow.actions.map((a, i) => {
          const isOpen = !!open[a.id];
          const needsCert = (a.type === 'send_certificate' || a.type === 'show_on_thankyou') && !flow.actions.slice(0, i).some((x) => x.type === 'create_certificate');
          const off = !data.certAvailable && CERT.includes(a.type);
          return (
            <Fragment key={a.id}>
              <Card
                className={'flxfrm-node' + (off ? ' is-off' : '') + (dragFrom === i ? ' is-dragging' : '') + (dragOver === i && dragFrom !== i ? ' is-drop' : '')}
                role="group"
                aria-label={t('Step') + ' ' + (i + 1) + ': ' + actionLabel(a.type, t)}
                draggable={dragFrom === i}
                onDragOver={(e) => {
                  if (dragFrom < 0) return;
                  e.preventDefault();
                  setDragOver(i);
                }}
                onDragLeave={() => setDragOver((o) => (o === i ? -1 : o))}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragFrom >= 0) move(dragFrom, i);
                  setDragFrom(-1);
                  setDragOver(-1);
                }}
                onDragEnd={() => {
                  setDragFrom(-1);
                  setDragOver(-1);
                }}
              >
                <header className="flxfrm-node__head">
                  <span className="flxfrm-grip" title={t('Move up') + ' / ' + t('Move down')} aria-hidden="true" onMouseDown={() => setDragFrom(i)} onMouseUp={() => setDragFrom(-1)}>
                    <GripVertical size={16} />
                  </span>
                  <Button variant="ghost" size={null} type="button" className="flxfrm-node__toggle" aria-expanded={isOpen} title={t('Show / hide settings')} onClick={() => setOpen((o) => ({ ...o, [a.id]: !o[a.id] }))}>
                    <StepIcon type={a.type} />
                    <span className="flxpt-cell">
                      <small>{t('Step') + ' ' + (i + 1)}</small>
                      <strong>{actionLabel(a.type, t)}</strong>
                      <small className="flxfrm-clip">{summaryOf(a)}</small>
                    </span>
                  </Button>
                  <span className="flxpt-row is-tight">
                    <Button variant="ghost" size="icon-sm" type="button" title={t('Move up')} aria-label={t('Move up')} disabled={i === 0} onClick={() => move(i, i - 1)}>
                      <ChevronUp aria-hidden="true" />
                    </Button>
                    <Button variant="ghost" size="icon-sm" type="button" title={t('Move down')} aria-label={t('Move down')} disabled={i === flow.actions.length - 1} onClick={() => move(i, i + 1)}>
                      <ChevronDown aria-hidden="true" />
                    </Button>
                    <Button variant="ghost" size="icon-sm" type="button" title={t('Delete step')} aria-label={t('Delete step')} onClick={() => setDeleteAt(i)}>
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </span>
                </header>
                {needsCert ? (
                  <p className="flxfrm-node__warn">
                    <TriangleAlert size={14} aria-hidden="true" />
                    {t('Needs a "Create certificate" step before it.')}
                  </p>
                ) : null}
                {isOpen ? <div className="flxfrm-node__body flxpt-stack">{settings(a, i)}</div> : null}
              </Card>
              {connector(i + 1)}
            </Fragment>
          );
        })}
        <div className="flxfrm-end">
          <Flag size={14} aria-hidden="true" />
          {t('End')}
        </div>
      </div>
      {deleteAt !== null ? (
        <ConfirmDialog
          title={t('Delete step')}
          text={t('Delete this step?')}
          cancel={t('Cancel')}
          action={t('Delete step')}
          onConfirm={() => {
            edit((f) => void f.actions.splice(deleteAt, 1));
            setDeleteAt(null);
          }}
          onClose={() => setDeleteAt(null)}
        />
      ) : null}
    </>
  );
}

/** Icon of a step; without a type it is the trigger's. */
function StepIcon({ type }: { type?: ActionType }) {
  const Icon = type ? ICONS[type] : Zap;
  return (
    <span className="flxfrm-stepicon" data-type={type ?? 'trigger'}>
      <Icon size={18} aria-hidden="true" />
    </span>
  );
}

function opLabel(o: string, t: Translate): string {
  const m: Record<string, string> = {
    eq: t('equals'),
    neq: t('does not equal'),
    contains: t('contains'),
    gt: t('is greater than'),
    lt: t('is less than'),
    filled: t('is filled'),
    empty: t('is empty'),
  };
  return m[o] ?? o;
}

/** A textarea with tag chips that insert at the cursor. */
function TagArea({ label, rows, value, onChange, chips }: { label: string; rows: number; value: string; onChange: (v: string) => void; chips: (onTag: (tag: string) => void) => ReactNode }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const put = (tag: string) => {
    const el = ref.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? start;
    onChange(value.slice(0, start) + tag + value.slice(end));
    window.setTimeout(() => {
      el?.focus();
      el?.setSelectionRange(start + tag.length, start + tag.length);
    }, 0);
  };
  return (
    <>
      <Field label={label}>
        <Textarea ref={ref} rows={rows} value={value} onChange={(e) => onChange(e.target.value)} />
      </Field>
      {chips(put)}
    </>
  );
}
