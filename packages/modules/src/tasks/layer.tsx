// Flux Tasks katmanı: Ui'nin açtığı menü, kutu, pencere, bildirim ve dosya önizlemesi, ReUI parçalarıyla.
// Klavye, odak, dışarı tıklama ve Esc parçaların işidir; burada yalnız Ui durumu ile bağ kurulur.
import { useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { FlxgFile } from '@fluxwp/core';
import {
  Button, Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator,
  DropdownMenuTrigger, Popover, PopoverAnchor, PopoverContent, useToasts,
} from '@fluxwp/ui/reui';
import type { FlxgEngine } from './engine';
import { tt } from './i18n';
import { bytes, downloadFile, fileKind, FlxgCtx, Ic, useFileSrc, type ModalT, type Pop, type Ui } from './ui';

export function Layer() {
  const { ui, e } = useContext(FlxgCtx)!;
  useSyncExternalStore(ui.subscribe, ui.version, ui.version);
  const { toast, toasts } = useToasts();
  useEffect(() => ui.onToast(toast), [ui, toast]);
  const pop = ui.pop && <PopLayer key={ui.pop.key} pop={ui.pop} ui={ui} />;
  return (
    <>
      {!ui.modals.length && pop}
      {ui.modals.map((m, i) => (
        // Pencerenin içinden açılan kutu onun React ağacında durur: pencere onu "dışarı" saymaz.
        <ModalBox key={m.id} m={m} ui={ui}>
          {i === ui.modals.length - 1 && pop}
        </ModalBox>
      ))}
      {ui.lightbox && <Lightbox e={e} ui={ui} />}
      {toasts}
    </>
  );
}

/** Tetikleyicisi olmayan pencere kapanınca odak, onu açan öğeye döner. */
export function useOpener() {
  const [opener] = useState(() => document.activeElement as HTMLElement | null);
  return (ev: Event) => {
    ev.preventDefault();
    if (opener?.isConnected && opener !== document.body) opener.focus({ preventScroll: true });
  };
}

/** Kutu kapanınca odak, yeni bir kutu ya da pencere açılmadıysa onu açan öğeye döner. */
function refocus(ui: Ui, anchor: HTMLElement) {
  if (ui.pop || ui.modals.length || ui.lightbox) return;
  if (document.activeElement && document.activeElement !== document.body) return;
  anchor.focus?.({ preventScroll: true });
}

function PopLayer({ pop, ui }: { pop: Pop; ui: Ui }) {
  const close = (open: boolean) => {
    if (!open && ui.pop?.key === pop.key) ui.closePop();
  };
  return pop.items ? <MenuBox pop={pop} ui={ui} onOpenChange={close} /> : <PopBox pop={pop} ui={ui} onOpenChange={close} />;
}
type BoxProps = { pop: Pop; ui: Ui; onOpenChange: (open: boolean) => void };

function MenuBox({ pop, ui, onOpenChange }: BoxProps) {
  // Menü bir düğmeye bağlı kurulmaz (çapa her öğe olabilir): çapanın yerinde duran görünmez bir tetikleyici.
  const at = useMemo(() => {
    const r = pop.anchor.getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, height: r.height };
  }, [pop.anchor]);
  const root = pop.anchor.closest?.('.flx-reui') ?? document.body;
  return (
    <DropdownMenu open modal={false} onOpenChange={onOpenChange}>
      {createPortal(
        <DropdownMenuTrigger asChild>
          <span className="flxg-anchor" style={at} aria-hidden="true" />
        </DropdownMenuTrigger>,
        root,
      )}
      <DropdownMenuContent
        className="flxg-menu"
        // Telefonda panelin alt çubuğu menünün arkasına geçsin, kabuk kararmasın (flx-admin admin.js).
        data-flxa-modal=""
        data-flxa-nodim=""
        align={pop.opts.alignRight ? 'end' : 'start'}
        aria-label={pop.items?.find((it) => it.head)?.head ?? tt("Menu")}
        onCloseAutoFocus={(ev) => {
          ev.preventDefault();
          refocus(ui, pop.anchor);
        }}
      >
        {pop.items!.map((it, i) =>
          it.sep ? (
            <DropdownMenuSeparator key={i} />
          ) : it.head ? (
            <DropdownMenuLabel key={i}>{it.head}</DropdownMenuLabel>
          ) : (
            <DropdownMenuItem
              key={i}
              disabled={it.disabled}
              variant={it.danger ? 'destructive' : 'default'}
              data-checked={it.checked || undefined}
              onSelect={() => {
                ui.closePop();
                it.onClick?.();
              }}
            >
              {it.swatch ? <span className="flxg-swatch" style={{ background: it.swatch }} /> : it.icon ? <Ic n={it.icon} /> : null}
              <span className="flxg-grow">{it.label}</span>
              {it.checked && <Ic n="check" s={14} />}
            </DropdownMenuItem>
          ),
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function PopBox({ pop, ui, onOpenChange }: BoxProps) {
  const box = useRef<HTMLDivElement>(null);
  // Çapa kutu açıkken yeniden çizilebilir (canlı güncelleme): kutu son yerinde kalır.
  const anchor = useMemo(() => {
    let last = pop.anchor.getBoundingClientRect();
    // Düzenleyicinin çapası düz nesne de olabilir (imlecin yeri).
    return { current: { contextElement: pop.anchor instanceof Element ? pop.anchor : undefined, getBoundingClientRect: () => (pop.anchor.isConnected ? (last = pop.anchor.getBoundingClientRect()) : last) } };
  }, [pop.anchor]);
  return (
    <Popover open modal={false} onOpenChange={onOpenChange}>
      <PopoverAnchor virtualRef={anchor} />
      <PopoverContent
        ref={box}
        className={'flxg-pop' + (pop.opts.cls ? ' ' + pop.opts.cls : '')}
        data-flxa-modal=""
        data-flxa-nodim=""
        align={pop.opts.alignRight ? 'end' : 'start'}
        aria-label={pop.opts.label ?? tt("Options")}
        onOpenAutoFocus={(ev) => {
          ev.preventDefault();
          // Yazılan alan odağını korur (@ ile anma, "/" menüsü).
          const a = document.activeElement as HTMLElement | null;
          if (pop.opts.inline && a && a !== document.body && (a.isContentEditable || /INPUT|TEXTAREA/.test(a.tagName))) return;
          const first = pop.opts.inline ? null : box.current?.querySelector<HTMLElement>('input:not([type=checkbox]):not([type=radio]):not([type=hidden]):not([type=file]), textarea');
          (first ?? box.current)?.focus({ preventScroll: true });
        }}
        onCloseAutoFocus={(ev) => {
          ev.preventDefault();
          refocus(ui, pop.anchor);
        }}
        onFocusOutside={(ev) => ev.preventDefault()}
        onPointerDownOutside={(ev) => pop.anchor.contains(ev.target as Node) && ev.preventDefault()}
      >
        {pop.content}
      </PopoverContent>
    </Popover>
  );
}

function ModalBox({ m, ui, children }: { m: ModalT; ui: Ui; children?: ReactNode }) {
  const [busy, setBusy] = useState(false);
  const onCloseFocus = useOpener();
  const run = (a: NonNullable<ModalT['actions']>[number]) => {
    const r = a.onClick?.();
    if (r instanceof Promise) {
      setBusy(true);
      r.then(
        (ok) => (ok !== false ? ui.closeModal(m.id) : setBusy(false)),
        (er) => {
          setBusy(false);
          ui.fail(er);
        },
      );
      return;
    }
    if (r !== false) ui.closeModal(m.id);
  };
  return (
    <Dialog open onOpenChange={(open) => !open && ui.closeModal(m.id)}>
      <DialogContent
        className={'flxg-modal' + (m.wide ? ' is-wide' : '')}
        aria-modal="true"
        aria-describedby={undefined}
        onCloseAutoFocus={onCloseFocus}
        onInteractOutside={(ev) => (ev.target as HTMLElement | null)?.closest?.('[data-slot=toasts]') && ev.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{m.title}</DialogTitle>
        </DialogHeader>
        <div className="flxg-modal-body">{m.body}</div>
        {m.actions && (
          <DialogFooter>
            {m.actions.map((a, i) => (
              <Button key={i} type="button" disabled={busy} variant={a.danger ? 'destructive' : a.primary ? 'default' : 'outline'} onClick={() => run(a)}>
                {a.label}
              </Button>
            ))}
          </DialogFooter>
        )}
        {children}
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- Dosya önizleme ---------------- */
type Preview = { kind: 'image' | 'pdf' | 'video' | 'audio' | 'text' | 'none' | 'loading'; url: string; text: string; size: number };
const TEXT_MAX = 400_000;
/** Dosyanın önizlemesi: görsel doğrudan, diğerleri istemciden blob olarak çekilip türüne göre gösterilir. */
function usePreview(e: FlxgEngine, f: FlxgFile): Preview {
  const src = useFileSrc(f.image ? f.id : undefined);
  const [p, setP] = useState<Preview>({ kind: 'loading', url: '', text: '', size: 0 });
  useEffect(() => {
    if (f.image) return;
    let live = true;
    let url = '';
    setP({ kind: 'loading', url: '', text: '', size: 0 });
    e.api.file(f.id).then(
      async (b) => {
        const type = (f.mime && f.mime !== 'image/*' ? f.mime : b.type || '').toLowerCase();
        const k = fileKind(type, f.name);
        let next: Preview = { kind: 'none', url: '', text: '', size: b.size };
        if (k === 'image') next = { ...next, kind: 'image', url: (url = URL.createObjectURL(b)) };
        else if (k === 'pdf') next = { ...next, kind: 'pdf', url: (url = URL.createObjectURL(b.type === 'application/pdf' ? b : new Blob([b], { type: 'application/pdf' }))) };
        else if (k === 'video' || k === 'audio') next = { ...next, kind: k, url: (url = URL.createObjectURL(b)) };
        else if (/^text\/(plain|markdown)|json|xml/.test(type) && b.size <= TEXT_MAX) next = { ...next, kind: 'text', text: await b.text() };
        if (!live) return void (url && URL.revokeObjectURL(url));
        setP(next);
      },
      () => live && setP({ kind: 'none', url: '', text: '', size: 0 }),
    );
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [e, f.id, f.image, f.mime, f.name]);
  return f.image ? { kind: src ? 'image' : 'loading', url: src, text: '', size: f.size } : p;
}
function Lightbox({ e, ui }: { e: FlxgEngine; ui: Ui }) {
  const lb = ui.lightbox!;
  const [i, setI] = useState(lb.index);
  const f = lb.files[i]!;
  const pv = usePreview(e, f);
  const many = lb.files.length > 1;
  const step = (n: number) => setI((x) => (x + n + lb.files.length) % lb.files.length);
  const onCloseFocus = useOpener();
  const close = () => {
    ui.lightbox = null;
    ui.bump();
  };
  const dl = () => void downloadFile(e, f).catch(ui.fail);
  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent
        className="flxg-lightbox"
        aria-modal="true"
        showCloseButton={false}
        aria-describedby={undefined}
        onCloseAutoFocus={onCloseFocus}
        onClick={(ev) => ev.target === ev.currentTarget && close()}
        onKeyDown={(ev) => {
          if (ev.key === 'ArrowRight') step(1);
          if (ev.key === 'ArrowLeft') step(-1);
        }}
      >
        <DialogTitle className="sr-only">{f.name || tt("Preview")}</DialogTitle>
        {pv.kind === 'image' && pv.url && <img src={pv.url} alt={f.name} />}
        {pv.kind === 'pdf' && <iframe className="flxg-lb-frame" src={pv.url} title={f.name} />}
        {pv.kind === 'video' && <video className="flxg-lb-media" src={pv.url} controls autoPlay />}
        {pv.kind === 'audio' && <audio className="flxg-lb-audio" src={pv.url} controls autoPlay />}
        {pv.kind === 'text' && <pre className="flxg-lb-text">{pv.text}</pre>}
        {pv.kind === 'none' && (
          <div className="flxg-lb-none">
            <Ic n="file" s={40} />
            <strong>{tt("Preview not available")}</strong>
            <span>{f.name}</span>
          </div>
        )}
        {many && (
          <>
            <Button type="button" variant="ghost" size="icon-xl" className="flxg-lb-nav is-prev" aria-label={tt("Previous")} onClick={() => step(-1)}>
              <Ic n="chevL" s={24} />
            </Button>
            <Button type="button" variant="ghost" size="icon-xl" className="flxg-lb-nav is-next" aria-label={tt("Next")} onClick={() => step(1)}>
              <Ic n="chevR" s={24} />
            </Button>
          </>
        )}
        <div className="flxg-lb-cap">
          <span className="flxg-lb-name">
            {f.name}
            {(f.size || pv.size) > 0 && ' · ' + bytes(f.size || pv.size)}
          </span>
          <Button type="button" variant="ghost" size="sm" onClick={dl}>
            <Ic n="download" />
            {tt("Download")}
          </Button>
        </div>
        <Button type="button" variant="ghost" size="icon" className="flxg-lb-close" aria-label={tt("Close")} onClick={close}>
          <Ic n="x" s={20} />
        </Button>
      </DialogContent>
    </Dialog>
  );
}
