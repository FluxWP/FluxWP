// Instructions of the assistant: the live text, saved versions, and the messages the server writes itself.
import { useRef, useState } from 'react';
import { useFlxMutation, useFlxQuery } from '@fluxwp/graphql/react';
import { FlxChatPromptActivate, FlxChatPromptPreview, FlxChatPromptSave, FlxChatPromptTemplates } from '@fluxwp/graphql/operations';
import { Check, confirmDialog, Loading } from '@fluxwp/ui';
import { Badge, Button, Input, SaveBar, Textarea } from '@fluxwp/ui/reui';
import { FormDialog, Note, Section, useLeaveGuard } from '../../parts';
import { errorText, payloadError, useAdminUrl, useTexts } from '../common';
import { DiffView, TextDialog } from './parts';
import { useStudio, versionLabel, type Version } from './studio';

/** Asks the server for the whole system message and shows it. */
export function useFullText() {
  const { t } = useTexts();
  const { fail } = useStudio();
  const [text, setText] = useState<string | null>(null);
  const preview = useFlxMutation(FlxChatPromptPreview, {});
  const show = async (instructions: string | null, state?: unknown) => {
    try {
      const { flxChatPromptPreview: r } = await preview.mutateAsync({ input: { text: instructions, state } });
      const problem = payloadError(r, t);
      if (problem) throw new Error(problem);
      setText(r?.text ?? '');
    } catch (e) {
      fail(e);
    }
  };
  const dialog = text !== null && <TextDialog title={t('Full text sent to the model (sample chat)')} text={text} onClose={() => setText(null)} />;
  return { show, dialog, busy: preview.isPending };
}

export function PromptTab() {
  const { t } = useTexts();
  const studio = useStudio();
  const { data, say, fail, setPrompt, testWith, textOf } = studio;
  const live = data.prompt.text;
  const [typed, setTyped] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [publish, setPublish] = useState(true);
  const [diff, setDiff] = useState<{ title: string; before: string; after: string } | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const full = useFullText();
  const save = useFlxMutation(FlxChatPromptSave, {});
  const activate = useFlxMutation(FlxChatPromptActivate, {});
  const text = typed ?? live;
  const dirty = text !== live || note.trim() !== '';
  const busy = save.isPending || activate.isPending;
  useLeaveGuard(dirty);

  const onSave = async () => {
    try {
      const { flxChatPromptSave: r } = await save.mutateAsync({ input: { text, note, activate: publish } });
      const problem = payloadError(r, t);
      if (problem || !r?.prompt) throw new Error(problem);
      setPrompt(r.prompt);
      setTyped(null);
      setNote('');
      say(t('New version saved'));
    } catch (e) {
      fail(e);
    }
  };
  const onPublish = async (id: string) => {
    try {
      const { flxChatPromptActivate: r } = await activate.mutateAsync({ input: { id } });
      const problem = payloadError(r, t);
      if (problem || !r?.prompt) throw new Error(problem);
      setPrompt(r.prompt);
      say(t('Published'));
    } catch (e) {
      fail(e);
    }
  };
  const withText = (v: Version | null, work: (text: string) => void) => void textOf(v?.id ?? '').then(work, fail);
  const edit = async (v: Version | null) => {
    if (text !== live && !(await confirmDialog(t('Replace the text you are editing?')))) return;
    withText(v, (next) => {
      setTyped(next);
      area.current?.focus();
    });
  };

  return (
    <div className="flxca-cols">
      <div className="flx-stack">
        <Section
          title={t('Assistant instructions')}
          description={t("The main text describing how the assistant talks and the flow. Prices, donation types, bank details and what is known about the contact are added automatically on every reply. {brand} becomes the organisation name and {{belge:kisa-ad}} becomes that document's content.")}
        >
          <Textarea ref={area} className="flxca-codearea" rows={22} spellCheck={false} aria-label={t('Assistant instructions')} value={text} onChange={(e) => setTyped(e.currentTarget.value)} />
          <div className="flxpt-row">
            <Button type="button" variant="outline" disabled={full.busy} onClick={() => void full.show(text)}>{t('Show the full text sent to the model')}</Button>
            <Button type="button" variant="outline" onClick={() => testWith(text, t('Unsaved text'))}>{t('Test with this text')}</Button>
          </div>
          <Input value={note} placeholder={t('Change note (e.g. Added sacrifice question)')} aria-label={t('Change note (e.g. Added sacrifice question)')} onChange={(e) => setNote(e.currentTarget.value)} />
          <SaveBar
            label={t('Save as new version')}
            busyLabel={t('Saving…')}
            resetLabel={t('Undo')}
            dirtyLabel={t('You have unsaved changes')}
            dirty={dirty}
            busy={busy}
            disabled={!text.trim()}
            onSave={() => void onSave()}
            onReset={() => { setTyped(null); setNote(''); }}
          >
            <Check checked={publish} onChange={setPublish}>{t('Publish now')}</Check>
          </SaveBar>
        </Section>
        <ReadyMessages />
      </div>
      <Section title={t('Versions')}>
        <ul className="flxca-rows flxca-versions">
          {[...data.prompt.versions, null].map((v) => {
            const id = v?.id ?? '';
            const isLive = id === data.prompt.active;
            const name = versionLabel(v, t);
            return (
              <li key={id || 'builtin'}>
                <span className="flxpt-row"><strong>{name}</strong>{isLive && <Badge variant="success-light">{t('Live')}</Badge>}</span>
                <small>{v ? [v.by, v.at?.label].filter(Boolean).join(' · ') : t('Text that ships with the plugin')}</small>
                <div className="flxpt-row">
                  <Button type="button" variant="link" size={null} aria-label={t('Edit') + ': ' + name} onClick={() => void edit(v)}>{t('Edit')}</Button>
                  <Button type="button" variant="link" size={null} aria-label={t('Show diff') + ': ' + name} onClick={() => withText(v, (after) => setDiff({ title: t('Diff: live → {v}', { v: name }), before: live, after }))}>{t('Show diff')}</Button>
                  <Button type="button" variant="link" size={null} aria-label={t('Test') + ': ' + name} onClick={() => withText(v, (next) => testWith(next, name))}>{t('Test')}</Button>
                  {!isLive && <Button type="button" variant="link" size={null} aria-label={t('Publish') + ': ' + name} disabled={busy} onClick={() => void onPublish(id)}>{t('Publish')}</Button>}
                </div>
              </li>
            );
          })}
        </ul>
      </Section>
      {diff && (
        <FormDialog title={diff.title} size="lg" onClose={() => setDiff(null)}>
          <DiffView before={diff.before} after={diff.after} />
        </FormDialog>
      )}
      {full.dialog}
    </div>
  );
}

function ReadyMessages() {
  const { t } = useTexts();
  const admin = useAdminUrl();
  const q = useFlxQuery(FlxChatPromptTemplates, {}, { staleTime: 60_000 });
  return (
    <Section
      title={t('Ready-made messages sent by the server')}
      description={<>{t('The model does not write these; they are generated from your settings.')} <a href={admin('flx-chat-ayarlar&tab=ai')}>{t('Change in settings')}</a></>}
    >
      {!q.data ? (
        q.isError ? <Note kind="bad">{errorText(q.error, t)}</Note> : <Loading />
      ) : (
        q.data.flxChatPromptTemplates.map((x) => (
          <details key={x.key} className="flxca-details">
            <summary>{x.label}</summary>
            <pre className="flxca-pre">{x.text || t('(empty)')}</pre>
          </details>
        ))
      )}
    </Section>
  );
}
