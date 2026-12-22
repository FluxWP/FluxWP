// Flux AI › Skills: importing skill folders and the brand kit.
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { FlxAiBrand, FlxAiBrandSave, FlxAiSkillImport, FlxAiSkills } from '@fluxwp/graphql/operations';
import type { FlxAiBrandFieldsFragment } from '@fluxwp/graphql/types';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { Loading } from '@fluxwp/ui';
import { Alert, AlertDescription, Button, ColorField, Field, Input, SaveBar, Textarea } from '@fluxwp/ui/reui';
import { BackLink, Failed, Section, errText, firstError, useAi, useLeaveGuard } from './common';
import { toBase64 } from './Skills';

export function ImportSkills({ onBack, onDone }: { onBack: () => void; onDone: () => void }) {
  const { t } = useAi();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const [md, setMd] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [res, setRes] = useState<string | null>(null);
  const imp = useFlxMutation(FlxAiSkillImport, {
    onSuccess: (r) => {
      const p = r.flxAiSkillImport;
      const e = firstError(p?.errors);
      setErr(e?.text ?? null);
      if (!e && p?.result) {
        void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxAiSkills, {}) });
        setRes([t('Imported: %s', p.result.imported.join(', ')), ...p.result.notes].join(' · '));
      }
    },
    onError: (e) => setErr(errText(e, t('The action could not be completed.'))),
  });
  const submit = async () => {
    setRes(null);
    if (file) return imp.mutate({ input: { fileName: file.name, contentBase64: await toBase64(file) } });
    imp.mutate({ input: { markdown: md } });
  };
  return (
    <>
      <BackLink label={t('Skills')} onClick={onBack} />
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <Section title={t('Import skills')}>
          {err && (
            <Alert variant="destructive">
              <AlertDescription>{err}</AlertDescription>
            </Alert>
          )}
          {res && (
            <Alert variant="success" role="status">
              <AlertDescription>{res}</AlertDescription>
            </Alert>
          )}
          <p className="flxai-note">{t('Upload a skill folder as .zip (one or more folders, each with a SKILL.md, e.g. exported from Claude) or a single SKILL.md, or paste its content. A skill with the same name is updated. Scripts are stored but not run.')}</p>
          <Field label={t('File')}>
            <Input type="file" accept=".zip,.skill,.md,application/zip,text/markdown,text/plain" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </Field>
          <Field label={t('or paste SKILL.md')}>
            <Textarea className="flxai-mono" rows={14} value={md} placeholder={'---\nname: bagisci-incelemesi\ndescription: …\n---\n\n# …'} onChange={(e) => setMd(e.target.value)} />
          </Field>
          <div className="flxai-row">
            <Button type="submit" disabled={imp.isPending || (!file && !md.trim())}>
              {t('Import')}
            </Button>
            <Button type="button" variant="outline" onClick={res ? onDone : onBack}>
              {res ? t('Back') : t('Cancel')}
            </Button>
          </div>
        </Section>
      </form>
    </>
  );
}

type BrandData = FlxAiBrandFieldsFragment;

const TEXT: ['name' | 'tagline' | 'website' | 'phone' | 'handle', string][] = [
  ['name', 'Organisation name'],
  ['tagline', 'Tagline'],
  ['website', 'Website shown on visuals'],
  ['phone', 'Phone / WhatsApp'],
  ['handle', 'Social media handle or hashtag'],
];
const COLORS: ['colorPrimary' | 'colorAccent' | 'colorDark' | 'colorLight', string][] = [
  ['colorPrimary', 'Primary color'],
  ['colorAccent', 'Accent color'],
  ['colorDark', 'Dark color (backgrounds)'],
  ['colorLight', 'Light color (backgrounds)'],
];

export function Brand({ onBack }: { onBack: () => void }) {
  const { t } = useAi();
  const q = useFlxQuery(FlxAiBrand, {});
  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <Failed error={q.error} />;
  return <BrandForm b={q.data.flxAiBrand} onBack={onBack} />;
}

function BrandForm({ b, onBack }: { b: BrandData; onBack: () => void }) {
  const { t } = useAi();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const [err, setErr] = useState<{ text: string; field?: string } | null>(null);
  const [ok, setOk] = useState(false);
  const [start, setStart] = useState(() => ({
    name: b.name,
    tagline: b.tagline,
    website: b.website,
    phone: b.phone,
    handle: b.handle,
    colorPrimary: b.colorPrimary,
    colorAccent: b.colorAccent,
    colorDark: b.colorDark,
    colorLight: b.colorLight,
    logoId: b.logoId ? String(b.logoId) : '',
    logoLightId: b.logoLightId ? String(b.logoLightId) : '',
    partnerIds: b.partnerIds.join(', '),
    notes: b.notes,
  }));
  const [f, setF] = useState(start);
  const [startDocs, setStartDocs] = useState<Record<string, string>>(() => Object.fromEntries(b.docs.map((d) => [d.name, d.content])));
  const [docs, setDocs] = useState(startDocs);
  const [newName, setNewName] = useState('');
  const [newBody, setNewBody] = useState('');
  const dirty = !!(newName || newBody) || JSON.stringify([f, docs]) !== JSON.stringify([start, startDocs]);
  useLeaveGuard(dirty);
  const set = (k: keyof typeof f, v: string) => {
    setOk(false);
    setF((x) => ({ ...x, [k]: v }));
  };
  const save = useFlxMutation(FlxAiBrandSave, {
    onSuccess: (r) => {
      const e = firstError(r.flxAiBrandSave?.errors);
      setErr(e);
      setOk(!e);
      if (!e) {
        setStart(f);
        setStartDocs(docs);
        setNewName('');
        setNewBody('');
        void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxAiBrand, {}) });
      }
    },
    onError: (e) => setErr({ text: errText(e, t('The action could not be completed.')) }),
  });
  const num = (v: string) => Number.parseInt(v, 10) || 0;
  const submit = () => {
    const list = Object.entries(docs).map(([name, content]) => ({ name, content }));
    if (newName.trim() && newBody.trim()) list.push({ name: newName.trim(), content: newBody });
    save.mutate({
      input: {
        name: f.name,
        tagline: f.tagline,
        website: f.website,
        phone: f.phone,
        handle: f.handle,
        colorPrimary: f.colorPrimary,
        colorAccent: f.colorAccent,
        colorDark: f.colorDark,
        colorLight: f.colorLight,
        logoId: num(f.logoId),
        logoLightId: num(f.logoLightId),
        partnerIds: f.partnerIds.split(/[\s,]+/).map(num).filter(Boolean),
        notes: f.notes,
        docs: list,
      },
    });
  };
  const defaults: Record<string, string> = { name: b.defaultName, tagline: b.defaultTagline, website: b.defaultWebsite };
  return (
    <>
      <BackLink label={t('Skills')} onClick={onBack} />
      <form
        noValidate
        className="flxai-stack"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {err && (
          <Alert variant="destructive" className="flxai-notice">
            <AlertDescription>{err.text}</AlertDescription>
          </Alert>
        )}
        {ok && (
          <Alert variant="success" role="status" className="flxai-notice">
            <AlertDescription>{t('Saved.')}</AlertDescription>
          </Alert>
        )}
        <Section title={t('Brand kit')}>
          <p className="flxai-note">{t('Design and writing skills read this before they start: colors and logos for visuals, voice documents for posts. Empty fields use the site name, logo and theme colors. The assistant can also update it from the chat (you approve each change).')}</p>
          {TEXT.map(([k, label]) => (
            <Field key={k} layout="row" label={t(label)}>
              <Input value={f[k]} maxLength={200} placeholder={defaults[k] ?? ''} onChange={(e) => set(k, e.target.value)} />
            </Field>
          ))}
          {COLORS.map(([k, label]) => (
            <Field key={k} layout="row" label={t(label)} error={err?.field === 'colorPrimary' && k === 'colorPrimary' ? err.text : undefined}>
              <ColorField value={f[k]} fallback="#rrggbb" resetLabel={t('Clear')} onValueChange={(v) => set(k, v)} />
            </Field>
          ))}
          <Field layout="row" group label={t('Logo (media ID)')}>
            <div className="flxai-row">
              <Input className="flxai-short" inputMode="numeric" aria-label={t('Logo (media ID)')} value={f.logoId} onChange={(e) => set('logoId', e.target.value)} />
              {b.logoUrl && <img className="flxai-logo" src={b.logoUrl} alt="" />}
            </div>
          </Field>
          <Field layout="row" group label={t('White logo for dark backgrounds (media ID)')}>
            <div className="flxai-row">
              <Input className="flxai-short" inputMode="numeric" aria-label={t('White logo for dark backgrounds (media ID)')} value={f.logoLightId} onChange={(e) => set('logoLightId', e.target.value)} />
              {b.logoLightUrl && <img className="flxai-logo is-dark" src={b.logoLightUrl} alt="" />}
            </div>
          </Field>
          <Field layout="row" group label={t('Partner logos (media IDs, comma separated)')}>
            <Input aria-label={t('Partner logos (media IDs, comma separated)')} value={f.partnerIds} onChange={(e) => set('partnerIds', e.target.value)} />
            {b.partnerUrls.some(Boolean) && (
              <div className="flxai-row">
                {b.partnerUrls.filter(Boolean).map((u) => (
                  <img key={u} className="flxai-logo" src={u} alt="" />
                ))}
              </div>
            )}
          </Field>
          <Field layout="row" label={t('Design notes')}>
            <Textarea rows={3} value={f.notes} placeholder={t('e.g. Rounded shapes, lots of green, real photos of our volunteers')} onChange={(e) => set('notes', e.target.value)} />
          </Field>
          {b.themePalette.length > 0 && (
            <Field layout="row" group label={t('Theme colors')}>
              <div className="flxai-row">
                {b.themePalette.map((c) => (
                  <span key={c.slug + c.color} title={c.name} className="flxai-swatch">
                    <i style={{ background: c.color }} /> <code>{c.color}</code>
                  </span>
                ))}
              </div>
            </Field>
          )}
        </Section>
        <Section title={t('Documents')}>
          <p className="flxai-note">{t('Markdown documents skills read, e.g. about-me.md and voice.md (written by the voice-builder skill). Clear a document to delete it.')}</p>
          {Object.entries(docs).map(([name, content]) => (
            <Field key={name} label={<code>{name}</code>}>
              <Textarea className="flxai-mono" rows={8} value={content} onChange={(e) => (setOk(false), setDocs((d) => ({ ...d, [name]: e.target.value })))} />
            </Field>
          ))}
          <Field group label={t('New document (Markdown)')}>
            <Input className="flxai-mono flxai-medium" value={newName} placeholder="voice.md" aria-label={t('File')} onChange={(e) => (setOk(false), setNewName(e.target.value))} />
            <Textarea className="flxai-mono" rows={5} value={newBody} aria-label={t('New document (Markdown)')} onChange={(e) => (setOk(false), setNewBody(e.target.value))} />
          </Field>
        </Section>
        <SaveBar label={t('Save')} busy={save.isPending} dirty={dirty} dirtyLabel={t('Unsaved changes')} />
      </form>
    </>
  );
}
