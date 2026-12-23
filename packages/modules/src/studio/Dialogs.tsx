// Dialogs of the Studio screen: gallery picker, Brainstorm, people, settings.
import { useEffect, useRef, useState } from 'react';
import { Check as CheckIcon, Lightbulb, Pencil, Plus, Trash2 } from 'lucide-react';
import { Check } from '@fluxwp/ui';
import { Button, Field, Input, Textarea } from '@fluxwp/ui/reui';
import { useGraphQL } from '@fluxwp/graphql/react';
import { FlxStudioBrainstorm, FlxStudioItems, FlxStudioPersonCreate, FlxStudioPersonDelete, FlxStudioPersonRename, FlxStudioRefCreate, FlxStudioRefDelete, FlxStudioSettingsUpdate } from '@fluxwp/graphql/operations';
import { useQuery } from '@tanstack/react-query';
import { useHost } from '../host';
import { Busy, Choice, IconBtn, Modal, RemoveBtn, Spinner, useT, useUi } from './ui';
import { call, modelsOf, money, refPayload, toKind, uploadFile, type Cfg, type CRef, type Item, type Model, type Workspace } from './lib';

export function GalleryPicker({ onClose, onPick }: { onClose: () => void; onPick: (items: Item[]) => void }) {
  const t = useT();
  const { client, scope } = useGraphQL();
  const [chosen, setChosen] = useState<Map<number, Item>>(new Map());
  const q = useQuery({ queryKey: [scope, 'gql', 'FlxStudioPicker'], queryFn: () => client.request(FlxStudioItems, { first: 100, kind: 'IMAGE' }), staleTime: 0 });
  const rows = (q.data?.flxStudioItems.nodes ?? []).filter((x) => x.state === 'DONE');
  return (
    <Modal
      title={t('Pick references from gallery')}
      size="wide"
      onClose={onClose}
      foot={
        <>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button
            type="button"
            onClick={() => {
              onPick([...chosen.values()]);
              onClose();
            }}
          >
            {t('Add')}
          </Button>
        </>
      }
    >
      <div className="flxst-pick">
        {rows.map((it) => {
          const on = chosen.has(it.databaseId);
          return (
            <Button
              key={it.databaseId}
              type="button"
              variant="ghost"
              size={null}
              className="flxst-tile"
              aria-pressed={on}
              aria-label={it.title || it.prompt.slice(0, 80)}
              onClick={() =>
                setChosen((m) => {
                  const n = new Map(m);
                  if (on) n.delete(it.databaseId);
                  else n.set(it.databaseId, it);
                  return n;
                })
              }
            >
              <img src={it.thumb ?? ''} alt="" loading="lazy" />
              <span className="flxst-ck" aria-hidden="true">
                <CheckIcon size={14} />
              </span>
            </Button>
          );
        })}
      </div>
      {q.isLoading && <Spinner />}
      {!q.isLoading && !rows.length && <p className="flxst-muted">{t('No images yet.')}</p>}
    </Modal>
  );
}

interface IdeaRow {
  title: string;
  prompt: string;
  on: boolean;
}

export function Brainstorm({ ws, cfg, model, refs, brief0, locale, onRun, onClose }: { ws: Workspace; cfg: Cfg; model: Model; refs: CRef[]; brief0: string; locale: string; onRun: (idea: { prompt: string; title: string; batch: string }) => Promise<boolean>; onClose: () => void }) {
  const t = useT();
  const ui = useUi();
  const { client } = useGraphQL();
  const max = Math.max(2, Math.min(8, ws.settings.maxBatch));
  const [brief, setBrief] = useState(brief0);
  const [count, setCount] = useState(Math.min(4, max));
  const [style, setStyle] = useState<'SIMPLE' | 'YOUTUBE'>('SIMPLE');
  const [busy, setBusy] = useState(false);
  const [ideas, setIdeas] = useState<IdeaRow[]>([]);
  const [batch, setBatch] = useState('');
  const [sending, setSending] = useState<{ i: number; n: number } | null>(null);

  const go = async () => {
    if (!brief.trim()) return;
    setBusy(true);
    setIdeas([]);
    try {
      const r = await call(client.request(FlxStudioBrainstorm, { input: { brief, count, style, kind: toKind(cfg.kind), refs: refPayload(refs) } }).then((x) => x.flxStudioBrainstorm));
      setBatch(r.batch ?? '');
      setIdeas((r.ideas ?? []).map((x) => ({ title: x.title, prompt: x.prompt, on: true })));
    } catch (e) {
      ui.fail(e);
    } finally {
      setBusy(false);
    }
  };
  const todo = ideas.filter((x) => x.on && x.prompt.trim());
  const unit = (model.prices.find((x) => x.resolution === cfg.resolution)?.usd ?? 0) * (cfg.kind === 'video' ? cfg.duration || 5 : 1);
  const run = async () => {
    let ok = 0;
    for (let i = 0; i < todo.length; i++) {
      const idea = todo[i];
      if (!idea) continue;
      setSending({ i: i + 1, n: todo.length });
      if (await onRun({ prompt: idea.prompt, title: idea.title, batch })) ok++;
    }
    setSending(null);
    onClose();
    if (ok) ui.toast(t('{n} generations started', { n: ok }));
  };
  const upd = (i: number, patch: Partial<IdeaRow>) => setIdeas((l) => l.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  return (
    <Modal
      title={t('Brainstorm')}
      size="wide"
      onClose={onClose}
      foot={
        <>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('Close')}
          </Button>
          {ideas.length > 0 && (
            <Button type="button" disabled={!todo.length || !!sending} onClick={() => void run()}>
              <span>{sending ? t('Sending {i}/{n}', sending) : t('Generate selected ({n})', { n: todo.length })}</span>
              {!sending && unit > 0 && <small>~{money(unit * todo.length, locale)}</small>}
            </Button>
          )}
        </>
      }
    >
      <p className="flxst-muted">{t('Creates distinct prompts from one idea. Pick the ones you like and generate them in one go. Model and ratio come from the generation bar.')}</p>
      <Field label={t('Idea')}>
        <Textarea rows={3} value={brief} placeholder={t('Describe the idea: e.g. Instagram post for the 11 November tree planting event')} onChange={(e) => setBrief(e.target.value)} />
      </Field>
      <div className="flxst-row">
        <Choice aria-label={t('Number of ideas')} title={t('Number of ideas')} value={count} options={Array.from({ length: max - 1 }, (_, i) => [i + 2, t('{n} ideas', { n: i + 2 })])} onChange={(v) => setCount(+v)} />
        <Choice
          aria-label={t('Style')}
          title={t('Style')}
          value={style}
          options={[
            ['SIMPLE', t('General')],
            ['YOUTUBE', t('YouTube thumbnail')],
          ]}
          onChange={(v) => setStyle(v === 'YOUTUBE' ? 'YOUTUBE' : 'SIMPLE')}
        />
        <span className="flxst-grow" />
        <Button type="button" disabled={busy} aria-busy={busy} onClick={() => void go()}>
          <Busy on={busy} icon={Lightbulb} />
          {t('Generate ideas')}
        </Button>
      </div>
      {busy && <Spinner text={t('Preparing ideas…')} />}
      {ideas.map((idea, i) => (
        <div key={i} className="flxst-idea" data-on={idea.on || undefined}>
          <div className="flxst-idea-h">
            <Check checked={idea.on} onChange={(on) => upd(i, { on })} aria-label={idea.title || t('Idea')} />
            <Input type="text" value={idea.title} aria-label={t('Title')} onChange={(e) => upd(i, { title: e.target.value })} />
          </div>
          <Textarea rows={4} value={idea.prompt} aria-label={t('Idea') + ': ' + idea.title} onChange={(e) => upd(i, { prompt: e.target.value })} />
        </div>
      ))}
    </Modal>
  );
}

export function People({ ws, addNew, onClose, onChanged }: { ws: Workspace; addNew: boolean; onClose: () => void; onChanged: () => void }) {
  const t = useT();
  const ui = useUi();
  const host = useHost();
  const { client } = useGraphQL();
  const run = (p: Promise<unknown>) => p.then(onChanged, (e: unknown) => ui.fail(e));
  const add = async () => {
    const name = await ui.prompt(t('New person'), '', t('Add'));
    if (name) await run(call(client.request(FlxStudioPersonCreate, { input: { name } }).then((x) => x.flxStudioPersonCreate)));
  };
  const addPhotos = (personId: number, name: string, files: File[]) =>
    run(
      Promise.all(
        files.map(async (f) => {
          const uploadId = await uploadFile(host.client, 'flx-studio/reference', f, f.name);
          await call(client.request(FlxStudioRefCreate, { input: { uploadId, personId, role: 'identity', name } }).then((x) => x.flxStudioRefCreate));
        }),
      ),
    );
  // "Add person": the question comes right after the window.
  const addRef = useRef(add);
  addRef.current = add;
  useEffect(() => {
    if (!addNew) return;
    const id = window.setTimeout(() => void addRef.current(), 0);
    return () => window.clearTimeout(id);
  }, [addNew]);
  return (
    <Modal
      title={t('People')}
      size="wide"
      onClose={onClose}
      foot={
        <>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('Close')}
          </Button>
          <Button type="button" onClick={() => void add()}>
            <Plus /> {t('Add person')}
          </Button>
        </>
      }
    >
      {!ws.people.length && <p className="flxst-muted">{t('No people yet. Add a person and upload 1-4 clear face photos; typing @name in the prompt sends them as identity references.')}</p>}
      {ws.people.map((pe) => {
        const mine = pe.ownerId === ws.userId || ws.canManage;
        return (
          <section key={pe.databaseId} className="flxst-pcard" aria-label={pe.name}>
            <div className="flxst-pcard-h">
              <h3>{pe.name}</h3>
              <small className="flxst-muted">{t('{n} photos', { n: pe.photos.length })}</small>
              <span className="flxst-grow" />
              {mine && (
                <IconBtn
                  icon={Pencil}
                  title={t('Rename')}
                  size="icon-sm"
                  onClick={() => {
                    void ui.prompt(t('Person name'), pe.name).then((n) => {
                      if (n) void run(call(client.request(FlxStudioPersonRename, { input: { id: pe.databaseId, name: n } }).then((x) => x.flxStudioPersonRename)));
                    });
                  }}
                />
              )}
              {mine && (
                <IconBtn
                  icon={Trash2}
                  title={t('Delete person')}
                  size="icon-sm"
                  onClick={() => {
                    void ui.confirm(t('Delete {name}?', { name: pe.name }), t('The person and their photos are deleted. Earlier generations stay.'), t('Delete'), true).then((ok) => {
                      if (ok) void run(call(client.request(FlxStudioPersonDelete, { input: { id: pe.databaseId } }).then((x) => x.flxStudioPersonDelete)));
                    });
                  }}
                />
              )}
            </div>
            <div className="flxst-row">
              {pe.photos.map((ph) => (
                <div key={ph.databaseId} className="flxst-pphoto">
                  <img src={ph.thumb} alt="" />
                  {mine && <RemoveBtn title={t('Delete photo')} onClick={() => void run(call(client.request(FlxStudioRefDelete, { input: { id: ph.databaseId } }).then((x) => x.flxStudioRefDelete)))} />}
                </div>
              ))}
              {mine && pe.photos.length < 8 && <AddPhoto onFiles={(files) => void addPhotos(pe.databaseId, pe.name, files)} />}
            </div>
          </section>
        );
      })}
    </Modal>
  );
}

function AddPhoto({ onFiles }: { onFiles: (files: File[]) => void }) {
  const t = useT();
  const file = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button type="button" variant="outline" size={null} className="flxst-ref-add" title={t('Add photo')} aria-label={t('Add photo')} onClick={() => file.current?.click()}>
        <Plus />
      </Button>
      <input
        ref={file}
        type="file"
        hidden
        multiple
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => {
          onFiles(Array.from(e.target.files ?? []));
          e.target.value = '';
        }}
      />
    </>
  );
}

export function SettingsDialog({ ws, onClose, onChanged }: { ws: Workspace; onClose: () => void; onChanged: () => void }) {
  const t = useT();
  const ui = useUi();
  const { client } = useGraphQL();
  const s = ws.settings;
  const [imageModel, setImageModel] = useState(s.imageModel ?? ws.catalog.defaultImage ?? '');
  const [videoModel, setVideoModel] = useState(s.videoModel ?? ws.catalog.defaultVideo ?? '');
  const [textModel, setTextModel] = useState(s.textModel ?? '');
  const [maxCount, setMaxCount] = useState(String(s.maxCount));
  const [maxBatch, setMaxBatch] = useState(String(s.maxBatch));
  const [shared, setShared] = useState(s.sharedPeople);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await call(client.request(FlxStudioSettingsUpdate, { input: { imageModel, videoModel, textModel: textModel.trim(), maxCount: Number(maxCount), maxBatch: Number(maxBatch), sharedPeople: shared } }).then((x) => x.flxStudioSettingsUpdate));
      onChanged();
      onClose();
      ui.toast(t('Settings saved'));
    } catch (e) {
      ui.fail(e);
      setBusy(false);
    }
  };
  const opts = (kind: 'image' | 'video'): Array<[string, string]> => modelsOf(ws, kind).map((m) => [m.id, m.label]);
  return (
    <Modal
      title={t('Studio settings')}
      onClose={onClose}
      foot={
        <>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button type="button" onClick={() => void save()} disabled={busy}>
            {t('Save')}
          </Button>
        </>
      }
    >
      <Field label={t('Default image model')}>
        <Choice value={imageModel} options={opts('image')} onChange={setImageModel} />
      </Field>
      <Field label={t('Default video model')}>
        <Choice value={videoModel} options={opts('video')} onChange={setVideoModel} />
      </Field>
      <Field label={t('Enhance / Brainstorm text model')}>
        <Input type="text" value={textModel} placeholder={t('Empty: Flux AI default')} onChange={(e) => setTextModel(e.target.value)} />
      </Field>
      <div className="flxst-two">
        <Field label={t('Max images per request')}>
          <Input type="number" min={1} max={8} value={maxCount} onChange={(e) => setMaxCount(e.target.value)} />
        </Field>
        <Field label={t('Max brainstorm ideas')}>
          <Input type="number" min={1} max={40} value={maxBatch} onChange={(e) => setMaxBatch(e.target.value)} />
        </Field>
      </div>
      <Check checked={shared} onChange={setShared}>
        {t('Share people with all Studio users')}
      </Check>
      <p className="flxst-muted">
        {t('Keys, providers and the spending limit are in Flux AI & MCP › Settings.')} {ws.setupUrl && <a href={ws.setupUrl}>{t('Flux AI settings')}</a>}
      </p>
    </Modal>
  );
}
