// Confirm, prompt and toast. The runtime calls these; both the desktop panel and wp-embed render <RenderOverlays />.
import { useEffect, useState, type ComponentProps } from 'react';
import { create } from 'zustand';
import type { FormField } from '@fluxwp/manifest';
import type { ConfirmRequest, RendererUI } from '@fluxwp/runtime';
import { Check, Select, useOpener, useOverlay } from '@fluxwp/ui';
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Field, Input, SelectField, SelectOption, Textarea, useToasts } from '@fluxwp/ui/reui';

interface ConfirmState extends ConfirmRequest {
  resolve: (ok: boolean) => void;
}

interface PromptState {
  title: string;
  fields: FormField[];
  resolve: (v: Record<string, unknown> | null) => void;
}

interface ToastState {
  id: number;
  message: string;
  tone: 'ok' | 'error';
}

interface OverlayStore {
  confirm: ConfirmState | null;
  prompt: PromptState | null;
  /** Messages not shown yet; <RenderOverlays /> takes them. */
  toasts: ToastState[];
  ask: (req: ConfirmRequest) => Promise<boolean>;
  askPrompt: (req: { title: string; fields: FormField[] }) => Promise<Record<string, unknown> | null>;
  push: (message: string, tone: 'ok' | 'error') => void;
}

let toastSeq = 0;

export const overlayStore = create<OverlayStore>((set, get) => ({
  confirm: null,
  prompt: null,
  toasts: [],
  ask: (req) =>
    new Promise((resolve) => {
      get().confirm?.resolve(false);
      set({ confirm: { ...req, resolve } });
    }),
  askPrompt: (req) =>
    new Promise((resolve) => {
      get().prompt?.resolve(null);
      set({ prompt: { ...req, resolve } });
    }),
  push: (message, tone) => set({ toasts: [...get().toasts, { id: ++toastSeq, message, tone }] }),
}));

/** Renderer UI port. `t` translates the Cancel / fallback labels. */
export function webUI(t: (key: string) => string): RendererUI {
  return {
    confirm: (req) => overlayStore.getState().ask(req),
    prompt: (req) => overlayStore.getState().askPrompt(req),
    toast: (message, tone = 'ok') => overlayStore.getState().push(message, tone),
    copy: async (text) => {
      await navigator.clipboard?.writeText(text);
    },
    share: async ({ text, url }) => {
      const data = { text, url };
      if (navigator.share) await navigator.share(data).catch(() => undefined);
      else await navigator.clipboard?.writeText([text, url].filter(Boolean).join('\n'));
    },
    // desktop has no haptic engine; the field exists so the runtime can call it
    haptic: () => undefined,
  };
}

type Values = Record<string, unknown>;

/** More options than this get a list with a search box. */
const LONG_LIST = 12;

/** One choice out of the options of a manifest field; the empty row clears it. */
export function Choice({ value, onChange, options, empty = '', ...props }: {
  value: string;
  onChange: (value: string) => void;
  options: readonly { value: string; label: string }[];
  empty?: string;
  'aria-invalid'?: boolean;
  'aria-required'?: boolean;
} & Pick<ComponentProps<typeof SelectField>, 'id' | 'disabled' | 'className' | 'aria-label' | 'aria-describedby'>) {
  if (options.length > LONG_LIST) return <Select {...props} value={value} onChange={onChange} options={[{ value: '', label: empty }, ...options]} />;
  return (
    <SelectField {...props} value={value} onValueChange={onChange}>
      <SelectOption value="">{empty}</SelectOption>
      {options.filter((o) => o.value !== '').map((o) => <SelectOption key={o.value} value={o.value}>{o.label}</SelectOption>)}
    </SelectField>
  );
}

function PromptFields({ fields, values, onChange }: { fields: FormField[]; values: Values; onChange: (name: string, value: unknown) => void }) {
  return (
    <div className="fx-stack">
      {fields.map((f) => {
        const value = String(values[f.name] ?? '');
        if (f.type === 'switch') return <Check key={f.name} switch checked={!!values[f.name]} onChange={(on) => onChange(f.name, on)}>{f.label}</Check>;
        return (
          <Field key={f.name} label={f.label}>
            {f.type === 'textarea' ? (
              <Textarea value={value} rows={3} onChange={(e) => onChange(f.name, e.target.value)} />
            ) : f.type === 'select' && Array.isArray(f.options) ? (
              <Choice value={value} onChange={(v) => onChange(f.name, v)} options={f.options} />
            ) : (
              <Input value={value} onChange={(e) => onChange(f.name, e.target.value)} />
            )}
          </Field>
        );
      })}
    </div>
  );
}

function ConfirmDialog({ req, t, onClose }: { req: ConfirmState; t: (key: string) => string; onClose: (ok: boolean) => void }) {
  const opener = useOpener();
  // The embedded web view lies above the page: it steps aside while the question is open.
  useEffect(() => useOverlay.getState().pushOverlay(), []);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose(false)}>
      <DialogContent ref={opener.ref} role="alertdialog" className="fx-dialog" showCloseButton={false} onCloseAutoFocus={opener.restore} {...(req.body ? {} : { 'aria-describedby': undefined })}>
        <DialogHeader>
          <DialogTitle>{req.title}</DialogTitle>
          {req.body && <DialogDescription>{req.body}</DialogDescription>}
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onClose(false)}>{t('desktop.cancel')}</Button>
          <Button type="button" variant={req.tone === 'danger' ? 'destructive' : 'default'} onClick={() => onClose(true)}>{req.ok || t('action.confirm')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PromptDialog({ req, t, onClose }: { req: PromptState; t: (key: string) => string; onClose: (v: Values | null) => void }) {
  const opener = useOpener();
  const [values, setValues] = useState<Values>(() => Object.fromEntries(req.fields.map((f) => [f.name, f.default ?? (f.type === 'switch' ? false : '')])));
  useEffect(() => useOverlay.getState().pushOverlay(), []);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose(null)}>
      <DialogContent ref={opener.ref} className="fx-dialog" showCloseButton={false} aria-describedby={undefined} onCloseAutoFocus={opener.restore}>
        <form
          className="fx-stack"
          onSubmit={(e) => {
            e.preventDefault();
            onClose(values);
          }}
        >
          <DialogHeader><DialogTitle>{req.title}</DialogTitle></DialogHeader>
          <PromptFields fields={req.fields} values={values} onChange={(name, value) => setValues((v) => ({ ...v, [name]: value }))} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onClose(null)}>{t('desktop.cancel')}</Button>
            <Button type="submit">{t('action.confirm')}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function RenderOverlays({ t }: { t: (key: string) => string }) {
  const confirm = overlayStore((s) => s.confirm);
  const prompt = overlayStore((s) => s.prompt);
  const waiting = overlayStore((s) => s.toasts);
  const { toast, toasts } = useToasts();
  useEffect(() => {
    if (!waiting.length) return;
    for (const item of waiting) toast(item.message, item.tone);
    overlayStore.setState({ toasts: [] });
  }, [waiting, toast]);

  return (
    <div className="fx-overlays flx-reui">
      {confirm && (
        <ConfirmDialog
          req={confirm}
          t={t}
          onClose={(ok) => {
            confirm.resolve(ok);
            overlayStore.setState({ confirm: null });
          }}
        />
      )}
      {prompt && (
        <PromptDialog
          req={prompt}
          t={t}
          onClose={(v) => {
            prompt.resolve(v);
            overlayStore.setState({ prompt: null });
          }}
        />
      )}
      {toasts}
    </div>
  );
}
