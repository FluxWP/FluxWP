// Template editor: the background, the fields on it and the texts.
// The picture on the stage is the real PDF of assets/js/renderer.js, the same drawing the certificates are made with.
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Check, DatePicker } from '@fluxwp/ui';
import { Button, Card, Input, SelectField, SelectOption, Textarea } from '@fluxwp/ui/reui';
import { useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxCertificateTemplate, FlxCertificateTemplateSave, FlxCertificateTemplateThumb } from '@fluxwp/graphql/operations';
import type { FlxCertificateBackgroundType, FlxCertificateFieldAlign, FlxCertificateFieldType, FlxCertificateTemplateQuery, FlxCertificateTemplateStatus } from '@fluxwp/graphql/types';
import { useHost } from '../host';
import { guardNavigation } from '../leaveGuard';
import { msg, type Translate } from './i18n';
import { MediaPicker, type MediaFile } from './MediaPicker';
import { ensureRenderer, type FlxsRenderApi } from './render';
import { FieldError, HeadActions, Link, LoadError, Note, Section, Skeleton, ask, errText, useCurrent, useDebounced, useGo, useHead, type Notice } from './shared';
import { uploadFile } from './upload';

type Stored = NonNullable<FlxCertificateTemplateQuery['flxCertificateTemplate']>;
type Meta = FlxCertificateTemplateQuery['flxCertificateTemplateMeta'];
type Field = Stored['fields'][number];
type Geometry = Pick<Field, 'x' | 'y' | 'w'>;

interface Form extends Omit<Stored, 'databaseId' | 'background' | 'fields'> {
  background: Stored['background'] & { mediaId?: number };
  fields: Field[];
}

const TYPES: Record<FlxCertificateFieldType, string> = {
  TEXT: msg('Text'),
  TEXTAREA: msg('Multi-line text'),
  DATE: msg('Date'),
  NUMBER: msg('Numeric value'),
  SELECT: msg('Choice list'),
  STATIC: msg('Fixed text (with placeholders)'),
  NUMBER_AUTO: msg('Certificate number (automatic)'),
  QR: msg('QR code (certificate link)'),
};
const TYPE_LIST = Object.keys(TYPES) as FlxCertificateFieldType[];
/** Types the person who makes a certificate fills in. */
const INPUTS: FlxCertificateFieldType[] = ['TEXT', 'TEXTAREA', 'DATE', 'NUMBER', 'SELECT'];
/** Placeholders the package fills itself. */
const RESERVED = ['ad', 'soyad', 'link', 'kod', 'site', 'kurum', 'sertifika', 'buton'];
const NAME_KEY = 'ad_soyad';
const PRESETS: Array<[w: number, h: number, label: string]> = [
  [841.89, 595.28, msg('A4 landscape')],
  [595.28, 841.89, msg('A4 portrait')],
  [1060.5, 1500, msg('Canva portrait (1060×1500)')],
  [1500, 1060.5, msg('Canva landscape')],
];
/** Date formats with what the certificate prints: its month names are Turkish in every language. */
const DATES: Array<[format: string, example: string]> = [
  ['d.m.Y', '09.10.2026'],
  ['j F Y', '9 Ekim 2026'],
  ['d/m/Y', '09/10/2026'],
  ['F Y', 'Ekim 2026'],
];

const round = (n: number, digits = 2) => Number(n.toFixed(digits));
const isPdf = (url: string) => /\.pdf$/i.test(url.split(/[?#]/)[0] ?? '');
/** The file belongs to the chosen type: after a switch from PDF to picture another file has to be chosen. */
const fileFits = (b: Form['background']) => b.type !== 'NONE' && !!b.url && isPdf(b.url) === (b.type === 'PDF');

/** Lower case ASCII, as the server keeps keys. */
const TR: Record<string, string> = { ı: 'i', ş: 's', ğ: 'g', ü: 'u', ö: 'o', ç: 'c' };
const cleanKey = (v: string) =>
  v
    .replace(/İ/g, 'i')
    .toLowerCase()
    .replace(/[ışğüöç]/g, (c) => TR[c] ?? c)
    .replace(/[^a-z0-9_]/g, '_');

function newForm(t: Translate): Form {
  return {
    name: '',
    status: 'ACTIVE',
    title: t('Certificate'),
    dateFormat: 'd.m.Y',
    pageWidth: 841.89,
    pageHeight: 595.28,
    background: { type: 'NONE', fileName: '', url: '', color: '#ffffff' },
    fields: [{ ...blankField('TEXT', 'ad', NAME_KEY, t('Full name')), required: true, x: 120.9, y: 250, w: 600, size: 40, font: 'playfair-bold', lineHeight: 1.25 }],
    donor: { selectable: false, group: '', order: 0 },
    share: { title: '{ad_soyad} | {sertifika}', description: t('Issued by {site} on {tarih}.') },
    messages: { sms: '', whatsapp: '', emailSubject: '', emailBody: '' },
  };
}

function blankField(type: FlxCertificateFieldType, id: string, key: string, label: string): Field {
  return {
    id,
    key,
    label,
    type,
    default: '',
    placeholder: '',
    options: '',
    required: false,
    draw: true,
    x: 0,
    y: 0,
    w: type === 'QR' ? 70 : 300,
    size: 18,
    font: 'nunito',
    color: '#111827',
    align: 'CENTER',
    lines: type === 'TEXTAREA' || type === 'STATIC' ? 3 : 1,
    lineHeight: 1.3,
    fit: true,
    upper: false,
    letter: 0,
    page: 0,
  };
}

function formOf(stored: Stored | null | undefined, t: Translate): Form {
  if (!stored) return newForm(t);
  const { databaseId: _id, ...rest } = stored;
  return { ...rest, fields: [...stored.fields] };
}

/** The template as renderer.js reads it. */
function configOf(form: Form) {
  return {
    title: form.title,
    date_format: form.dateFormat,
    page: { w: form.pageWidth, h: form.pageHeight },
    background: { type: form.background.type.toLowerCase(), url: fileFits(form.background) ? form.background.url : '', color: form.background.color },
    fields: form.fields.map((f) => ({ ...f, type: f.type.toLowerCase(), align: f.align.toLowerCase() })),
  };
}

/** Something to look at in every field. */
function sampleOf(fields: Field[], today: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const f of fields) {
    if (f.key === NAME_KEY) out[f.key] = f.placeholder || 'Ayşe Yılmaz';
    else if (f.type === 'DATE') out[f.key] = f.default || today;
    else if (f.type === 'NUMBER') out[f.key] = f.default || '10';
    else if (f.type === 'SELECT') out[f.key] = f.options.split('\n')[0] ?? '';
    else if (f.type === 'TEXT' || f.type === 'TEXTAREA') out[f.key] = f.default || f.placeholder || f.label;
  }
  return out;
}

const heightOf = (f: Field) => (f.type === 'QR' ? f.w : f.size * (f.lines > 1 ? (f.lineHeight || 1.25) * f.lines : 1.2));

export function TemplateEditor({ t, id }: { t: Translate; id: number }) {
  const q = useFlxQuery(FlxCertificateTemplate, { id });
  const current = useCurrent(q);
  const back = (
    <HeadActions>
      <Link variant="outline" to="templates">
        ← {t('Templates')}
      </Link>
    </HeadActions>
  );
  useHead(id ? t('Edit template') : t('New template'));
  if (!current && q.isFetching)
    return (
      <>
        {back}
        <Skeleton t={t} rows={8} />
      </>
    );
  if (!current || !q.data || (id && !q.data.flxCertificateTemplate))
    return (
      <>
        {back}
        <LoadError t={t} error={q.error ?? new Error(t('Template not found.'))} onRetry={() => void q.refetch()} />
      </>
    );
  return (
    <>
      {back}
      <Editor t={t} id={id} stored={q.data.flxCertificateTemplate} meta={q.data.flxCertificateTemplateMeta} />
    </>
  );
}

function Editor({ t, id, stored, meta }: { t: Translate; id: number; stored: Stored | null | undefined; meta: Meta }) {
  const host = useHost();
  const go = useGo();
  const qc = useQueryClient();
  const { scope } = useGraphQL();
  const save = useFlxMutation(FlxCertificateTemplateSave);
  const setThumb = useFlxMutation(FlxCertificateTemplateThumb);
  const [form, setForm] = useState<Form>(() => formOf(stored, t));
  const [saved, setSaved] = useState(form);
  const [sel, setSel] = useState('');
  const [picking, setPicking] = useState(false);
  const [sample, setSample] = useState(true);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Notice | null>(null);
  const [nameError, setNameError] = useState('');
  const nameInput = useRef<HTMLInputElement>(null);
  const dirty = useRef(false);
  dirty.current = form !== saved && JSON.stringify(form) !== JSON.stringify(saved);
  useEffect(() => guardNavigation(() => dirty.current), []);
  const load = useCallback(() => ensureRenderer(meta.rendererScripts, meta.rendererConfig), [meta.rendererScripts, meta.rendererConfig]);

  const set = (change: Partial<Form>) => setForm((cur) => ({ ...cur, ...change }));
  const setField = useCallback((field: string, change: Partial<Field>) => setForm((cur) => ({ ...cur, fields: cur.fields.map((f) => (f.id === field ? { ...f, ...change } : f)) })), []);
  const bg = form.background;
  const field = form.fields.find((f) => f.id === sel);
  const preset = PRESETS.find(([w, h]) => w === form.pageWidth && h === form.pageHeight);

  const pickBackground = async (file: MediaFile) => {
    setNote(null);
    const pdf = file.mimeType === 'application/pdf';
    const background: Form['background'] = { type: pdf ? 'PDF' : 'IMAGE', mediaId: file.databaseId, url: file.url, fileName: decodeURIComponent(file.url.split('/').pop() ?? ''), color: bg.color || '#ffffff' };
    let size: { w: number; h: number } | null = null;
    try {
      if (pdf) {
        const info = await (await load()).loadPdfInfo(file.url);
        size = info;
        if (info.pages > 1) setNote({ kind: 'ok', text: t('The PDF has %s pages. Fields are printed on the first one unless you choose another page.', info.pages) });
      } else if (file.width && file.height) {
        // The longest side of a picture becomes the long side of an A4 page.
        const k = 841.89 / Math.max(file.width, file.height);
        size = { w: round(file.width * k), h: round(file.height * k) };
      }
    } catch (e) {
      setNote({ kind: 'err', text: e instanceof Error ? e.message : t('Something went wrong.') });
      return;
    }
    setForm((cur) => {
      if (!size) return { ...cur, background };
      const sx = size.w / cur.pageWidth;
      const sy = size.h / cur.pageHeight;
      // Another page size: the fields keep their place on the page.
      const fields = Math.abs(sx - 1) > 0.01 || Math.abs(sy - 1) > 0.01 ? cur.fields.map((f) => ({ ...f, x: round(f.x * sx), y: round(f.y * sy), w: round(f.w * sx), size: round(f.size * Math.min(sx, sy), 1) })) : cur.fields;
      return { ...cur, background, fields, pageWidth: round(size.w), pageHeight: round(size.h) };
    });
  };

  const addField = (type: FlxCertificateFieldType) => {
    const keys = form.fields.map((f) => f.key);
    const base = type === 'DATE' ? 'tarih' : type === 'NUMBER_AUTO' ? 'sertifika_no' : type === 'QR' ? 'qr' : 'alan';
    let key = base;
    for (let i = 2; key === 'alan' || keys.includes(key); i++) key = base + '_' + i;
    if (type === 'TEXT' && !keys.includes(NAME_KEY)) key = NAME_KEY;
    const made = blankField(type, 'f' + Math.random().toString(36).slice(2, 8), key, key === NAME_KEY ? t('Full name') : t(TYPES[type]));
    if (type === 'STATIC') made.default = t('Text %s', '{ad_soyad}');
    made.x = round(form.pageWidth / 2 - made.w / 2);
    made.y = round(form.pageHeight / 2);
    set({ fields: [...form.fields, made] });
    setSel(made.id);
  };
  const removeField = async (f: Field) => {
    if (!(await ask(t('Delete the field “%s”?', f.label), true))) return;
    setForm((cur) => ({ ...cur, fields: cur.fields.filter((x) => x.id !== f.id) }));
    if (sel === f.id) setSel('');
  };
  const moveUp = (i: number) => {
    const fields = [...form.fields];
    const [f] = fields.splice(i, 1);
    if (f) fields.splice(i - 1, 0, f);
    set({ fields });
  };

  /** The small picture of the list, drawn like a certificate. */
  const makeThumb = async (template: number) => {
    const api = await load();
    const bytes = await api.renderPdf(configOf(form), sample ? sampleOf(form.fields, api.today()) : {}, { number: 'FLX-2026-00042', link: location.origin + '/sertifika/ornek' });
    const { blob } = await api.toJpeg(bytes, 700, 0.8);
    const uploadId = await uploadFile(host.client, 'thumb', blob, 'thumb.jpg');
    const res = (await setThumb.mutateAsync({ input: { id: template, uploadId } })).flxCertificateTemplateThumb;
    if (!res?.template || res.errors.length) throw new Error(errText(res?.errors) || t('Something went wrong.'));
  };

  const submit = async () => {
    setNote(null);
    setNameError('');
    if (!form.name.trim()) {
      setNameError(t('The template needs a name.'));
      setNote({ kind: 'err', text: t('The template needs a name.') });
      nameInput.current?.focus();
      return;
    }
    if (!form.fields.some((f) => f.key === NAME_KEY) && !(await ask(t('No field has the key “ad_soyad”, so the name of the person will not be on the certificate. Save anyway?')))) return;
    setBusy(true);
    try {
      const { background, ...rest } = form;
      const { type, mediaId, color } = background;
      const res = (await save.mutateAsync({ input: { id: id || undefined, ...rest, background: { type, mediaId, color } } })).flxCertificateTemplateSave;
      const made = res?.template?.databaseId;
      if (!made || res.errors.length) {
        setNameError(res?.errors.find((e) => e.field === 'name')?.message ?? '');
        setNote({ kind: 'err', text: errText(res?.errors) || t('Something went wrong.') });
        return;
      }
      setSaved(form);
      let done: Notice = { kind: 'ok', text: t('Template saved.') };
      try {
        await makeThumb(made);
      } catch (e) {
        done = { kind: 'err', text: t('The template is saved, but its small picture could not be made: %s', e instanceof Error ? e.message : String(e)) };
      }
      void qc.invalidateQueries({ queryKey: [scope, 'gql'] });
      if (id) setNote(done);
      else {
        dirty.current = false;
        go('templates/' + made, done);
      }
    } catch (e) {
      setNote({ kind: 'err', text: e instanceof Error ? e.message : t('Something went wrong.') });
    } finally {
      setBusy(false);
    }
  };

  const text = (key: 'sms' | 'whatsapp' | 'emailSubject' | 'emailBody') => ({
    value: form.messages[key],
    placeholder: meta.messages[key],
    onChange: (e: { target: { value: string } }) => set({ messages: { ...form.messages, [key]: e.target.value } }),
  });

  return (
    <div className="flxs-te">
      <div className="flxs-te__side">
        <Section>
          <label className="flxs-field">
            <span>{t('Template name (shown in the dashboard)')}</span>
            <Input
              ref={nameInput}
              type="text"
              value={form.name}
              aria-invalid={!!nameError}
              onChange={(e) => {
                set({ name: e.target.value });
                if (!nameError) return;
                setNameError('');
                setNote(null);
              }}
            />
            {nameError ? <FieldError>{nameError}</FieldError> : null}
          </label>
          <label className="flxs-field">
            <span>{t('Certificate title (on the page and in messages as {sertifika})')}</span>
            <Input type="text" value={form.title} onChange={(e) => set({ title: e.target.value })} />
          </label>
          <div className="flxs-grid">
            <label className="flxs-field">
              <span>{t('Status')}</span>
              <SelectField value={form.status} onValueChange={(value) => set({ status: value as FlxCertificateTemplateStatus })}>
                <SelectOption value="ACTIVE">{t('Active')}</SelectOption>
                <SelectOption value="INACTIVE">{t('Inactive')}</SelectOption>
              </SelectField>
            </label>
            <label className="flxs-field">
              <span>{t('Date format')}</span>
              <SelectField value={form.dateFormat} onValueChange={(value) => set({ dateFormat: value })}>
                {DATES.map(([format, example]) => (
                  <SelectOption key={format} value={format}>
                    {example}
                  </SelectOption>
                ))}
                {DATES.some(([format]) => format === form.dateFormat) ? null : <SelectOption value={form.dateFormat}>{form.dateFormat}</SelectOption>}
              </SelectField>
            </label>
          </div>
        </Section>

        <Section title={t('Background')}>
          <div className="flxs-grid">
            <label className="flxs-field">
              <span>{t('Type')}</span>
              <SelectField value={bg.type} onValueChange={(value) => set({ background: { ...bg, type: value as FlxCertificateBackgroundType } })}>
                <SelectOption value="PDF">{t('PDF (recommended)')}</SelectOption>
                <SelectOption value="IMAGE">{t('Image (JPG/PNG)')}</SelectOption>
                <SelectOption value="NONE">{t('Solid color')}</SelectOption>
              </SelectField>
            </label>
            {bg.type === 'NONE' ? (
              <label className="flxs-field">
                <span>{t('Color')}</span>
                <input type="color" value={bg.color} onChange={(e) => set({ background: { ...bg, color: e.target.value } })} />
              </label>
            ) : null}
          </div>
          {bg.type !== 'NONE' ? (
            <div className="flxs-bgfile">
              <span className="flxs-muted">{fileFits(bg) ? bg.fileName : t('No file chosen')}</span>
              <Button variant="outline" type="button" onClick={() => setPicking(true)}>
                {t('Choose or upload a file')}
              </Button>
            </div>
          ) : null}
          <div className="flxs-te__size">
            <label className="flxs-field">
              <span>{t('Page size')}</span>
              <SelectField
                value={preset ? preset[2] : ''}
                onValueChange={(value) => {
                  const next = PRESETS.find((p) => p[2] === value);
                  if (next) set({ pageWidth: next[0], pageHeight: next[1] });
                }}
              >
                <SelectOption value="">{t('Custom')}</SelectOption>
                {PRESETS.map(([, , label]) => (
                  <SelectOption key={label} value={label}>
                    {t(label)}
                  </SelectOption>
                ))}
              </SelectField>
            </label>
            <NumberField label={t('Width (pt)')} value={form.pageWidth} min={10} onChange={(v) => set({ pageWidth: v })} />
            <NumberField label={t('Height (pt)')} value={form.pageHeight} min={10} onChange={(v) => set({ pageHeight: v })} />
          </div>
          <p className="description">{t('The size is taken from the PDF or picture you choose. In Canva, download as “PDF Print” after deleting the texts that change (the name etc.), then upload it here.')}</p>
        </Section>

        <Section
          title={t('Fields')}
          end={
            <SelectField className="flxs-add-field" value="" aria-label={t('Add a field')} onValueChange={(value) => value && addField(value as FlxCertificateFieldType)}>
              <SelectOption value="">+ {t('Add a field')}</SelectOption>
              {TYPE_LIST.map((type) => (
                <SelectOption key={type} value={type}>
                  {t(TYPES[type])}
                </SelectOption>
              ))}
            </SelectField>
          }
        >
          {form.fields.length ? (
            <ul className="flxs-fields">
              {form.fields.map((f, i) => (
                <li key={f.id} className={(f.id === sel ? 'is-sel' : '') + (f.draw ? '' : ' is-hidden')}>
                  <Button variant="ghost" size={null} type="button" className="flxs-fields__lbl" aria-pressed={f.id === sel} onClick={() => setSel(f.id)}>
                    <span>
                      <strong>{f.label}</strong> <code>{`{${f.key}}`}</code>
                    </span>
                    <small>
                      {t(TYPES[f.type])}
                      {f.draw ? '' : ' · ' + t('not on the page, only in the form')}
                    </small>
                  </Button>
                  <span className="flxs-fields__acts">
                    <Button variant="ghost" size="icon-sm" type="button" title={t('Move up')} aria-label={t('Move up') + ': ' + f.label} disabled={i === 0} onClick={() => moveUp(i)}>
                      ↑
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      type="button"
                      title={t('Show or hide on the page')}
                      aria-label={t('Show or hide on the page') + ': ' + f.label}
                      aria-pressed={f.draw}
                      onClick={() => setField(f.id, { draw: !f.draw })}
                    >
                      {f.draw ? '●' : '◌'}
                    </Button>
                    <Button variant="ghost" size="icon-sm" type="button" title={t('Delete')} aria-label={t('Delete') + ': ' + f.label} onClick={() => void removeField(f)}>
                      ✕
                    </Button>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="flxs-muted">{t('No field yet. Add the name first.')}</p>
          )}
        </Section>

        {field ? (
          <Properties
            key={field.id}
            t={t}
            f={field}
            fonts={meta.fonts}
            keys={form.fields.filter((f) => f.id !== field.id).map((f) => f.key)}
            onChange={(change) => setField(field.id, change)}
            onCenter={() => setField(field.id, { x: round((form.pageWidth - field.w) / 2) })}
            onClose={() => setSel('')}
          />
        ) : null}

        <Section title={t('Donation page')}>
          <Check checked={form.donor.selectable} onChange={(selectable) => set({ donor: { ...form.donor, selectable } })}>
            {t('Donors can choose this design on the donation page')}
          </Check>
          {form.donor.selectable ? (
            <div className="flxs-grid">
              <label className="flxs-field">
                <span>{t('Heading (group)')}</span>
                <Input type="text" value={form.donor.group} placeholder={t('Certificates')} onChange={(e) => set({ donor: { ...form.donor, group: e.target.value } })} />
              </label>
              <NumberField label={t('Order')} step={1} value={form.donor.order} onChange={(v) => set({ donor: { ...form.donor, order: Math.trunc(v) } })} />
            </div>
          ) : null}
          <p className="description">{t("The donor picks the design and fills in the template's text, date and choice fields (e.g. recipient name, message). The price comes from the donation type.")}</p>
        </Section>

        <Section title={t('Link sharing preview')}>
          <label className="flxs-field">
            <span>{t('Title (og:title)')}</span>
            <Input type="text" value={form.share.title} onChange={(e) => set({ share: { ...form.share, title: e.target.value } })} />
          </label>
          <label className="flxs-field">
            <span>{t('Description')}</span>
            <Input type="text" value={form.share.description} onChange={(e) => set({ share: { ...form.share, description: e.target.value } })} />
          </label>
          <p className="description">{t('This title and the picture of the certificate are shown when the link is shared on WhatsApp, Telegram or Facebook. Placeholders: {ad_soyad} {ad} {sertifika} {tarih} {site} and the field keys.')}</p>
        </Section>

        <Section
          title={
            <>
              {t('Messages of this template')} <small>{t('(the text in Settings is used when empty)')}</small>
            </>
          }
        >
          <label className="flxs-field">
            <span>SMS</span>
            <Textarea rows={3} {...text('sms')} />
          </label>
          <label className="flxs-field">
            <span>WhatsApp</span>
            <Textarea rows={4} {...text('whatsapp')} />
          </label>
          <label className="flxs-field">
            <span>{t('Email subject')}</span>
            <Input type="text" {...text('emailSubject')} />
          </label>
          <label className="flxs-field">
            <span>{t('Email body ({buton} = certificate button)')}</span>
            <Textarea rows={5} {...text('emailBody')} />
          </label>
        </Section>
      </div>

      <Card className="flxs-te__main">
        <div className="flxs-te__bar">
          <span className="flxs-muted">{t('Drag the fields; the handle on the right edge sets the width. Arrow keys move by 1 pt, with Shift by 10 pt.')}</span>
          <Check className="flxs-te__sample" checked={sample} onChange={setSample}>
            {t('With sample data')}
          </Check>
          <Button type="button" disabled={busy} onClick={() => void submit()}>
            {busy ? t('Saving…') : t('Save')}
          </Button>
          {note ? (
            <Note kind={note.kind} className="flxs-te__note">
              {note.text}
            </Note>
          ) : null}
        </div>
        <Stage t={t} form={form} sample={sample} sel={sel} load={load} onSelect={setSel} onField={setField} />
      </Card>
      {picking ? (
        <MediaPicker
          t={t}
          kind={bg.type === 'PDF' ? 'PDF' : 'IMAGE'}
          title={bg.type === 'PDF' ? t('Choose the certificate PDF') : t('Choose the background picture')}
          onPick={(file) => void pickBackground(file)}
          onClose={() => setPicking(false)}
        />
      ) : null}
    </div>
  );
}

/* ---------- The page with its fields ---------- */

interface Drag {
  id: string;
  resize: boolean;
  startX: number;
  startY: number;
  from: Geometry;
  /** Pixels per point. */
  scale: number;
}

function Stage({
  t,
  form,
  sample,
  sel,
  load,
  onSelect,
  onField,
}: {
  t: Translate;
  form: Form;
  sample: boolean;
  sel: string;
  load: () => Promise<FlxsRenderApi>;
  onSelect: (id: string) => void;
  onField: (id: string, change: Partial<Field>) => void;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(0);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [drawn, setDrawn] = useState(false);
  const [spin, setSpin] = useState(true);
  const [error, setError] = useState('');
  const [drag, setDrag] = useState<Drag | null>(null);
  const [guide, setGuide] = useState(false);

  // The stage sets how large the page is drawn; the overlay follows the drawn page.
  useEffect(() => {
    if (!stage.current || !canvas.current) return;
    const ro = new ResizeObserver(() => {
      if (stage.current) setWidth(Math.max(1, stage.current.clientWidth - 28));
      if (canvas.current) setBox({ w: canvas.current.clientWidth, h: canvas.current.clientHeight });
    });
    ro.observe(stage.current);
    ro.observe(canvas.current);
    return () => ro.disconnect();
  }, []);

  // While a field is dragged only its frame moves; the page is drawn again when it is dropped.
  const sig = useMemo(() => JSON.stringify(configOf(form)), [form]);
  const still = useRef(sig);
  if (!drag) still.current = sig;
  const job = useDebounced(JSON.stringify([still.current, sample, width]), 200);
  const latest = useRef(form.fields);
  latest.current = form.fields;
  const token = useRef(0);
  useEffect(() => {
    const [config, withSample, w] = JSON.parse(job) as [string, boolean, number];
    if (!w) return;
    const my = ++token.current;
    setSpin(true);
    void (async () => {
      try {
        const api = await load();
        const meta: Record<string, string> = withSample ? { number: `FLX-${new Date().getFullYear()}-00042`, link: location.origin + '/sertifika/ornekkod12345', code: 'ornekkod12345' } : {};
        const bytes = await api.renderPdf(JSON.parse(config), withSample ? sampleOf(latest.current, api.today()) : {}, meta, { preview: !withSample });
        if (my !== token.current || !canvas.current) return;
        await api.renderToCanvas(bytes, canvas.current, w);
        if (my !== token.current || !canvas.current) return;
        setBox({ w: canvas.current.clientWidth, h: canvas.current.clientHeight });
        setDrawn(true);
        setError('');
      } catch (e) {
        if (my === token.current) setError(t('Preview error: %s', e instanceof Error ? e.message : String(e)));
      } finally {
        if (my === token.current) setSpin(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job, load]);
  useEffect(() => () => void (token.current = -1), []);

  // Arrow keys move the chosen field, unless they belong to a control.
  const chosen = form.fields.find((f) => f.id === sel);
  useEffect(() => {
    if (!chosen) return;
    const key = (e: KeyboardEvent) => {
      const step = e.shiftKey ? 10 : 1;
      const move = ({ ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] } as Record<string, [number, number]>)[e.key];
      const at = document.activeElement;
      if (
        !move ||
        e.defaultPrevented ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        at?.matches('input,textarea,select,[role="combobox"],[aria-expanded="true"]') ||
        at?.closest('[role="listbox"],[role="dialog"]') ||
        (at && at !== document.body && !at.closest('.flxs-te'))
      )
        return;
      e.preventDefault();
      onField(chosen.id, { x: round(chosen.x + move[0]), y: round(chosen.y + move[1]) });
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [chosen, onField]);

  const scale = box.w / (form.pageWidth || 1);
  const down = (e: ReactPointerEvent<HTMLElement>, f: Field, resize: boolean) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.focus({ preventScroll: true });
    e.currentTarget.setPointerCapture(e.pointerId);
    onSelect(f.id);
    setDrag({ id: f.id, resize, startX: e.clientX, startY: e.clientY, from: { x: f.x, y: f.y, w: f.w }, scale });
  };
  const moved = (e: ReactPointerEvent<HTMLElement>, f: Field) => {
    if (!drag || drag.id !== f.id) return;
    const dx = (e.clientX - drag.startX) / drag.scale;
    const dy = (e.clientY - drag.startY) / drag.scale;
    if (drag.resize) {
      // A centred field grows to both sides.
      const centred = f.align === 'CENTER';
      const w = Math.max(10, drag.from.w + (centred ? dx * 2 : dx));
      onField(f.id, { w: round(w), ...(centred ? { x: round(drag.from.x - (w - drag.from.w) / 2) } : {}) });
      return;
    }
    let x = round(drag.from.x + dx);
    const middle = Math.abs(x + f.w / 2 - form.pageWidth / 2) < 4;
    if (middle) x = round((form.pageWidth - f.w) / 2);
    setGuide(middle);
    onField(f.id, { x, y: round(drag.from.y + dy) });
  };
  const drop = () => {
    setDrag(null);
    setGuide(false);
  };

  return (
    <>
      <div className="flxs-te__stage" ref={stage} aria-busy={spin}>
        <canvas ref={canvas} role="img" aria-label={t('Preview of the certificate')} />
        {drawn ? (
          <div className="flxs-te__overlay" style={{ width: box.w, height: box.h }} onPointerDown={() => onSelect('')}>
            {form.fields
              .filter((f) => f.draw && !f.page)
              .map((f) => (
                <div
                  key={f.id}
                  data-id={f.id}
                  role="button"
                  tabIndex={0}
                  aria-label={f.label}
                  aria-pressed={f.id === sel}
                  className={'flxs-box' + (f.id === sel ? ' is-sel' : '') + (f.type === 'QR' ? ' is-qr' : '')}
                  style={{ left: f.x * scale, top: f.y * scale, width: f.w * scale, height: heightOf(f) * scale }}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter' && e.key !== ' ') return;
                    e.preventDefault();
                    onSelect(f.id);
                  }}
                  onPointerDown={(e) => down(e, f, (e.target as HTMLElement).classList.contains('flxs-box__rs'))}
                  onPointerMove={(e) => moved(e, f)}
                  onPointerUp={drop}
                  onPointerCancel={drop}
                >
                  <span className="flxs-box__tag">{f.label}</span>
                  <span className="flxs-box__rs" />
                </div>
              ))}
            {guide ? <div className="flxs-guide" style={{ left: box.w / 2 }} /> : null}
          </div>
        ) : null}
        <div className={'flxs-preview__spin' + (spin ? ' is-on' : '')} />
      </div>
      {error ? (
        <p className="flxs-preview__err" role="alert">
          {error}
        </p>
      ) : null}
    </>
  );
}

/* ---------- One field ---------- */

function Properties({ t, f, fonts, keys, onChange, onCenter, onClose }: { t: Translate; f: Field; fonts: Meta['fonts']; keys: string[]; onChange: (change: Partial<Field>) => void; onCenter: () => void; onClose: () => void }) {
  const qr = f.type === 'QR';
  const input = INPUTS.includes(f.type);
  const number = (key: 'size' | 'lines' | 'lineHeight' | 'letter' | 'x' | 'y' | 'w' | 'page', label: string, min?: number, step?: number) => (
    <NumberField label={label} value={f[key]} min={min} step={step} onChange={(v) => onChange({ [key]: v })} />
  );
  const check = (key: 'required' | 'draw' | 'upper' | 'fit', label: string) => (
    <Check checked={f[key]} onChange={(on) => onChange({ [key]: on })}>
      {label}
    </Check>
  );
  const color = (
    <label className="flxs-field">
      <span>{t('Color')}</span>
      <input type="color" value={f.color} onChange={(e) => onChange({ color: e.target.value })} />
    </label>
  );
  return (
    <Section
      className="flxs-fprops"
      role="region"
      aria-label={f.label}
      title={
        <>
          {f.label} <small>{t(TYPES[f.type])}</small>
        </>
      }
      end={
        <Button variant="ghost" size="sm" type="button" onClick={onClose}>
          {t('Close')}
        </Button>
      }
    >
      <div className="flxs-grid">
        <label className="flxs-field">
          <span>{t('Label (in the form)')}</span>
          <Input type="text" value={f.label} onChange={(e) => onChange({ label: e.target.value })} />
        </label>
        <KeyField t={t} value={f.key} taken={keys} locked={qr || f.type === 'NUMBER_AUTO'} onChange={(key) => onChange({ key })} />
      </div>
      {f.type === 'STATIC' ? (
        <label className="flxs-field">
          <span>{t('Text (placeholders allowed, Enter for a new line)')}</span>
          <Textarea rows={3} value={f.default} onChange={(e) => onChange({ default: e.target.value })} />
        </label>
      ) : null}
      {input ? (
        <>
          <div className="flxs-grid">
            {f.type === 'DATE' ? (
              <div className="flxs-field">
                <span>{t('Default value')}</span>
                <DatePicker value={f.default} quick={false} aria-label={t('Default value')} onChange={(v) => onChange({ default: v })} />
              </div>
            ) : (
              <label className="flxs-field">
                <span>{t('Default value')}</span>
                <Input type="text" value={f.default} onChange={(e) => onChange({ default: e.target.value })} />
              </label>
            )}
            <label className="flxs-field">
              <span>{t('Hint (placeholder)')}</span>
              <Input type="text" value={f.placeholder} onChange={(e) => onChange({ placeholder: e.target.value })} />
            </label>
          </div>
          {f.type === 'SELECT' ? (
            <label className="flxs-field">
              <span>{t('Choices (one per line)')}</span>
              <Textarea rows={3} value={f.options} onChange={(e) => onChange({ options: e.target.value })} />
            </label>
          ) : null}
          <div className="flxs-checks">
            {check('required', t('Required'))}
            {check('draw', t('Print on the page (otherwise only in the form; %s works in texts)', `{${f.key}}`))}
          </div>
        </>
      ) : null}
      {qr ? (
        <>
          <div className="flxs-grid">{color}</div>
          <div className="flxs-checks">{check('draw', t('Print on the page'))}</div>
        </>
      ) : (
        <>
          <div className="flxs-grid">
            <label className="flxs-field">
              <span>{t('Font')}</span>
              <SelectField value={f.font} onValueChange={(value) => onChange({ font: value })}>
                {fonts.map((font) => (
                  <SelectOption key={font.id} value={font.id}>
                    {font.name}
                  </SelectOption>
                ))}
              </SelectField>
            </label>
            {number('size', t('Size (pt)'), 4)}
            {color}
          </div>
          <div className="flxs-grid">
            <label className="flxs-field">
              <span>{t('Alignment')}</span>
              <SelectField value={f.align} onValueChange={(value) => onChange({ align: value as FlxCertificateFieldAlign })}>
                <SelectOption value="LEFT">{t('Left')}</SelectOption>
                <SelectOption value="CENTER">{t('Center')}</SelectOption>
                <SelectOption value="RIGHT">{t('Right')}</SelectOption>
              </SelectField>
            </label>
            {number('lines', t('Most lines'), 1, 1)}
            {number('lineHeight', t('Line height'), 0.8)}
            {number('letter', t('Letter spacing'))}
          </div>
          <div className="flxs-checks">
            {check('upper', t('CAPITAL LETTERS'))}
            {check('fit', t('Smaller letters when it does not fit'))}
          </div>
        </>
      )}
      <div className="flxs-grid flxs-grid--4">
        {number('x', 'X (pt)')}
        {number('y', 'Y (pt)')}
        {number('w', qr ? t('Size (pt)') : t('Width (pt)'), 10)}
        {number('page', t('Page (0 = first)'), 0, 1)}
      </div>
      <p>
        <Button variant="outline" size="sm" type="button" onClick={onCenter}>
          {t('Center horizontally')}
        </Button>
      </p>
    </Section>
  );
}

/** A number the user may be in the middle of typing; only a valid one is passed on. */
function NumberField({ label, value, min, step, onChange }: { label: string; value: number; min?: number; step?: number; onChange: (v: number) => void }) {
  const [text, setText] = useState<string | null>(null);
  return (
    <label className="flxs-field">
      <span>{label}</span>
      <Input
        type="number"
        step={step ?? 'any'}
        min={min}
        value={text ?? value}
        onChange={(e) => {
          setText(e.target.value);
          const v = e.target.valueAsNumber;
          if (Number.isFinite(v) && (min === undefined || v >= min)) onChange(step === 1 ? Math.trunc(v) : v);
        }}
        onBlur={() => setText(null)}
      />
    </label>
  );
}

/** The placeholder key: cleaned while typing, refused while it is reserved or used twice. */
function KeyField({ t, value, taken, locked, onChange }: { t: Translate; value: string; taken: string[]; locked: boolean; onChange: (key: string) => void }) {
  const [text, setText] = useState<string | null>(null);
  const shown = text ?? value;
  const problem = !shown ? t('A field needs a key.') : RESERVED.includes(shown) ? t('“%s” is a placeholder of the system. Choose another key.', shown) : taken.includes(shown) ? t('Another field has the key “%s”.', shown) : '';
  return (
    <label className="flxs-field">
      <span>
        {t('Key')} {'{…}'}
      </span>
      <Input
        type="text"
        value={shown}
        readOnly={locked}
        aria-invalid={text !== null && !!problem}
        onChange={(e) => {
          const key = cleanKey(e.target.value);
          setText(key);
          if (key && !RESERVED.includes(key) && !taken.includes(key)) onChange(key);
        }}
        onBlur={() => setText(null)}
      />
      {text !== null && problem ? <FieldError>{problem}</FieldError> : null}
    </label>
  );
}
