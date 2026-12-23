// The generation bar: references, prompt, model picker, settings, Enhance, Brainstorm, templates.
import { useEffect, useId, useRef, useState, type DragEvent, type KeyboardEvent } from 'react';
import { Check as CheckIcon, ChevronDown, ChevronLeft, ChevronRight, Image, LayoutGrid, LayoutTemplate, Lightbulb, Plus, Sparkles, Star, Trash2, Undo2, Upload, User, Video } from 'lucide-react';
import { Check } from '@fluxwp/ui';
import { Button, Field, Input, Popover, PopoverAnchor, PopoverContent, PopoverTrigger, Segmented, Textarea } from '@fluxwp/ui/reui';
import { useGraphQL } from '@fluxwp/graphql/react';
import { FlxStudioEnhance, FlxStudioRefCreate, FlxStudioRefUpdate, FlxStudioTemplateCreate, FlxStudioTemplateDelete } from '@fluxwp/graphql/operations';
import { useHost } from '../host';
import { ActionMenu, Busy, Choice, IconBtn, Modal, RemoveBtn, useT, useUi, type MenuItem } from './ui';
import { GalleryPicker } from './Dialogs';
import { call, modelsOf, priceOf, providerLabel, qualityLabel, refPayload, roleLabel, ROLE_KEYS, money, norm, toKind, uploadFile, type Cfg, type CRef, type Item, type Model, type Person, type Template, type Workspace } from './lib';

const IMG_TYPES = /^image\/(png|jpeg|webp|gif)$/;
const range = (a: number, b: number): number[] => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);

export interface ComposerProps {
  ws: Workspace;
  cfg: Cfg;
  model: Model;
  setCfg: (patch: Partial<Cfg>) => void;
  refs: CRef[];
  setRefs: (f: (r: CRef[]) => CRef[]) => void;
  addRef: (r: CRef) => void;
  items: Item[];
  generating: boolean;
  locale: string;
  onGenerate: () => void;
  onBrainstorm: () => void;
  onApplyTemplate: (tp: Template) => void;
  onChanged: () => void;
}

export function Composer(p: ComposerProps) {
  const { ws, cfg: c, model: m, setCfg, refs, setRefs, addRef, locale } = p;
  const t = useT();
  const ui = useUi();
  const host = useHost();
  const { client } = useGraphQL();
  const ta = useRef<HTMLTextAreaElement>(null);
  const [drop, setDrop] = useState(false);
  const [undo, setUndo] = useState<string | null>(null);
  const [enhancing, setEnhancing] = useState(false);
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  /** People offered while `@name` is typed; `active` is the one the arrow keys chose. */
  const [mention, setMention] = useState<{ hits: Person[]; from: number; to: number; active: number } | null>(null);
  const listId = useId();
  const [models, setModels] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const el = ta.current;
    if (!el) return;
    el.style.height = 'auto';
    const lh = parseFloat(getComputedStyle(el).lineHeight) || 22;
    el.style.height = Math.min(lh * 2 + 12, el.scrollHeight + 2) + 'px';
  }, [c.prompt]);
  useEffect(() => {
    if (undo === null) return;
    const id = window.setTimeout(() => setUndo(null), 15000);
    return () => window.clearTimeout(id);
  }, [undo]);

  const textOk = ws.aiText;
  const prov = c.provider && c.provider !== 'auto' ? c.provider : m.auto || m.providers[0] || '';
  const price = priceOf(m, c);
  const list = modelsOf(ws, c.kind);

  const uploadRefs = (files: File[]) => {
    const ok = files.filter((f) => IMG_TYPES.test(f.type));
    if (!ok.length) return ui.toast(t('Only PNG, JPEG, WebP or GIF can be added.'), 'error');
    for (const f of ok) {
      const key = 'tmp' + Math.random().toString(36).slice(2);
      const tmp: CRef = { type: 'REF', id: key, role: '', name: f.name, thumb: URL.createObjectURL(f) };
      setRefs((l) => [...l, tmp]);
      void (async () => {
        try {
          const uploadId = await uploadFile(host.client, 'flx-studio/reference', f, f.name);
          const r = await call(client.request(FlxStudioRefCreate, { input: { uploadId, name: f.name.replace(/\.[^.]+$/, '') } }).then((x) => x.flxStudioRefCreate));
          const ref = r.ref;
          if (!ref) throw new Error('');
          setRefs((l) => l.map((x) => (x.id === key ? { ...x, id: ref.databaseId, thumb: ref.thumb, name: ref.name } : x)));
          p.onChanged();
        } catch (e) {
          setRefs((l) => l.filter((x) => x.id !== key));
          ui.fail(e);
        }
      })();
    }
  };

  const roleMenu = (r: CRef): MenuItem[] => {
    const items: MenuItem[] = ROLE_KEYS.map((k) => ({ label: roleLabel(t, k), checked: r.role === k, onClick: () => setRefs((l) => l.map((x) => (x === r ? { ...x, role: k } : x))) }));
    if (r.type === 'REF' && typeof r.id === 'number') {
      const id = r.id;
      items.push({ sep: true }, {
        icon: Star,
        label: t('Save to references'),
        onClick: () => {
          void call(client.request(FlxStudioRefUpdate, { input: { id, saved: true, role: r.role } }).then((x) => x.flxStudioRefUpdate)).then(
            () => {
              p.onChanged();
              ui.toast(t('Saved'));
            },
            ui.fail,
          );
        },
      });
    }
    return items;
  };

  const refMenu = (): MenuItem[] => {
    const saved = ws.refs.filter((r) => r.saved && !r.personId);
    const items: MenuItem[] = [
      { icon: Upload, label: t('Upload file'), onClick: () => fileInput.current?.click() },
      { icon: LayoutGrid, label: t('Pick from gallery'), onClick: () => setPicking(true) },
    ];
    if (ws.people.length) {
      items.push({ head: t('People') });
      for (const pe of ws.people) {
        const photo = pe.photos[0];
        items.push({ icon: User, label: pe.name, hint: pe.photos.length ? t('{n} photos', { n: pe.photos.length }) : t('no photos'), disabled: !pe.photos.length, onClick: () => addRef({ type: 'PERSON', id: pe.databaseId, role: '', name: pe.name, thumb: photo?.thumb ?? '' }) });
      }
    }
    if (saved.length) {
      items.push({ head: t('Saved references') });
      for (const r of saved.slice(0, 12)) items.push({ icon: Image, label: r.name || roleLabel(t, r.role ?? '') || t('Reference'), onClick: () => addRef({ type: 'REF', id: r.databaseId, role: r.role ?? '', name: r.name, thumb: r.thumb }) });
    }
    return items;
  };

  const templateMenu = (): MenuItem[] => {
    const items: MenuItem[] = ws.templates.map((tp) => ({ icon: LayoutTemplate, label: tp.name, hint: tp.shared ? t('team') : '', onClick: () => p.onApplyTemplate(tp) }));
    if (!items.length) items.push({ label: t('No templates yet'), disabled: true });
    items.push({ sep: true }, { icon: Plus, label: t('Save current settings'), onClick: () => setSaving(true) });
    if (ws.templates.length) items.push({ icon: Trash2, label: t('Delete template…'), onClick: () => setDeleting(true) });
    return items;
  };

  const findMention = (el: HTMLTextAreaElement) => {
    const to = el.selectionStart;
    const mm = /(^|\s)@([^\s@]{0,30})$/.exec(el.value.slice(0, to));
    if (!mm || !ws.people.length) return setMention(null);
    const q = norm(mm[2] ?? '', locale);
    const hits = ws.people.filter((x) => norm(x.name, locale).startsWith(q) || norm(x.name, locale).includes(' ' + q)).slice(0, 8);
    setMention(hits.length ? { hits, from: to - (mm[2] ?? '').length - 1, to, active: -1 } : null);
  };
  const pickMention = (pe: Person) => {
    const el = ta.current;
    if (!el || !mention) return;
    setMention(null);
    setCfg({ prompt: el.value.slice(0, mention.from) + '@' + pe.name + ' ' + el.value.slice(mention.to) });
    el.focus();
    const pos = mention.from + pe.name.length + 2;
    window.setTimeout(() => el.setSelectionRange(pos, pos), 0);
    const photo = pe.photos[0];
    if (photo) addRef({ type: 'PERSON', id: pe.databaseId, role: '', name: pe.name, thumb: photo.thumb });
    else ui.toast(t('{name} has no photos; add some in Manage people', { name: pe.name }), 'error');
  };
  const promptKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      p.onGenerate();
      return;
    }
    if (!mention || e.nativeEvent.isComposing) return;
    const n = mention.hits.length;
    const pe = mention.hits[mention.active];
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') setMention({ ...mention, active: e.key === 'ArrowDown' ? (mention.active + 1) % n : (mention.active <= 0 ? n : mention.active) - 1 });
    else if (e.key === 'Enter' && pe) pickMention(pe);
    else return;
    e.preventDefault();
  };

  const enhance = async () => {
    const draft = c.prompt;
    if (!draft.trim()) return ui.toast(t('Write a short draft first.'), 'error');
    setEnhancing(true);
    try {
      const r = await call(client.request(FlxStudioEnhance, { input: { prompt: draft, mode: c.kind === 'video' ? 'VIDEO' : 'IMAGE', refs: refPayload(refs), modelLabel: m.label } }).then((x) => x.flxStudioEnhance));
      setCfg({ prompt: r.prompt ?? draft, enhanced: true, draft });
      ui.toast(t('Prompt enhanced'));
      setUndo(draft);
    } catch (e) {
      ui.fail(e);
    } finally {
      setEnhancing(false);
    }
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDrop(false);
    const raw = e.dataTransfer.getData('application/x-flxst-items');
    if (raw) {
      try {
        for (const id of JSON.parse(raw) as number[]) {
          const it = p.items.find((x) => x.databaseId === id);
          if (it && it.kind === 'IMAGE' && it.state === 'DONE') addRef({ type: 'ITEM', id, role: '', name: it.title, thumb: it.thumb ?? '' });
        }
      } catch {
        /* not ours */
      }
      return;
    }
    const files = Array.from(e.dataTransfer.files);
    if (files.length) uploadRefs(files);
  };

  const maxRefs = m.maxRefs || 14;
  const maxCount = Math.min(ws.settings.maxCount, m.maxCount);

  return (
    <div
      className={'flxst-composer' + (drop ? ' is-drop' : '')}
      onDragOver={(e) => {
        e.preventDefault();
        setDrop(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrop(false);
      }}
      onDrop={onDrop}
    >
      <input
        ref={fileInput}
        type="file"
        hidden
        multiple
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={(e) => {
          uploadRefs(Array.from(e.target.files ?? []));
          e.target.value = '';
        }}
      />
      <div className="flxst-compose-top">
        <div className="flxst-refs">
          {refs.map((r, i) => (
            <div key={`${r.type}-${r.id}`} className="flxst-ref" title={r.name || roleLabel(t, r.role)}>
              {r.thumb ? <img src={r.thumb} alt="" /> : <span className="flxst-av">{(r.name || '?').charAt(0)}</span>}
              {r.type === 'PERSON' ? (
                <span className="flxst-ref-n">@{r.name}</span>
              ) : (
                <ActionMenu items={() => roleMenu(r)}>
                  <Button type="button" variant="ghost" size={null} className="flxst-ref-role">
                    <span>{roleLabel(t, r.role)}</span>
                  </Button>
                </ActionMenu>
              )}
              <RemoveBtn title={t('Remove')} onClick={() => setRefs((l) => l.filter((_, j) => j !== i))} />
            </div>
          ))}
          <ActionMenu items={refMenu}>
            <Button type="button" variant="outline" size={null} className="flxst-ref-add" title={t('Add reference')} aria-label={t('Add reference')}>
              <Plus />
            </Button>
          </ActionMenu>
          {refs.length > 0 && (
            <small className="flxst-muted">
              {refs.length} / {maxRefs}
            </small>
          )}
        </div>
        <div className="flxst-opts">
          {m.aspects.length > 0 && <Choice size="sm" aria-label={t('Aspect ratio')} title={t('Aspect ratio')} value={c.aspect} options={m.aspects.map((a) => [a, a === 'adaptive' ? t('Adaptive') : a])} onChange={(v) => setCfg({ aspect: v })} />}
          {m.resolutions.length > 0 && <Choice size="sm" aria-label={t('Resolution')} title={t('Resolution')} value={c.resolution} options={m.resolutions.map((r) => [r, r])} onChange={(v) => setCfg({ resolution: v })} />}
          {m.qualities.length > 0 && <Choice size="sm" aria-label={t('Quality')} title={t('Quality')} value={c.quality} options={m.qualities.map((q) => [q, qualityLabel(t, q)])} onChange={(v) => setCfg({ quality: v })} />}
          {c.kind === 'image' && m.maxCount > 1 && <Choice size="sm" aria-label={t('Count')} title={t('Count')} value={c.count} options={range(1, maxCount).map((n) => [n, '×' + n])} onChange={(v) => setCfg({ count: +v })} />}
          {c.kind === 'video' && m.durationMin !== null && m.durationMax !== null && <Choice size="sm" aria-label={t('Duration')} title={t('Duration')} value={c.duration} options={range(m.durationMin, m.durationMax).map((n) => [n, n + ' s'])} onChange={(v) => setCfg({ duration: +v })} />}
          {c.kind === 'video' && (
            <Check checked={c.audio} onChange={(audio) => setCfg({ audio })}>
              {t('Audio')}
            </Check>
          )}
        </div>
      </div>
      <Popover open={!!mention} onOpenChange={(open) => !open && setMention(null)}>
        <PopoverAnchor asChild>
          <div className="flxst-compose-main">
            <Textarea
              ref={ta}
              className="flxst-prompt"
              rows={1}
              value={c.prompt}
              aria-label={t('Describe what to generate.')}
              aria-autocomplete="list"
              aria-controls={mention ? listId : undefined}
              aria-activedescendant={mention && mention.active >= 0 ? `${listId}-${mention.active}` : undefined}
              placeholder={c.kind === 'video' ? t('What happens in the video? Subject, motion, camera… (add people with @)') : t('What do you want to create? (add people with @, drop images here)')}
              onChange={(e) => {
                setCfg({ prompt: e.target.value });
                findMention(e.target);
              }}
              onKeyDown={promptKey}
              onPaste={(e) => {
                const files = Array.from(e.clipboardData.files).filter((f) => /^image\//.test(f.type));
                if (files.length) {
                  e.preventDefault();
                  uploadRefs(files);
                }
              }}
            />
            {undo !== null && (
              <Button
                type="button"
                variant="outline"
                size="xs"
                className="flxst-undo"
                onClick={() => {
                  setCfg({ prompt: undo, enhanced: false, draft: '' });
                  setUndo(null);
                }}
              >
                <Undo2 />
                {t('Back to draft')}
              </Button>
            )}
          </div>
        </PopoverAnchor>
        {/* The text field keeps the focus: the list only stands next to it. */}
        <PopoverContent
          className="flxst-pick-list"
          align="start"
          aria-label={t('People')}
          data-flxa-nodim=""
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onFocusOutside={(e) => e.preventDefault()}
          onPointerDownOutside={(e) => ta.current?.contains(e.target as Node) && e.preventDefault()}
        >
          <div id={listId} role="listbox" aria-label={t('People')}>
            {mention?.hits.map((pe, i) => (
              <Button key={pe.databaseId} id={`${listId}-${i}`} type="button" variant="ghost" className="flxst-pick-row" role="option" aria-selected={i === mention.active} tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={() => pickMention(pe)}>
                <User />
                <span>{pe.name}</span>
                <small>{t('{n} photos', { n: pe.photos.length })}</small>
              </Button>
            ))}
          </div>
        </PopoverContent>
      </Popover>
      <div className="flxst-compose-foot">
        <div className="flxst-ctrls">
          <Segmented
            size="sm"
            aria-label={t('Generate')}
            className="flxst-kinds"
            value={c.kind}
            onValueChange={(kind) => setCfg({ kind, model: '' })}
            options={[
              { value: 'image', label: <span>{t('Image')}</span>, icon: <Image />, title: t('Image') },
              { value: 'video', label: <span>{t('Video')}</span>, icon: <Video />, title: t('Video') },
            ]}
          />
          {list.length ? (
            <Popover open={models} onOpenChange={setModels}>
              <PopoverTrigger asChild>
                <Button type="button" variant="outline" size="sm" className="flxst-model" title={t('Provider and model')}>
                  {prov && <small>{providerLabel(ws, prov)}</small>}
                  <span>{m.label || t('Choose model')}</span>
                  <ChevronDown />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="flxst-pick-list" align="start" aria-label={t('Provider and model')} data-flxa-modal="" data-flxa-nodim="">
                <ModelPicker
                  ws={ws}
                  cfg={c}
                  model={m}
                  list={list}
                  onPick={(id, pv) => {
                    setCfg({ model: id, provider: pv });
                    setModels(false);
                  }}
                />
              </PopoverContent>
            </Popover>
          ) : (
            <span className="flxst-muted">{t('No models')}</span>
          )}
        </div>
        <div className="flxst-acts">
          <ActionMenu items={templateMenu}>
            <IconBtn icon={LayoutTemplate} title={t('Templates')} />
          </ActionMenu>
          <Button type="button" variant="outline" className="flxst-act" onClick={p.onBrainstorm} disabled={!textOk} aria-label={t('Brainstorm')} title={textOk ? t('Several different prompts from one idea') : t('Flux AI text model is not ready')}>
            <Lightbulb />
            <span>{t('Brainstorm')}</span>
          </Button>
          <Button type="button" variant="outline" className="flxst-act" onClick={() => void enhance()} disabled={!textOk || enhancing} aria-busy={enhancing} aria-label={t('Enhance')} title={textOk ? t('Turn the draft into a detailed prompt for the model') : t('Flux AI text model is not ready')}>
            <Busy on={enhancing} icon={Sparkles} />
            <span>{t('Enhance')}</span>
          </Button>
          <Button type="button" size="lg" className="flxst-gen" onClick={p.onGenerate} disabled={!m.providers.length || p.generating} aria-busy={p.generating} title={t('Generate (Ctrl/⌘+Enter)')}>
            <Busy on={p.generating} icon={Sparkles} />
            <span>{t('Generate')}</span>
            {price > 0 && <small>~{money(price, locale)}</small>}
          </Button>
        </div>
      </div>
      {picking && <GalleryPicker onClose={() => setPicking(false)} onPick={(its) => its.forEach((it) => addRef({ type: 'ITEM', id: it.databaseId, role: '', name: it.title, thumb: it.thumb ?? '' }))} />}
      {saving && <SaveTemplate cfg={c} refs={refs} prompt={c.prompt} onClose={() => setSaving(false)} onSaved={p.onChanged} />}
      {deleting && <TemplateList ws={ws} onClose={() => setDeleting(false)} onChanged={p.onChanged} />}
    </div>
  );
}

function ModelPicker({ ws, cfg: c, model: cur, list, onPick }: { ws: Workspace; cfg: Cfg; model: Model; list: Model[]; onPick: (id: string, provider: string) => void }) {
  const t = useT();
  const active = c.provider && c.provider !== 'auto' ? c.provider : cur.auto || '';
  const [step, setStep] = useState<string>(active);
  const provs = ws.catalog.providers.filter((pr) => list.some((x) => (x.routes.length ? x.routes : x.providers).includes(pr.id))).sort((a, b) => Number(b.ready) - Number(a.ready));
  const label = (id: string) => providerLabel(ws, id);
  const routes = (x: Model) => (x.routes.length ? x.routes : x.providers);
  // The list changes in place: the focus follows it.
  const box = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else box.current?.querySelector('button')?.focus();
  }, [step]);
  if (!step) {
    return (
      <div ref={box}>
        <h4>{t('Provider')}</h4>
        {provs.map((pr) => (
          <Button key={pr.id} type="button" variant="ghost" className="flxst-pick-row" aria-current={pr.id === active || undefined} data-off={!pr.ready || undefined} onClick={() => setStep(pr.id)}>
            <span>{pr.label}</span>
            <small>{pr.ready ? t('{n} models', { n: list.filter((x) => routes(x).includes(pr.id)).length }) : t('no key')}</small>
            <ChevronRight className="flxst-flip" />
          </Button>
        ))}
      </div>
    );
  }
  return (
    <div ref={box}>
      <Button type="button" variant="ghost" size="sm" className="flxst-pick-row is-back" onClick={() => setStep('')}>
        <ChevronLeft className="flxst-flip" />
        <span>{label(step)}</span>
      </Button>
      {list
        .filter((x) => routes(x).includes(step))
        .map((x) => {
          const ok = x.providers.includes(step);
          const on = x.id === c.model && step === active;
          return (
            <Button key={x.id} type="button" variant="ghost" className="flxst-pick-row" aria-current={on || undefined} disabled={!ok} title={ok ? undefined : t('No {p} key (Flux AI & MCP › Settings › Images and video).', { p: label(step) })} onClick={() => onPick(x.id, step)}>
              <span>{x.label}</span>
              {on && <CheckIcon />}
            </Button>
          );
        })}
    </div>
  );
}

function SaveTemplate({ cfg: c, refs, prompt, onClose, onSaved }: { cfg: Cfg; refs: CRef[]; prompt: string; onClose: () => void; onSaved: () => void }) {
  const t = useT();
  const ui = useUi();
  const { client } = useGraphQL();
  const [name, setName] = useState('');
  const [shared, setShared] = useState(false);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!name.trim()) return;
    setBusy(true);
    try {
      await call(
        client
          .request(FlxStudioTemplateCreate, { input: { name: name.trim(), shared, prompt, params: { kind: toKind(c.kind), model: c.model, aspect: c.aspect, resolution: c.resolution, quality: c.quality, count: c.count, duration: c.duration, audio: c.audio, refs: refPayload(refs) } } })
          .then((x) => x.flxStudioTemplateCreate),
      );
      onSaved();
      onClose();
      ui.toast(t('Template saved'));
    } catch (e) {
      ui.fail(e);
      setBusy(false);
    }
  };
  return (
    <Modal
      title={t('Save as template')}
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
      <Field label={t('Name')}>
        <Input type="text" value={name} placeholder={t('E.g. Event poster 4:5')} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void save()} />
      </Field>
      <Check checked={shared} onChange={setShared}>
        {t('Share with team')}
      </Check>
      <p className="flxst-muted">{t('Prompt, model, ratio, resolution and references are saved.')}</p>
    </Modal>
  );
}

function TemplateList({ ws, onClose, onChanged }: { ws: Workspace; onClose: () => void; onChanged: () => void }) {
  const t = useT();
  const ui = useUi();
  const { client } = useGraphQL();
  const [list, setList] = useState(ws.templates);
  return (
    <Modal title={t('Templates')} onClose={onClose}>
      <ul className="flxst-list">
        {list.map((tp) => {
          const mine = tp.ownerId === ws.userId || ws.canManage;
          return (
            <li key={tp.databaseId}>
              <LayoutTemplate size={16} aria-hidden="true" />
              <span className="flxst-grow">{tp.name}</span>
              {mine && (
                <IconBtn
                  icon={Trash2}
                  title={t('Delete')}
                  size="icon-sm"
                  aria-label={t('Delete') + ': ' + tp.name}
                  onClick={() => {
                    void call(client.request(FlxStudioTemplateDelete, { input: { id: tp.databaseId } }).then((x) => x.flxStudioTemplateDelete)).then((r) => {
                      setList(r.templates ?? []);
                      onChanged();
                    }, ui.fail);
                  }}
                />
              )}
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}
