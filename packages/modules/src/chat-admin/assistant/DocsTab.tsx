// Extra documents the assistant knows.
import { useEffect, useState } from 'react';
import { useFlxMutation, useFlxQuery } from '@fluxwp/graphql/react';
import { FlxChatAssistantDoc, FlxChatAssistantDocDelete, FlxChatAssistantDocSave } from '@fluxwp/graphql/operations';
import type { FlxChatDocMode } from '@fluxwp/graphql/types';
import { confirmDialog, Empty, Loading } from '@fluxwp/ui';
import { Badge, Button, Input, Textarea } from '@fluxwp/ui/reui';
import { Copy, Plus } from 'lucide-react';
import { guardNavigation } from '../../leaveGuard';
import { Block, ChatDialog, Choice, errorText, Field, Note, payloadError, useTexts, type T } from '../common';
import { useCopy } from './parts';
import { useStudio, type Docs } from './studio';

type Doc = Docs[number];
type Form = { id: string; title: string; slug: string; mode: FlxChatDocMode; body: string };

const modes = (t: T): [FlxChatDocMode, string][] => [['ALWAYS', t('Added to the instructions on every reply')], ['TOOL', t('Assistant reads it when needed')], ['OFF', t('Closed')]];

export function DocsTab() {
  const { t } = useTexts();
  const { data, setDocs, fail } = useStudio();
  const copy = useCopy();
  const del = useFlxMutation(FlxChatAssistantDocDelete, {});
  const [open, setOpen] = useState<string | null>(null);
  const names = new Map(modes(t));
  const onDelete = async (d: Doc) => {
    if (!(await confirmDialog(t('Delete the document “{t}”?', { t: d.title }), true))) return;
    try {
      const { flxChatAssistantDocDelete: r } = await del.mutateAsync({ input: { id: d.id } });
      const problem = payloadError(r, t);
      if (problem || !r?.docs) throw new Error(problem);
      setDocs(r.docs);
    } catch (e) {
      fail(e);
    }
  };
  return (
    <>
      <Block
        title={t('Extra documents')}
        lead={t('Add FAQs, campaigns, planting locations and similar information as separate documents. If you write {{belge:kisa-ad}} in the instructions, the document is placed there. A document set to "read when needed" is only read when the topic comes up, which costs less for long documents.')}
        actions={<Button type="button" onClick={() => setOpen('')}><Plus size={16} />{t('New document')}</Button>}
      >
        {!data.docs.length && <Empty title={t('No documents yet.')} />}
        <ul className="flxca-docs">
          {data.docs.map((d) => {
            const ref = '{{belge:' + d.slug + '}}';
            return (
              <li key={d.id}>
                <strong>{d.title}</strong> <Badge variant={d.mode === 'OFF' ? 'secondary' : 'success-light'}>{names.get(d.mode)}</Badge>
                <Button type="button" variant="ghost" size="xs" className="flxca-ref" title={t('Copy to use in the instructions')} onClick={() => copy(ref)}><code>{ref}</code><Copy size={13} /></Button>
                <p>{d.excerpt}</p>
                <div className="flxca-links">
                  <Button type="button" variant="link" size="xs" aria-label={t('Edit') + ': ' + d.title} onClick={() => setOpen(d.id)}>{t('Edit')}</Button>
                  <Button type="button" variant="link" size="xs" className="is-danger" aria-label={t('Delete') + ': ' + d.title} disabled={del.isPending} onClick={() => void onDelete(d)}>{t('Delete')}</Button>
                </div>
              </li>
            );
          })}
        </ul>
      </Block>
      {open !== null && <DocDialog id={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function DocDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { t } = useTexts();
  const q = useFlxQuery(FlxChatAssistantDoc, { id }, { enabled: id !== '', staleTime: 0, gcTime: 0 });
  const [dirty, setDirty] = useState(false);
  useEffect(() => (dirty ? guardNavigation() : undefined), [dirty]);
  const close = async () => {
    if (!dirty || (await confirmDialog(t('Close without saving?')))) onClose();
  };
  const saved = q.isFetching ? undefined : q.data?.flxChatAssistantDoc;
  const start: Form | undefined = id ? saved && { id, title: saved.title, slug: saved.slug, mode: saved.mode, body: saved.body } : { id: '', title: '', slug: '', mode: 'ALWAYS', body: '' };
  return (
    <ChatDialog title={id ? t('Edit document') : t('New document')} className="is-wide" onClose={() => void close()}>
      {start ? <DocForm start={start} onDirty={() => setDirty(true)} onDone={onClose} /> : q.isError ? <Note kind="destructive">{errorText(q.error, t)}</Note> : <Loading />}
    </ChatDialog>
  );
}

function DocForm({ start, onDirty, onDone }: { start: Form; onDirty: () => void; onDone: () => void }) {
  const { t } = useTexts();
  const { setDocs, say, fail } = useStudio();
  const [form, setForm] = useState(start);
  const save = useFlxMutation(FlxChatAssistantDocSave, {});
  const set = (change: Partial<Form>) => {
    onDirty();
    setForm((f) => ({ ...f, ...change }));
  };
  const onSave = async () => {
    try {
      const { flxChatAssistantDocSave: r } = await save.mutateAsync({ input: form });
      const problem = payloadError(r, t);
      if (problem || !r?.docs) throw new Error(problem);
      setDocs(r.docs);
      say(t('Document saved'));
      onDone();
    } catch (e) {
      fail(e);
    }
  };
  return (
    <>
      <div className="flxca-formbody">
        <Field label={t('Title')}>{(id) => <Input id={id} autoFocus value={form.title} onChange={(e) => set({ title: e.currentTarget.value })} />}</Field>
        <div className="flxca-grid">
          <Field label={t('Short name')}>{(id) => <Input id={id} value={form.slug} placeholder={t('automatic')} onChange={(e) => set({ slug: e.currentTarget.value })} />}</Field>
          <Choice label={t('Usage')} value={form.mode} options={modes(t)} onChange={(mode) => set({ mode })} />
        </div>
        <Field label={t('Content (Markdown)')}>{(id) => <Textarea id={id} className="flxca-codearea" rows={16} value={form.body} onChange={(e) => set({ body: e.currentTarget.value })} />}</Field>
      </div>
      <div className="flxca-dialog__foot">
        <Button type="button" disabled={save.isPending} aria-busy={save.isPending} onClick={() => void onSave()}>{save.isPending ? t('Saving…') : t('Save')}</Button>
      </div>
    </>
  );
}
