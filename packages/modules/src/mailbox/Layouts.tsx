// Layouts an email of the mailbox can use: the built-in ones to look at, your own to edit.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ImagePlus, PenLine, Plus, Trash2 } from 'lucide-react';
import { useFlxMutation, useFlxQuery } from '@fluxwp/graphql/react';
import { FlxMailLayoutDelete, FlxMailLayouts, FlxMailLayoutSave } from '@fluxwp/graphql/operations';
import type { FlxMailLayoutFragment, FlxMailLayoutInput } from '@fluxwp/graphql/types';
import { confirmDialog } from '@fluxwp/ui';
import { Button, ColorField, Input, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { errorText, payloadError } from '../mail/common';
import { RichText } from '../mail/RichText';
import { useMediaUpload } from '../mail/upload';
import { LivePreview } from './Preview';
import { Skeleton } from './List';
import { useMailbox } from './ui';

type Layout = FlxMailLayoutFragment;
const NEW: Layout = { id: '', name: '', description: '', base: 'CARD', builtin: false, partnerName: '', partnerLogo: '', partnerUrl: '', accent: '#F59E0B', heading: '', subject: '', body: '' };

export function LayoutsIntro() {
  const { t, go } = useMailbox();
  return (
    <div className="flxm-intro">
      <p>{t('Layouts chosen when sending from the mailbox. In sub-layouts like "Örnek Vakfı × Company" the company logo appears at the top; the preset subject and content fill a new email.')}</p>
      <Button type="button" onClick={() => go('layouts', 'new')}>
        <Plus /> {t('New sub-layout')}
      </Button>
    </div>
  );
}

export function LayoutPane({ id, back }: { id: string; back: React.ReactNode }) {
  const { t, compose, go } = useMailbox();
  const list = useFlxQuery(FlxMailLayouts, { first: 50 });
  const layout = id === 'new' ? NEW : list.data?.flxMailLayouts.nodes.find((l) => l.id === id);
  if (!layout)
    return (
      <>
        {back}
        {list.isPending ? (
          <Skeleton rows={4} />
        ) : (
          <div className="flxm-empty" role="alert">
            <p>{list.isError ? errorText(list.error, t('Something went wrong.')) : t('Layout not found.')}</p>
            <Button type="button" variant="outline" size="sm" onClick={() => go('layouts')}>
              {t('Layouts')}
            </Button>
          </div>
        )}
      </>
    );
  if (!layout.builtin) return <LayoutForm key={id} layout={layout} back={back} />;
  return (
    <div className="flxm-lform">
      {back}
      <h2>{layout.name}</h2>
      <p className="flxm-muted">
        {layout.description} · {t('Built-in layout (cannot be changed)')}
      </p>
      <Button type="button" onClick={() => compose({ layout: layout.id })}>
        <PenLine /> {t('New email with this layout')}
      </Button>
      <LivePreview input={{ draft: { layout: layout.id, subject: t('Example'), body: `<p>${t('Hello,')}</p><p>${t('This is an example email.')}</p>` } }} />
    </div>
  );
}

function LayoutForm({ layout, back }: { layout: Layout; back: React.ReactNode }) {
  const { t, go, toast, compose, refresh, setDirty } = useMailbox();
  const [f, setF] = useState<Required<{ [K in keyof FlxMailLayoutInput]: NonNullable<FlxMailLayoutInput[K]> }>>(() => ({
    name: layout.name,
    description: layout.description,
    base: layout.base,
    partnerName: layout.partnerName,
    partnerLogo: layout.partnerLogo,
    partnerUrl: layout.partnerUrl,
    accent: layout.accent || '#F59E0B',
    heading: layout.heading,
    subject: layout.subject,
    body: layout.body,
  }));
  const save = useFlxMutation(FlxMailLayoutSave);
  const remove = useFlxMutation(FlxMailLayoutDelete);
  const picker = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const upload = useMediaUpload((text) => toast(text, 'error'), t('Something went wrong.'));
  const set = (patch: Partial<typeof f>) => {
    setF((x) => ({ ...x, ...patch }));
    setDirty(true);
  };
  useEffect(() => () => setDirty(false), [setDirty]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const r = (await save.mutateAsync({ input: { ...(layout.id ? { id: layout.id } : {}), layout: f } })).flxMailLayoutSave;
      const err = payloadError(r?.errors);
      if (err || !r?.layout) throw new Error(err ?? t('Something went wrong.'));
      setDirty(false);
      toast(t('Saved'));
      refresh('layouts');
      if (!layout.id) go('layouts', r.layout.id);
    } catch (err) {
      toast(errorText(err, t('Something went wrong.')), 'error');
    }
  };
  const discard = async () => {
    if (!(await confirmDialog(t('Delete?'), true))) return;
    try {
      const err = payloadError((await remove.mutateAsync({ input: { id: layout.id } })).flxMailLayoutDelete?.errors);
      if (err) throw new Error(err);
      setDirty(false);
      refresh('layouts');
      go('layouts');
    } catch (err) {
      toast(errorText(err, t('Something went wrong.')), 'error');
    }
  };
  const text = (key: 'name' | 'description' | 'partnerName' | 'partnerUrl' | 'heading' | 'subject', label: string, type = 'text') => (
    <label className="flxm-lfield">
      <span>{label}</span>
      <Input type={type} value={f[key]} onChange={(e) => set({ [key]: e.target.value })} />
    </label>
  );
  const logo = /^(https?:\/\/|\/[^/\\])/i.test(f.partnerLogo.trim()) ? f.partnerLogo.trim() : '';
  return (
    <form className="flxm-lform" noValidate onSubmit={(e) => void submit(e)}>
      {back}
      <h2>{layout.id ? layout.name : t('New sub-layout')}</h2>
      <div className="flxm-lgrid">
        <div>
          {text('name', t('Layout name'))}
          {text('description', t('Short description'))}
          <div className="flxm-lfield">
            <span>{t('Appearance')}</span>
            <SelectField aria-label={t('Appearance')} value={f.base} onValueChange={(v) => set({ base: v === 'LETTER' ? 'LETTER' : 'CARD' })}>
              <SelectOption value="CARD">{t('Corporate (card)')}</SelectOption>
              <SelectOption value="LETTER">{t('Plain (letter)')}</SelectOption>
            </SelectField>
          </div>
          {text('partnerName', t('Company name'))}
          <div className="flxm-lfield">
            <label htmlFor="flxm-logo">{t('Company logo')}</label>
            <div className="flxm-logo">
              {logo ? <img src={logo} alt="" /> : null}
              <Input id="flxm-logo" type="url" value={f.partnerLogo} onChange={(e) => set({ partnerLogo: e.target.value })} />
              <Button type="button" variant="outline" disabled={uploading} onClick={() => picker.current?.click()}>
                <ImagePlus /> {uploading ? t('Uploading…') : t('Choose logo')}
              </Button>
              <input
                ref={picker}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  setUploading(true);
                  void upload(file).then((url) => {
                    setUploading(false);
                    if (url) set({ partnerLogo: url });
                  });
                }}
              />
            </div>
          </div>
          {text('partnerUrl', t('Company website'), 'url')}
          <label className="flxm-lfield">
            <span>{t('Accent color')}</span>
            <ColorField swatchOnly value={f.accent} onValueChange={(accent) => set({ accent })} />
          </label>
          {text('heading', t('Heading (large heading in corporate)'))}
          {text('subject', t('Preset subject'))}
          <div className="flxm-lfield">
            <span>{t('Preset content')}</span>
            <RichText t={t} label={t('Preset content')} value={f.body} minHeight={160} onChange={(body) => set({ body })} onImage={upload} />
          </div>
          <div className="flxm-lfoot">
            <Button type="submit" disabled={save.isPending || uploading}>
              {save.isPending ? t('Saving…') : t('Save')}
            </Button>
            {layout.id ? (
              <>
                <Button type="button" variant="outline" onClick={() => compose({ layout: layout.id, subject: layout.subject, body: layout.body })}>
                  <PenLine /> {t('New email with this layout')}
                </Button>
                <Button type="button" variant="ghost" className="flxm-del" disabled={remove.isPending} onClick={() => void discard()}>
                  <Trash2 /> {t('Delete')}
                </Button>
              </>
            ) : null}
          </div>
        </div>
        <LivePreview wait={500} input={{ layout: f }} />
      </div>
    </form>
  );
}
