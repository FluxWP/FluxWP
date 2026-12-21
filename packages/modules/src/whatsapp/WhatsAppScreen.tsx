// Flux Chat (Çağrı Merkezi › Sohbetler)
import { Badge, Button, Dialog, DialogContent, DialogTitle, Input, Sheet, SheetContent } from '@fluxwp/ui/reui';
// Sohbetler, mesajlar ve canlı güncellemeler GraphQL motorundan (WaEngine) gelir.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useStore } from 'zustand';
import { confirmDialog } from '@fluxwp/ui';
import type { FlxcChat, FlxcConnection, FlxcFilter, FlxcMessage } from '@fluxwp/core';
import { useHost } from '../host';
import { WaEngine, type WaState } from './engine';
import { Bubble, REACTS, statusLabel, type BubbleActions } from './Bubble';
import { Composer } from './Composer';
import { InfoPanel } from './InfoPanel';
import { EmojiPicker, NewChat, emoRecent } from './extras';
import { notifyIncoming } from './notify';
import { I, Ticks } from './icons';
import { Av, Ib, Modal, UiCtx, dayLabelL, fmt, initials, listTimeL, sameDayTs, store, useL, useMenuHost, useUi, waFormat, type L } from './ui';
import './flxc.css';
import './reui.css';

export function WhatsAppScreen() {
  const host = useHost();
  const engine = useMemo(
    () => {
      const e: WaEngine = new WaEngine({
        client: host.client,
        onNonce: host.setNonce,
        onUnreadChange: () => host.refreshCounts?.(),
        realtime: host.realtime,
        onIncoming: (items) => notifyIncoming(items, e.s.active, host.notify, (id) => e.open(id)),
      });
      return e;
    },
    [host.client], // eslint-disable-line react-hooks/exhaustive-deps
  );
  useEffect(() => {
    void engine.start();
    return () => engine.stop();
  }, [engine]);
  return <WhatsApp engine={engine} />;
}

function useWa<T>(engine: WaEngine, sel: (s: WaState) => T): T {
  return useStore(engine.store, sel);
}

type Theme = 'auto' | 'light' | 'dark';
interface Toast {
  id: number;
  msg: string;
  kind?: 'err';
  out?: boolean;
}
interface Lb {
  src: string;
  kind: 'image' | 'video' | 'pdf';
  m?: FlxcMessage | null;
  who?: string;
}

function WhatsApp({ engine }: { engine: WaEngine }) {
  const { L } = useL();
  const host = useHost();
  const active = useWa(engine, (s) => s.active);
  const bootError = useWa(engine, (s) => s.bootError);
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const [theme, setThemeS] = useState<Theme>(() => (store('theme') as Theme) || 'auto');
  const [info, setInfo] = useState(false);
  const [chips, setChips] = useState(() => store('chips') !== '0');
  const [nc, setNc] = useState<{ phone?: string; name?: string } | null>(null);
  const [lb, setLb] = useState<Lb | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [inject, setInject] = useState<{ chat: number; text: string; n: number } | null>(null);
  const focusComposer = useRef(false);
  const seq = useRef(0);
  const { menu, closeMenu, node: menuNode } = useMenuHost(root);

  const toast = useCallback((msg: string, kind?: 'err') => {
    if (!msg) return;
    const id = ++seq.current;
    setToasts((l) => [...l, { id, msg, kind }]);
    setTimeout(() => {
      setToasts((l) => l.map((x) => (x.id === id ? { ...x, out: true } : x)));
      setTimeout(() => setToasts((l) => l.filter((x) => x.id !== id)), 300);
    }, kind === 'err' ? 5000 : 2400);
  }, []);
  const ui = useMemo(() => ({ root, menu, closeMenu, toast }), [root, menu, closeMenu, toast]);

  useEffect(() => {
    const dark = theme === 'dark' || (theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('flxc-dark-doc', dark);
    return () => document.documentElement.classList.remove('flxc-dark-doc');
  }, [theme]);
  const setTheme = (v: Theme) => (setThemeS(v), store('theme', v));

  useEffect(() => {
    const f = store('filter') as FlxcFilter | null;
    if (f && f !== engine.s.filter) engine.setView({ filter: f });
  }, [engine]);
  useEffect(() => {
    if (!active) setInfo(false);
    setInject(null);
  }, [active]);

  const settingsUrl = (host.adminUrl ?? '') + 'admin.php?page=flx-chat-ayarlar';
  const openChat = (id: number) => engine.open(id);

  if (bootError) {
    return (
      <div id="flxc-app" className={'flxc flx-reui' + (host.mode === 'app' ? ' is-embed' : '')} data-theme={theme}>
        <main className="flxc-main" style={{ gridColumn: '1 / -1' }}>
          <div className="flxc-empty">
            <h2>{L('Sohbetler yüklenemedi')}</h2>
            <p>{bootError}</p>
            <Button type="button" className="flxc-btn" onClick={() => location.reload()}>
              <I n="reopen" />
              {L('Yenile')}
            </Button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <UiCtx.Provider value={ui}>
      <div ref={setRoot} id="flxc-app" className={'flxc flx-reui' + (host.mode === 'app' ? ' is-embed' : '')} data-theme={theme} data-view={active ? 'chat' : 'list'}>
        <Side
          engine={engine}
          settingsUrl={settingsUrl}
          theme={theme}
          setTheme={setTheme}
          chips={chips}
          setChips={(v) => (setChips(v), store('chips', v ? '1' : '0'))}
          onNew={(phone) => setNc({ phone })}
          openInfo={(id) => (openChat(id), setInfo(true))}
        />
        <main className={'flxc-main' + (active ? ' has-chat' : '')}>
          {active ? (
            <Conversation
              key={active}
              engine={engine}
              id={active}
              info={info}
              setInfo={setInfo}
              chips={chips}
              settingsUrl={settingsUrl}
              inject={inject?.chat === active ? inject : null}
              onNew={(phone, name) => setNc({ phone, name })}
              lightbox={(src, kind, m) => setLb({ src, kind, m })}
            />
          ) : (
            <EmptyMain onNew={() => setNc({})} />
          )}
        </main>
        {active && root && (
          <Sheet open={info} onOpenChange={setInfo}>
            <SheetContent
              container={root}
              className="flxc-contact-sheet"
              side="right"
              showCloseButton={false}
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                const target = focusComposer.current ? '.flxc-input' : '.flxc-head-who';
                focusComposer.current = false;
                root.querySelector<HTMLElement>(target)?.focus({ preventScroll: true });
              }}
            >
              <InfoPanel
                key={active}
                engine={engine}
                id={active}
                onClose={() => setInfo(false)}
                onInsert={(s) => {
                  focusComposer.current = true;
                  setInject((x) => ({ chat: active, text: s, n: (x?.n ?? 0) + 1 }));
                  setInfo(false);
                }}
                onLightbox={(src) => setLb({ src, kind: 'image', who: engine.s.chats[active]?.title })}
              />
            </SheetContent>
          </Sheet>
        )}
        <div className="flxc-toasts" aria-live="polite">
          {toasts.map((x) => (
            <div key={x.id} className={'flxc-toast' + (x.kind ? ' is-' + x.kind : '') + (x.out ? ' is-out' : '')} role={x.kind === 'err' ? 'alert' : 'status'}>
              {x.msg}
            </div>
          ))}
        </div>
        {menuNode}
        {nc && <NewChat engine={engine} prefill={nc.phone} prefName={nc.name} onClose={() => setNc(null)} onOpen={(id) => (setNc(null), openChat(id))} toast={toast} />}
        {lb && <Lightbox lb={lb} chatTitle={active ? (engine.s.chats[active]?.title ?? '') : ''} onClose={() => setLb(null)} />}
      </div>
    </UiCtx.Provider>
  );
}

/* ---------- ışık kutusu ---------- */

function Lightbox({ lb, chatTitle, onClose }: { lb: Lb; chatTitle: string; onClose: () => void }) {
  const { L, lang } = useL();
  const f = fmt(lang);
  const { root } = useUi();
  const m = lb.m;
  const who = lb.who ?? (!m ? '' : m.dir === 'out' ? L('Siz') : m.sender || chatTitle);
  const dl = lb.src.startsWith('blob:') ? lb.src : lb.src + (lb.src.includes('?') ? '&' : '?') + 'download=1';
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className={'flxc-lb' + (lb.kind === 'pdf' ? ' is-pdf' : '')}
        container={root}
        showCloseButton={false}
        aria-describedby={undefined}
        onClick={(e) => {
          const t = e.target as HTMLElement;
          if (t === e.currentTarget || t.tagName === 'IMG') onClose();
        }}
      >
        <div className="flxc-lb-bar">
          <span className="flxc-lb-who">
            <DialogTitle asChild><strong>{who || L('Fotoğraf')}</strong></DialogTitle>
            {m?.ts ? <small>{f.long(m.ts) + ' ' + f.time(m.ts)}</small> : null}
          </span>
          <a className="flxc-ib" href={dl} download={m?.media?.name || ''} title={L('İndir')} aria-label={L('İndir')}>
            <I n="download" />
          </a>
          <a className="flxc-ib" href={lb.src} target="_blank" rel="noopener" title={L('Yeni sekmede aç')} aria-label={L('Yeni sekmede aç')}>
            <I n="open" />
          </a>
          <Ib n="close" title={L('Kapat')} onClick={onClose} />
        </div>
        {lb.kind === 'pdf' ? (
          <iframe className="flxc-lb-pdf" src={lb.src} title={m?.media?.name || L('Belge')} />
        ) : lb.kind === 'video' ? (
          <video src={lb.src} controls autoPlay playsInline preload="auto" />
        ) : (
          <img src={lb.src} alt={m?.body || ''} />
        )}
        {m?.body && <div className="flxc-lb-cap" dangerouslySetInnerHTML={{ __html: waFormat(m.body) }} />}
      </DialogContent>
    </Dialog>
  );
}

/* ---------- boş ana alan ---------- */

const EMPTY_ART =
  '<svg viewBox="0 0 220 160" aria-hidden="true"><defs><linearGradient id="flxcg" x1="0" x2="1"><stop offset="0" stop-color="var(--flxc-accent)" stop-opacity=".18"/><stop offset="1" stop-color="var(--flxc-accent)" stop-opacity=".05"/></linearGradient></defs><circle cx="110" cy="80" r="74" fill="url(#flxcg)"/><rect x="48" y="40" width="96" height="58" rx="14" fill="var(--flxc-bubble-in)" stroke="var(--flxc-line)"/><path d="M62 98l-6 16 20-16z" fill="var(--flxc-bubble-in)"/><rect x="62" y="56" width="60" height="7" rx="3.5" fill="var(--flxc-muted)" opacity=".35"/><rect x="62" y="70" width="42" height="7" rx="3.5" fill="var(--flxc-muted)" opacity=".25"/><rect x="92" y="78" width="84" height="48" rx="14" fill="var(--flxc-bubble-out)"/><path d="M162 126l8 14-22-14z" fill="var(--flxc-bubble-out)"/><rect x="104" y="92" width="52" height="7" rx="3.5" fill="var(--flxc-accent)" opacity=".45"/><path d="M146 110l4 4 8-8M152 114l1 0 8-8" stroke="#53bdeb" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M178 44c8-10 22-8 22-8s0 14-10 20c-6 3-12 0-12-12z" fill="var(--flxc-accent)" opacity=".55"/><path d="M178 56c4-6 8-10 14-14" stroke="var(--flxc-accent)" stroke-width="2" fill="none"/></svg>';

function brandName(L: L, site?: string) {
  return site || L('Çağrı Merkezi');
}

function EmptyMain({ onNew }: { onNew: () => void }) {
  const { L } = useL();
  const host = useHost();
  return (
    <div className="flxc-empty">
      <div className="flxc-empty-art" dangerouslySetInnerHTML={{ __html: EMPTY_ART }} />
      <h2>{brandName(L, host.siteName)}</h2>
      <p>{L('Gelen WhatsApp mesajları burada canlı görünür. Soldan bir sohbet seçin ya da yeni bir sohbet başlatın.')}</p>
      <Button type="button" className="flxc-btn" onClick={onNew}>
        <I n="newchat" />
        {L('Yeni sohbet')}
      </Button>
      <p className="flxc-empty-foot">
        <I n="lock" />
        {L('Mesajlar yalnız yetkili temsilcilere görünür.')}
      </p>
    </div>
  );
}

/* ---------- sol: başlık, arama, filtreler, liste ---------- */

const FILTERS: [FlxcFilter, string][] = [
  ['all', 'Tümü'],
  ['unread', 'Okunmamış'],
  ['mine', 'Bana atanan'],
  ['unassigned', 'Atanmamış'],
  ['ai', 'Asistan'],
  ['closed', 'Kapalı'],
];

function Side({
  engine,
  settingsUrl,
  theme,
  setTheme,
  chips,
  setChips,
  onNew,
  openInfo,
}: {
  engine: WaEngine;
  settingsUrl: string;
  theme: Theme;
  setTheme: (t: Theme) => void;
  chips: boolean;
  setChips: (v: boolean) => void;
  onNew: (phone?: string) => void;
  openInfo: (id: number) => void;
}) {
  const { L } = useL();
  const host = useHost();
  const ui = useUi();
  const order = useWa(engine, (s) => s.order);
  const chats = useWa(engine, (s) => s.chats);
  const filter = useWa(engine, (s) => s.filter);
  const label = useWa(engine, (s) => s.label);
  const connSel = useWa(engine, (s) => s.conn);
  const loading = useWa(engine, (s) => s.listLoading);
  const more = useWa(engine, (s) => s.listMore);
  const boot = useWa(engine, (s) => s.boot);
  const conns = useWa(engine, (s) => s.conns);
  const offline = useWa(engine, (s) => s.offline);
  const [q, setQ] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  // 1.92.0: managers pick chats and delete them from the panel (WordPress) in one go; WhatsApp is not touched.
  const [pick, setPick] = useState<Set<number> | null>(null);
  const [picking, setPicking] = useState(false);
  const togglePick = useCallback((id: number) => setPick((p) => {
    if (!p) return p;
    const n = new Set(p);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    return n;
  }), []);
  const deletePicked = async () => {
    if (!pick?.size || picking) return;
    const ok = await confirmDialog(L('{n} sohbet panelden silinsin mi? Mesajları ve dosyaları WordPress\'ten silinir, sohbetler kapanır. WhatsApp\'ta hiçbir şey silinmez. Bu işlem geri alınamaz.', { n: pick.size }), true);
    if (!ok) return;
    setPicking(true);
    try {
      const r = await engine.bulkDelete({ chats: [...pick] });
      ui.toast(L('{n} sohbet panelden silindi', { n: r.chats }));
      setPick(null);
    } catch (e) {
      ui.toast((e as Error).message, 'err');
    } finally {
      setPicking(false);
    }
  };

  useEffect(() => {
    const h = setTimeout(() => q.trim() !== engine.s.q && engine.setView({ q: q.trim() }), 280);
    return () => clearTimeout(h);
  }, [q, engine]);

  const me = boot?.me;
  const others = (boot?.channels ?? []).filter((x) => x.active && x.id !== 'whatsapp');
  const open = conns.filter((c) => c.state === 'open').length;
  let state = !conns.length ? 'none' : open === conns.length ? 'open' : open ? 'partial' : conns.some((c) => c.state) ? 'close' : 'unknown';
  let connText = (
    {
      none: L('Bağlantı yok'),
      open: conns.length > 1 ? L('{n} hat bağlı', { n: open }) : L('WhatsApp bağlı'),
      partial: L('{n}/{m} hat bağlı', { n: open, m: conns.length }),
      close: L('WhatsApp bağlı değil'),
      unknown: L('Durum bilinmiyor'),
    } as Record<string, string>
  )[state]!;
  if (state === 'open' && others.length) connText += ' · ' + others.map((x) => x.label).join(', ');
  let warn = state === 'none' || state === 'close';
  if (state === 'none' && others.length) {
    state = 'open';
    connText = others.map((x) => x.label).join(', ');
    warn = false;
  }
  if (!boot) {
    state = 'unknown';
    connText = '';
    warn = false;
  }

  const sideMenu = (anchor: HTMLElement) =>
    ui.menu(anchor, [
      { icon: 'newchat', label: L('Yeni sohbet'), fn: () => onNew() },
      me?.manage ? { icon: 'bolt', label: L('Hazır cevaplar'), fn: () => host.openUrl(settingsUrl) } : null,
      { icon: 'bolt', label: chips ? L('Hazır cevap baloncuklarını gizle') : L('Hazır cevap baloncuklarını göster'), fn: () => setChips(!chips) },
      me?.manage ? { icon: 'check', label: L('Sohbetleri seç (toplu sil)'), fn: () => setPick(new Set()) } : null,
      { sep: true },
      { icon: 'moon', label: L('Tema: Otomatik'), on: theme === 'auto', fn: () => setTheme('auto') },
      { icon: 'moon', label: L('Tema: Açık'), on: theme === 'light', fn: () => setTheme('light') },
      { icon: 'moon', label: L('Tema: Koyu'), on: theme === 'dark', fn: () => setTheme('dark') },
      { sep: true },
      typeof Notification !== 'undefined' && Notification.permission !== 'granted'
        ? { icon: 'bell', label: L('Masaüstü bildirimlerini aç'), fn: () => void Notification.requestPermission().then((p) => ui.toast(p === 'granted' ? L('Bildirimler açıldı') : L('Bildirim izni verilmedi'))) }
        : null,
      me?.manage && host.mode === 'wp' ? { icon: 'gear', label: L('Ayarlar'), fn: () => host.openUrl(settingsUrl) } : null,
      host.mode === 'wp' && host.adminUrl ? { icon: 'exit', label: L('WordPress paneline dön'), fn: () => host.openUrl(host.adminUrl!) } : null,
    ]);

  const digits = q.replace(/\D+/g, '');
  return (
    <aside className="flxc-side">
      <header className="flxc-side-head">
        <div className="flxc-brand">
          <span className="flxc-me">{me && <Av c={{ id: 'me' + me.id, title: me.name || '?' }} size="sm" />}</span>
          <div className="flxc-brand-t">
            <strong>{brandName(L, host.siteName)}</strong>
            <Badge variant={warn || offline ? 'warning-light' : 'success-light'} radius="full" className="flxc-brand-s">
              <span className={'flxc-conn-dot flxc-conn-' + state} />
              <span>{connText}</span>
            </Badge>
          </div>
        </div>
        <div className="flxc-head-actions">
          <Ib n="newchat" title={L('Yeni sohbet')} onClick={() => onNew()} />
          {me?.manage && <Ib n="bolt" title={L('Hazır cevaplar')} onClick={() => host.openUrl(settingsUrl)} />}
          <Ib n="more" title={L('Menü')} onClick={(e) => sideMenu(e.currentTarget)} />
        </div>
      </header>
      <div className="flxc-banner" hidden={!warn && !offline}>
        {(warn || offline) && (
          <>
            <I n="warn" />
            <div>
              {offline ? (
                <strong>{offline === 'auth' ? L('Oturum süresi doldu. Sayfayı yenileyin.') : L('Sunucuya ulaşılamıyor, yeniden deneniyor…')}</strong>
              ) : (
                <>
                  <strong>{state === 'none' ? L('Henüz iletişim kanalı kurulmadı') : L('WhatsApp bağlantısı koptu')}</strong>
                  <span>{state === 'none' ? L('Mesaj almak için iletişim ayarlarından bir kanal kurun.') : L('Telefon çevrimdışı olabilir ya da QR yeniden okutulmalı.')}</span>
                  {me?.manage && <a href={settingsUrl}>{state === 'none' ? L('İletişim ayarlarına git') : L('Ayarlara git')}</a>}
                </>
              )}
            </div>
          </>
        )}
      </div>
      <div className="flxc-search">
        <I n="search" cls="flxc-search-i" />
        <Input
          type="search"
          className="flxc-search-in"
          placeholder={L('Ara veya yeni sohbet başlat')}
          aria-label={L('Ara')}
          autoComplete="off"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing && digits.length >= 10 && !order.length) onNew(q);
          }}
        />
      </div>
      <div className="flxc-filters" role="group">
        {FILTERS.map(([f, lbl]) => {
          const on = filter === f && !label;
          return (
            <Button variant="secondary" size="sm"
              key={f}
              type="button"
              className={'flxc-chip' + (on ? ' is-on' : '')}
              aria-pressed={on}
              onClick={() => {
                store('filter', f);
                engine.setView({ filter: f, label: '' });
              }}
            >
              {L(lbl)}
            </Button>
          );
        })}
        {(boot?.labels ?? []).map((l) => (
          <Button variant="secondary" size="sm" aria-pressed={label === l.id} key={l.id} type="button" className={'flxc-chip flxc-chip-label' + (label === l.id ? ' is-on' : '')} style={{ ['--lc' as string]: l.color }} onClick={() => engine.setView({ label: label === l.id ? '' : l.id })}>
            <i className="flxc-dot" />
            {l.name}
          </Button>
        ))}
      </div>
      {conns.length > 1 && (
        <div className="flxc-filters flxc-filters-conn" role="group" aria-label={L('Hesap')}>
          <Button variant="secondary" size="sm" type="button" aria-pressed={!connSel} className={'flxc-chip' + (!connSel ? ' is-on' : '')} onClick={() => engine.setView({ conn: '' })}>
            {L('Tüm hesaplar')}
          </Button>
          {conns.map((cn) => (
            <Button variant="secondary" size="sm" key={cn.id} type="button" aria-pressed={connSel === cn.id} className={'flxc-chip flxc-chip-label' + (connSel === cn.id ? ' is-on' : '')} style={{ ['--lc' as string]: cn.color || '#25d366' }} onClick={() => engine.setView({ conn: connSel === cn.id ? '' : cn.id })}>
              <i className="flxc-dot" />
              {cn.label}
            </Button>
          ))}
        </div>
      )}
      {pick && (
        <div className="flxc-selbar" role="toolbar" aria-label={L('Seçim')}>
          <Ib n="close" title={L('Seçimi bitir')} onClick={() => setPick(null)} />
          <span className="flxc-selbar-n">{L('{n} seçili', { n: pick.size })}</span>
          <Button variant="ghost" size="sm" type="button" className="flxc-link" onClick={() => setPick(pick.size === order.length ? new Set() : new Set(order))}>
            {pick.size && pick.size === order.length ? L('Seçimi kaldır') : L('Tümünü seç')}
          </Button>
          <Button variant="destructive" size="sm" type="button" className="flxc-btn flxc-btn-sm flxc-btn-danger" disabled={!pick.size || picking} onClick={() => void deletePicked()}>
            <I n="trash" />
            {L('Sil')}
          </Button>
        </div>
      )}
      <div
        ref={listRef}
        className={'flxc-list' + (pick ? ' is-picking' : '')}
        role="list"
        onScroll={(e) => {
          const el = e.currentTarget;
          if (more && !loading && el.scrollTop + el.clientHeight > el.scrollHeight - 200) void engine.loadChats(true);
        }}
      >
        {!order.length && loading &&
          Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="flxc-row flxc-row-skel" aria-hidden="true">
              <span className="flxc-av" />
              <span className="flxc-skel-txt">
                <span className="flxc-skel-line" />
                <span className="flxc-skel-line" />
              </span>
            </div>
          ))}
        {!order.length && !loading && (
          <div className="flxc-list-empty">
            <p>{engine.s.q ? L('Sonuç bulunamadı.') : filter === 'unread' ? L('Okunmamış mesaj yok. 🎉') : L('Henüz sohbet yok.')}</p>
            {digits.length >= 10 && (
              <Button size="sm" type="button" className="flxc-btn flxc-btn-sm" onClick={() => onNew(q)}>
                <I n="newchat" />
                {L('{p} ile sohbet başlat', { p: q })}
              </Button>
            )}
          </div>
        )}
        {order.map((id) => chats[id] && <ChatRow key={id} engine={engine} c={chats[id]} openInfo={openInfo} pick={pick ? pick.has(id) : undefined} onPick={togglePick} />)}
      </div>
    </aside>
  );
}

function chatMenuItems(engine: WaEngine, c: FlxcChat, L: L, meId: number, openInfo: (id: number) => void, toast: (m: string, k?: 'err') => void) {
  const patch = (p: Parameters<WaEngine['update']>[1], ok?: string) =>
    void engine.update(c.id, p).then(
      () => ok && toast(ok),
      (e: Error) => toast(e.message, 'err'),
    );
  return [
    { icon: 'person', label: L('Kişi bilgisi'), fn: () => openInfo(c.id) },
    { icon: 'pin', label: c.pinned ? L('Sabitlemeyi kaldır') : L('Sabitle'), fn: () => patch({ pinned: !c.pinned }) },
    c.unread ? null : { icon: 'unread', label: L('Okunmadı olarak işaretle'), fn: () => patch({ unread: 1 }) },
    { icon: 'assign', label: c.assigned === meId ? L('Atamamı kaldır') : L('Bana ata'), fn: () => patch({ assigned: c.assigned === meId ? 0 : meId }) },
    { sep: true },
    c.status === 'closed' ? { icon: 'reopen', label: L('Sohbeti yeniden aç'), fn: () => patch({ status: 'open' }) } : { icon: 'done', label: L('Sohbeti kapat'), fn: () => patch({ status: 'closed' }, L('Sohbet kapatıldı')) },
  ];
}

const TYPE_ICON: Record<string, string> = { image: 'image', video: 'video', audio: 'mic', document: 'doc', location: 'loc', contact: 'person' };

function ChatRow({ engine, c, openInfo, pick, onPick }: { engine: WaEngine; c: FlxcChat; openInfo: (id: number) => void; pick?: boolean; onPick?: (id: number) => void }) {
  const picking = pick !== undefined;
  const { L, lang } = useL();
  const ui = useUi();
  const sel = useWa(engine, (s) => s.active === c.id);
  const fresh = useWa(engine, (s) => (s.fresh[c.id] ?? 0) > Date.now() - 1500);
  const labels = useWa(engine, (s) => s.boot?.labels ?? []);
  const agents = useWa(engine, (s) => s.boot?.agents ?? []);
  const meId = useWa(engine, (s) => s.boot?.me.id ?? 0);
  const last = c.last;
  let prev: React.ReactNode;
  let typing = false;
  if (c.typing) {
    typing = true;
    prev = c.typing === 2 ? L('ses kaydediyor…') : L('yazıyor…');
  } else if (c.botBusy) {
    typing = true;
    prev = L('Asistan yazıyor…');
  } else if (last) {
    const ti = TYPE_ICON[last.type];
    prev = (
      <>
        {last.dir === 'out' && <TicksSmall s={last.status} L={L} />}
        {last.dir === 'out' && last.user && agents.length > 1 && <b>{last.user.split(' ')[0] + ': '}</b>}
        {ti && <I n={ti} cls="flxc-prev-i" />}
        {last.body}
      </>
    );
  } else prev = c.phoneFmt;
  const ag = c.assigned ? agents.find((a) => a.id === c.assigned)?.name : '';
  const rowRef = useRef<HTMLDivElement>(null);
  const menu = (anchor: HTMLElement) => ui.menu(anchor, chatMenuItems(engine, c, L, meId, openInfo, ui.toast));
  const press = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  return (
    <div
      ref={rowRef}
      className={'flxc-row' + (sel ? ' is-active' : '') + (c.unread ? ' is-unread' : '') + (fresh ? ' is-new' : '') + (c.status === 'closed' ? ' is-closed' : '') + (pick ? ' is-sel' : '')}
      role="listitem"
      tabIndex={0}
      data-id={c.id}
      onClick={() => (picking ? onPick?.(c.id) : engine.open(c.id))}
      aria-current={sel || undefined}
      aria-selected={picking ? pick : undefined}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
        e.preventDefault();
        if (picking) onPick?.(c.id);
        else engine.open(c.id);
      }}
      onTouchStart={() => !picking && (press.current = setTimeout(() => rowRef.current && menu(rowRef.current), 520))}
      onTouchMove={() => clearTimeout(press.current)}
      onTouchEnd={() => clearTimeout(press.current)}
    >
      {picking && (
        <span className={'flxc-pick' + (pick ? ' is-on' : '')} aria-hidden="true">
          {pick && <I n="check" />}
        </span>
      )}
      <Av c={c} />
      <div className="flxc-row-main">
        <div className="flxc-row-top">
          <span className="flxc-row-name">
            <span>{c.title}</span>
            <span className="flxc-row-labels">
              {c.labels.map((id) => {
                const l = labels.find((x) => x.id === id);
                return l ? <i key={id} className="flxc-dot" style={{ ['--lc' as string]: l.color }} title={l.name} /> : null;
              })}
            </span>
          </span>
          <span className="flxc-row-time">{listTimeL(c.lastTs, L, lang)}</span>
        </div>
        <div className="flxc-row-bot">
          <span className={'flxc-row-prev' + (typing ? ' is-typing' : '')}>{prev}</span>
          <span className="flxc-row-badges">
            {c.pinned > 0 && <I n="pin" cls="flxc-pin" />}
            {ag && (
              <Badge variant={c.assigned === meId ? 'success-light' : 'secondary'} className={'flxc-row-ag' + (c.assigned === meId ? ' is-me' : '')} title={L('Atanan: {n}', { n: ag })}>
                {initials(ag)}
              </Badge>
            )}
            {c.unread > 0 && <Badge variant="success" radius="full" className="flxc-badge">{c.unread > 99 ? '99+' : String(c.unread)}</Badge>}
          </span>
        </div>
      </div>
      {!picking && <Button variant="ghost" size="icon-sm"
        type="button"
        className="flxc-row-menu"
        aria-label={L('Sohbet menüsü')}
        onClick={(e) => {
          e.stopPropagation();
          menu(e.currentTarget);
        }}
      >
        <I n="down" />
      </Button>}
    </div>
  );
}

function TicksSmall({ s, L }: { s: FlxcMessage['status']; L: L }) {
  return <Ticks s={s} label={statusLabel(s, L)} />;
}

/* ---------- sohbet ---------- */

function sameGroup(a: FlxcMessage | undefined, b: FlxcMessage) {
  return !!a && a.dir === b.dir && a.dir !== 'system' && (a.userId === b.userId || a.dir === 'in') && b.ts - a.ts < 5 * 60000 && sameDayTs(a.ts, b.ts) && a.sender === b.sender;
}

/** A line a manager can pick for bulk delete: saved, not already deleted, not a system line. */
function pickable(m: FlxcMessage) {
  return m.id > 0 && !m.local && !m.deleted && m.dir !== 'system' && m.status !== 'pending';
}

function Conversation({
  engine,
  id,
  info,
  setInfo,
  chips,
  settingsUrl,
  inject,
  onNew,
  lightbox,
}: {
  engine: WaEngine;
  id: number;
  info: boolean;
  setInfo: (v: boolean) => void;
  chips: boolean;
  settingsUrl: string;
  inject: { text: string; n: number } | null;
  onNew: (phone: string, name: string) => void;
  lightbox: BubbleActions['lightbox'];
}) {
  const { L, lang } = useL();
  const ui = useUi();
  const c = useWa(engine, (s) => s.chats[id]);
  const box = useWa(engine, (s) => s.msgs[id]);
  const boot = useWa(engine, (s) => s.boot);
  const conns = useWa(engine, (s) => s.conns);
  const [quote, setQuote] = useState<FlxcMessage | null>(null);
  const [flash, setFlash] = useState(0);
  const [atBottom, setAtBottom] = useState(true);
  const [newCount, setNewCount] = useState(0);
  const [delOpen, setDelOpen] = useState<Set<number>>(() => new Set());
  const [del, setDel] = useState<FlxcMessage | null>(null);
  // 1.92.0: managers pick messages and hide them in the panel in one go (single delete stays as it is).
  const [mpick, setMpick] = useState<Set<number> | null>(null);
  const [mbusy, setMbusy] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const inner = useRef<HTMLDivElement>(null);
  const prevHeight = useRef(0);
  const prevLast = useRef(0);
  const list = box?.list ?? [];
  const lastId = list.length ? list[list.length - 1]!.id : 0;
  const meId = boot?.me.id ?? 0;

  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (prevHeight.current && el.scrollTop < 40 && lastId === prevLast.current) {
      el.scrollTop = el.scrollHeight - prevHeight.current;
    } else if (atBottom || prevLast.current === 0 || (list.length && (list[list.length - 1]!.local || list[list.length - 1]!.dir !== 'in'))) {
      el.scrollTop = el.scrollHeight;
    } else if (lastId !== prevLast.current) {
      setNewCount((n) => n + 1);
    }
    prevHeight.current = el.scrollHeight;
    prevLast.current = lastId;
  }, [list.length, lastId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const el = scroller.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      if (stick.current) el.scrollTop = el.scrollHeight;
    });
    ro.observe(inner.current!);
    return () => ro.disconnect();
  }, []);

  const onScroll = () => {
    const el = scroller.current!;
    const bottom = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    stick.current = bottom;
    setAtBottom(bottom);
    if (bottom) {
      setNewCount(0);
      engine.markRead();
    }
    if (el.scrollTop < 120 && box?.more && !box.loading) {
      prevHeight.current = el.scrollHeight;
      void engine.loadOlder(id);
    }
  };

  const err = useCallback((x: Error) => ui.toast(x.message, 'err'), [ui]);
  const jump = useCallback(
    (mid: number) => {
      const node = inner.current?.querySelector(`[data-mid="${mid}"]`);
      if (!node) return ui.toast(L('Alıntılanan mesaj yukarıda, daha eski mesajları yükleyin.'));
      node.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setFlash(mid);
      setTimeout(() => setFlash(0), 1400);
    },
    [ui, L],
  );

  const msgMenu = useCallback(
    (m: FlxcMessage, anchor: HTMLElement, at?: { x: number; y: number }) => {
      const f = fmt(lang);
      const items: Parameters<typeof ui.menu>[1] = [];
      if (m.wa && m.dir !== 'note') {
        const cur = m.react?.out;
        items.push({
          node: (
            <div className="flxc-react-row">
              {REACTS.map((e) => (
                <Button variant="ghost" size="icon-sm"
                  key={e}
                  type="button"
                  className={cur === e ? 'is-on' : ''}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    ui.closeMenu();
                    void engine.react(m, cur === e ? '' : e).catch(err);
                  }}
                >
                  {e}
                </Button>
              ))}
              {cur && !REACTS.includes(cur) && (
                <Button variant="ghost" size="icon-sm"
                  type="button"
                  className="is-on"
                  onClick={(ev) => {
                    ev.stopPropagation();
                    ui.closeMenu();
                    void engine.react(m, '').catch(err);
                  }}
                >
                  {cur}
                </Button>
              )}
              <Button variant="ghost" size="icon-sm"
                type="button"
                className="flxc-react-more"
                aria-label={L('Başka emoji')}
                title={L('Başka emoji')}
                onClick={(ev) => {
                  ev.stopPropagation();
                  ui.menu(
                    anchor,
                    [
                      {
                        node: (
                          <EmojiPicker
                            onPick={(e) => {
                              ui.closeMenu();
                              emoRecent(e);
                              void engine.react(m, e).catch(err);
                            }}
                          />
                        ),
                      },
                    ],
                    { cls: 'flxc-menu-emo' },
                  );
                }}
              >
                <I n="plus" />
              </Button>
            </div>
          ),
        });
      }
      if (m.dir !== 'note' && m.wa) items.push({ icon: 'reply', label: L('Yanıtla'), fn: () => setQuote(m) });
      if (m.body) items.push({ icon: 'copy', label: L('Kopyala'), fn: () => void navigator.clipboard?.writeText(m.body).then(() => ui.toast(L('Kopyalandı'))) });
      if (m.status === 'failed') items.push({ icon: 'reopen', label: L('Tekrar gönder'), fn: () => void engine.retry(m).catch(err) });
      if (m.dir === 'note' && (m.userId === meId || boot?.me.manage)) items.push({ icon: 'trash', label: L('Notu sil'), danger: true, fn: () => void engine.deleteNote(m).catch(err) });
      if ((m.dir === 'in' || m.dir === 'out') && m.type !== 'deleted' && m.status !== 'pending') items.push({ icon: 'trash', label: L('Sil'), danger: true, fn: () => setDel(m) });
      if (boot?.me.manage && pickable(m)) items.push({ icon: 'check', label: L('Seç (toplu sil)'), fn: () => setMpick(new Set([m.id])) });
      items.push({ sep: true });
      items.push({ node: <div className="flxc-menu-info">{f.long(m.ts) + ' ' + f.time(m.ts) + (m.dir === 'out' ? ' · ' + statusLabel(m.status, L) : '')}</div> });
      ui.menu(anchor, items, { at: at ?? null });
    },
    [ui, engine, err, L, lang, meId, boot?.me.manage],
  );

  const actions: BubbleActions = useMemo(
    () => ({
      quote: (m) => setQuote(m),
      jump,
      menu: msgMenu,
      retry: (m) => void engine.retry(m).catch(err),
      toggleDeleted: (m) =>
        setDelOpen((s) => {
          const n = new Set(s);
          if (n.has(m.id)) n.delete(m.id);
          else n.add(m.id);
          return n;
        }),
      lightbox,
      openChatWith: onNew,
      linkPreview: (url) => engine.api.linkPreview(url).then((r) => (r.ok === false ? null : r), () => null),
      chatTitle: c?.title ?? '',
      meId,
    }),
    [engine, jump, msgMenu, err, lightbox, onNew, c?.title, meId],
  );

  const togglePickMsg = (mid: number) =>
    setMpick((p) => {
      if (!p) return p;
      const n = new Set(p);
      if (n.has(mid)) n.delete(mid);
      else n.add(mid);
      return n;
    });
  const deletePickedMsgs = async () => {
    if (!mpick?.size || mbusy) return;
    const ok = await confirmDialog(L('{n} mesaj panelden silinsin mi? Mesajlar yalnız panelde gizlenir; kişinin WhatsApp\'ında kalır. Tek tek "Herkesten sil" bu ekranda değişmeden durur.', { n: mpick.size }), true);
    if (!ok) return;
    setMbusy(true);
    try {
      const r = await engine.bulkDelete({ messages: [...mpick] });
      ui.toast(L('{n} mesaj panelden silindi', { n: r.hidden }));
      setMpick(null);
    } catch (e) {
      ui.toast((e as Error).message, 'err');
    } finally {
      setMbusy(false);
    }
  };

  const headRef = useRef<HTMLElement>(null);
  const [compactHead, setCompactHead] = useState(false);
  useLayoutEffect(() => {
    const el = headRef.current;
    if (!el || !c) return;
    const measure = () => setCompactHead(el.clientWidth < 720);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [!!c]);
  if (!c) return null;
  const agentName = (aid: number) => boot?.agents.find((a) => a.id === aid)?.name;
  let sub: React.ReactNode;
  if (c.typing) sub = <span className="flxc-sub is-typing">{c.typing === 2 ? L('ses kaydediyor…') : L('yazıyor…')}</span>;
  else if (c.botBusy) sub = <span className="flxc-sub is-typing">{L('Asistan yazıyor…')}</span>;
  else {
    const bits: string[] = [];
    if (c.title !== c.phoneFmt && c.phoneFmt) bits.push(c.phoneFmt);
    if (c.assigned) bits.push(L('Atanan: {n}', { n: agentName(c.assigned) || '?' }));
    if (c.status === 'closed') bits.push(L('Kapalı'));
    if (c.optout) bits.push(L('Kara listede: mesaj gönderilmez'));
    if (conns.length > 1) {
      const cn = conns.find((x) => x.id === c.conn);
      if (cn) bits.push(cn.label);
    }
    sub = <span className="flxc-sub">{bits.join(' · ') || L('kişi bilgisi için dokunun')}</span>;
  }
  const patch = (p: Parameters<WaEngine['update']>[1], ok?: string) =>
    void engine.update(c.id, p).then(
      () => ok && ui.toast(ok),
      err,
    );
  const assignMenu = (anchor: HTMLElement) => {
    const items: Parameters<typeof ui.menu>[1] = (boot?.agents ?? []).map((a) => ({
      icon: 'person',
      label: a.id === meId ? L('{n} (ben)', { n: a.name }) : a.name,
      on: c.assigned === a.id,
      fn: () => patch({ assigned: a.id }),
    }));
    if (c.assigned) {
      items.push({ sep: true });
      items.push({ icon: 'close', label: L('Atamayı kaldır'), fn: () => patch({ assigned: 0 }) });
    }
    ui.menu(anchor, items);
  };
  const botTip = ({ on: L('Asistan bu sohbete otomatik cevap veriyor. Kapatmak için tıklayın.'), paused: L('Bir temsilci yazdığı için asistan bir süre susuyor. Hemen açmak için tıklayın.'), off: L('Bu sohbette asistan kapalı. Açmak için tıklayın.') } as Record<string, string>)[c.bot];
  const botLbl = ({ on: L('Asistan açık'), paused: L('Asistan beklemede'), off: L('Asistan kapalı') } as Record<string, string>)[c.bot];

  const rows: React.ReactNode[] = [];
  if (box?.note)
    rows.push(
      <div key="note" className="flxc-sys flxc-sys-warn">
        <I n="warn" />
        {L('Eski mesajlar WhatsApp hattından alınamadı: {e}', { e: box.note })}
      </div>,
    );
  if (box && !box.more && box.loaded)
    rows.push(
      <div key="lock" className="flxc-sys flxc-sys-lock">
        <I n="lock" />
        {L('Bu sohbetteki mesajlar yalnız yetkili temsilcilere görünür. Dahili notları müşteri görmez.')}
      </div>,
    );
  // Each sticky heading stops at its day's last bubble, including after loading older messages.
  const days: { ts: number; bubbles: React.ReactNode[] }[] = [];
  list.forEach((m, i) => {
    const p = list[i - 1];
    let day = days[days.length - 1];
    if (!day || !sameDayTs(day.ts, m.ts)) {
      day = { ts: m.ts, bubbles: [] };
      days.push(day);
    }
    day.bubbles.push(<Bubble key={m.id} m={m} a={actions} first={!sameGroup(p, m)} open={delOpen.has(m.id)} flash={flash === m.id} sel={!!mpick?.has(m.id)} />);
  });
  for (const day of days) {
    rows.push(
      <div key={new Date(day.ts).toDateString()} className="flxc-day-group">
        <div className="flxc-day">
          <span>{dayLabelL(day.ts, L, lang)}</span>
        </div>
        {day.bubbles}
      </div>,
    );
  }

  // Dar alanda (üstteki yönetim barıyla çakışmasın) asistan/ata/kapat düğmeleri ⋮ menüsüne taşınır.
  const moreMenu = (anchor: HTMLElement) => {
    const base: Parameters<typeof ui.menu>[1] = chatMenuItems(engine, c, L, meId, () => setInfo(true), ui.toast);
    if (boot?.me.manage) base.push({ icon: 'check', label: L('Mesajları seç (toplu sil)'), fn: () => setMpick(new Set()) });
    if (!compactHead) return ui.menu(anchor, base);
    const extra: Parameters<typeof ui.menu>[1] = [];
    if (boot?.bot && c.bot && !c.group)
      extra.push({
        icon: 'bot',
        label: botLbl,
        on: c.bot === 'on',
        fn: () =>
          void engine.setBot(c.id, c.bot !== 'on').then(
            () => ui.toast(c.bot !== 'on' ? L('Asistan açıldı') : L('Asistan kapatıldı')),
            err,
          ),
      });
    extra.push({ icon: 'assign', label: L('Ata'), fn: () => assignMenu(anchor) });
    if (extra.length) extra.push({ sep: true });
    ui.menu(anchor, [...extra, ...base]);
  };

  return (
    <>
      <header className="flxc-chat-head" ref={headRef}>
        <Ib n="back" title={L('Geri')} cls="flxc-back" onClick={() => engine.open(null)} />
        <Button variant="ghost" type="button" className="flxc-head-who" aria-expanded={info} aria-haspopup="dialog" title={L('Kişi bilgisi')} onClick={() => setInfo(!info)}>
          <Av c={c} />
          <span className="flxc-head-t">
            <strong>{c.title}</strong>
            {sub}
          </span>
          <I n="down" cls="flxc-contact-chevron" />
        </Button>
        <div className="flxc-head-actions">
          {!compactHead && boot?.bot && c.bot && !c.group && (
            <Button variant="secondary" size="sm"
              type="button"
              className={'flxc-botpill is-' + c.bot}
              title={botTip}
              onClick={() =>
                void engine.setBot(c.id, c.bot !== 'on').then(
                  () => ui.toast(c.bot !== 'on' ? L('Asistan açıldı') : L('Asistan kapatıldı')),
                  err,
                )
              }
            >
              <I n="bot" />
              <span>{botLbl}</span>
            </Button>
          )}
          {!compactHead && <Ib n="assign" title={L('Ata')} cls={'flxc-hb-sec' + (c.assigned ? ' is-on' : '')} onClick={(e) => assignMenu(e.currentTarget)} />}
          {compactHead ? null : c.status === 'closed' ? (
            <Ib n="reopen" title={L('Sohbeti yeniden aç')} cls="flxc-hb-sec" onClick={() => patch({ status: 'open' })} />
          ) : (
            <Ib n="done" title={L('Sohbeti kapat')} cls="flxc-hb-sec" onClick={() => patch({ status: 'closed' }, L('Sohbet kapatıldı'))} />
          )}
          <Ib n="more" title={L('Menü')} onClick={(e) => moreMenu(e.currentTarget)} />
        </div>
      </header>
      <div className="flxc-msgs-wrap">
        <div className={'flxc-msgs' + (mpick ? ' is-picking' : '')} tabIndex={-1} ref={scroller} onScroll={onScroll}>
          <div
            className="flxc-msgs-in"
            ref={inner}
            onClickCapture={mpick ? (e) => {
              const node = (e.target as HTMLElement).closest<HTMLElement>('[data-mid]');
              e.preventDefault();
              e.stopPropagation();
              const m = node ? list.find((x) => x.id === Number(node.dataset.mid)) : undefined;
              if (m && pickable(m)) togglePickMsg(m.id);
            } : undefined}
            onContextMenuCapture={mpick ? (e) => (e.preventDefault(), e.stopPropagation()) : undefined}
            onDoubleClickCapture={mpick ? (e) => e.stopPropagation() : undefined}
          >
            {rows}
          </div>
        </div>
        {box?.loading && !list.length && (
          <div className="flxc-chat-loading" role="status" aria-label={L('Mesajlar yükleniyor')}>
            <span className="flxc-spin" aria-hidden="true" />
          </div>
        )}
        <Button variant="secondary" size="icon"
          type="button"
          className="flxc-down"
          hidden={atBottom}
          aria-label={L('En alta in')}
          onClick={() => scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: 'smooth' })}
        >
          <I n="down" />
          <Badge variant="success" radius="full" className="flxc-badge" hidden={!newCount}>
            {newCount}
          </Badge>
        </Button>
      </div>
      {mpick ? (
        <div className="flxc-selbar flxc-selbar-msgs" role="toolbar" aria-label={L('Seçim')}>
          <Ib n="close" title={L('Seçimi bitir')} onClick={() => setMpick(null)} />
          <span className="flxc-selbar-n">{L('{n} seçili', { n: mpick.size })}</span>
          <Button variant="ghost" size="sm" type="button" className="flxc-link" onClick={() => {
            const all = list.filter(pickable).map((m) => m.id);
            setMpick(mpick.size && mpick.size === all.length ? new Set() : new Set(all));
          }}>
            {mpick.size && mpick.size === list.filter(pickable).length ? L('Seçimi kaldır') : L('Yüklenenlerin tümünü seç')}
          </Button>
          <Button variant="destructive" size="sm" type="button" className="flxc-btn flxc-btn-sm flxc-btn-danger" disabled={!mpick.size || mbusy} onClick={() => void deletePickedMsgs()}>
            <I n="trash" />
            {L('Panelden sil')}
          </Button>
        </div>
      ) : (
      <Composer
        engine={engine}
        chatId={c.id}
        chatTitle={c.title}
        quote={quote}
        clearQuote={() => setQuote(null)}
        replies={boot?.replies ?? []}
        ai={!!boot?.ai}
        chips={chips && boot?.chips !== false}
        repliesUrl={boot?.me.manage ? settingsUrl : ''}
        onSent={() => ((stick.current = true), setAtBottom(true))}
        inject={inject}
        fromBar={<FromBar c={c} conns={conns} L={L} onPick={(id, ok) => patch({ replyConn: id }, ok)} menu={ui.menu} />}
      />
      )}
      {del && <DeleteDialog m={del} engine={engine} meId={meId} manage={!!boot?.me.manage} onClose={() => setDel(null)} />}
    </>
  );
}

function DeleteDialog({ m, engine, meId, manage, onClose }: { m: FlxcMessage; engine: WaEngine; meId: number; manage: boolean; onClose: () => void }) {
  const { L } = useL();
  const ui = useUi();
  const [busy, setBusy] = useState(false);
  const now = Date.now();
  const mine = m.userId === meId || manage;
  const until = m.revokeUntil || 0;
  const canAll = m.dir === 'out' && until > now && mine;
  let why: string;
  if (m.dir === 'in') why = L('Gelen mesajı WhatsApp karşı taraftan silmeye izin vermez; mesaj kişinin telefonunda kalır, yalnız panelde gizlenir.');
  else if (!until) why = L('Bu kanalda herkesten silme desteklenmiyor; mesaj yalnız panelde gizlenir, kişinin telefonunda kalır.');
  else if (until <= now) why = L('Herkesten silme süresi doldu. Mesaj kişinin telefonunda kalır, yalnız panelde gizlenir.');
  else if (!mine) why = L('Bu mesajı yalnız gönderen ya da yönetici herkesten silebilir; siz panelde gizleyebilirsiniz.');
  else why = L('Herkesten silinirse mesaj kişinin telefonunda da "Bu mesaj silindi" olur. Kalan süre: yaklaşık {n} saat.', { n: Math.max(1, Math.round((until - now) / 3600000)) });
  const go = (scope: 'everyone' | 'panel') => {
    if (busy) return;
    setBusy(true);
    void engine.deleteMessage(m, scope).then(
      () => (onClose(), ui.toast(scope === 'everyone' ? L('Herkesten silindi') : L('Panelde gizlendi'))),
      (e: Error) => (setBusy(false), ui.toast(e.message, 'err')),
    );
  };
  return (
    <Modal title={L('Mesajı sil')} cls="flxc-exp flxc-del-dlg" onClose={onClose}>
      <p className={canAll ? 'flxc-help' : 'flxc-warn'}>{why}</p>
      <p className="flxc-help">{L('Silinen mesaj sunucuda saklanır: sohbette "Bu mesaj silindi" satırı görünür, ekip tıklayıp içeriği açabilir. Yapay zekâ silinen mesajı okumaz.')}</p>
      <div className="flxc-del-acts">
        {canAll && (
          <Button variant="destructive" type="button" className="flxc-btn flxc-btn-block flxc-btn-danger" disabled={busy} onClick={() => go('everyone')}>
            <I n="trash" />
            {L('Herkesten sil')}
          </Button>
        )}
        <Button variant={canAll ? 'outline' : 'destructive'} type="button" className={'flxc-btn flxc-btn-block' + (canAll ? ' flxc-btn-ghost flxc-del-hide' : ' flxc-btn-danger')} disabled={busy} onClick={() => go('panel')}>
          <I n="block" />
          {L('Yalnız panelde gizle')}
        </Button>
      </div>
    </Modal>
  );
}

/**
 * 1.88.0: account the reply goes from. Same number = one chat across accounts; by default the reply follows the account the
 * person last wrote to (a connected one). Shown only with more than one WhatsApp account, never for groups or site chats.
 */
function FromBar({ c, conns, L, onPick, menu }: {
  c: FlxcChat;
  conns: FlxcConnection[];
  L: L;
  onPick: (id: string, ok: string) => void;
  menu: ReturnType<typeof useUi>['menu'];
}) {
  const wa = conns;
  if (wa.length < 2 || c.group || (c.channel && c.channel !== 'whatsapp')) return null;
  const curId = c.replyConn ?? c.conn;
  const cur = wa.find((x) => x.id === curId);
  const down = (x: FlxcConnection) => !!x.state && x.state !== 'open' && x.state !== 'connecting';
  const pick = (anchor: HTMLElement) =>
    menu(anchor, [
      { icon: 'reopen', label: L('Otomatik: kişinin son yazdığı hesap'), on: !c.replyPinned, fn: () => onPick('', L('Cevap kişinin son yazdığı hesaptan gidecek')) },
      { sep: true },
      ...wa.map((x) => ({
        icon: 'phone',
        label: x.label + (down(x) ? ' · ' + L('bağlı değil') : ''),
        on: !!c.replyPinned && x.id === curId,
        fn: () => onPick(x.id, L('Cevap {n} hesabından gidecek', { n: x.label })),
      })),
    ]);
  return (
    <div className="flxc-frombar">
      <span>{L('Gönderen')}:</span>
      <Button variant="ghost" type="button" className="flxc-link" onClick={(e) => pick(e.currentTarget)} aria-haspopup="menu">
        <span className="flxc-conn-dot" style={{ background: cur?.color || '#25d366' }} />
        {cur ? cur.label : L('Bağlı hesap yok')}
        {!c.replyPinned && cur && <em> · {L('otomatik')}</em>}
        <I n="down" />
      </Button>
    </div>
  );
}
