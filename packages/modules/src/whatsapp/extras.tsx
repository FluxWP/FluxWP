// Yeni sohbet penceresi, sekmeli emoji seçici, ses kaydı çubuğu (klasik Flux Chat işaretlemesi).
import { useEffect, useId, useRef, useState } from 'react';
import { Button, Input, Label, NativeSelect, NativeSelectOption } from '@fluxwp/ui/reui';
import type { WaEngine } from './engine';
import { I } from './icons';
import { Ib, Modal, fmtSecs, store, useL } from './ui';

/* ---------- yeni sohbet ---------- */

export function NewChat({ engine, prefill, prefName, onClose, onOpen, toast }: { engine: WaEngine; prefill?: string; prefName?: string; onClose: () => void; onOpen: (id: number) => void; toast: (m: string, k?: 'err') => void }) {
  const { L } = useL();
  const conns = engine.s.conns;
  const [phone, setPhone] = useState(prefill ?? '');
  const [name, setName] = useState(prefName ?? '');
  const [conn, setConn] = useState(conns[0]?.id ?? '');
  const [chk, setChk] = useState<Awaited<ReturnType<WaEngine['api']['checkNumber']>> | null>(null);
  const [checking, setChecking] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const id = useId();
  useEffect(() => {
    const timer = setTimeout(() => ref.current?.focus(), 50);
    return () => clearTimeout(timer);
  }, []);

  const account = conns.length > 1 ? conn : '';
  useEffect(() => {
    setChk(null);
    setChecking(false);
    if (phone.replace(/\D+/g, '').length < 10) return;
    let current = true;
    const h = setTimeout(() => {
      setChecking(true);
      void engine.api.checkNumber(phone, account).catch(() => null).then((result) => {
        if (!current) return;
        setChk(result);
        setChecking(false);
      });
    }, 450);
    return () => {
      current = false;
      clearTimeout(h);
    };
  }, [phone, account, engine]);

  const short = phone.replace(/\D+/g, '').length < 10;
  const invalid = !!chk && (!chk.valid || chk.exists === false);
  const disabled = busy || short || checking || invalid;
  const go = async () => {
    if (disabled) return;
    if (chk?.chat) return onOpen(chk.chat);
    setBusy(true);
    try {
      const r = await engine.api.newChat({ phone, name: name || undefined, conn: account, check: true });
      engine.upsert(r.chat);
      onOpen(r.chat.id);
    } catch (e) {
      setBusy(false);
      toast((e as Error).message, 'err');
    }
  };
  const enter = (e: React.KeyboardEvent) => e.key === 'Enter' && !e.nativeEvent.isComposing && void go();

  return (
    <Modal title={L('Yeni sohbet')} cls="flxc-nc" onClose={onClose}>
      <div className="flxc-nc-art"><I n="newchat" /></div>
      <div className="flxc-lbl">
        <Label htmlFor={id + '-phone'}>{L('Telefon numarası')}</Label>
        <Input
          id={id + '-phone'}
          ref={ref}
          type="tel"
          className="flxc-field flxc-field-lg"
          placeholder={L('+90 5xx xxx xx xx')}
          autoComplete="tel"
          inputMode="tel"
          value={phone}
          aria-invalid={invalid}
          aria-describedby={id + '-status ' + id + '-help'}
          onChange={(e) => setPhone(e.target.value)}
          onKeyDown={enter}
        />
      </div>
      <div className="flxc-nc-status" role="status" id={id + '-status'}>
        {checking && (
          <span className="flxc-muted">
            <span className="flxc-spin flxc-spin-sm" />
            {L('Kontrol ediliyor…')}
          </span>
        )}
        {chk && !checking && !chk.valid && <span className="is-err"><I n="warn" />{L('Geçersiz numara')}</span>}
        {chk && !checking && chk.valid && chk.exists === true && <span className="is-ok"><I n="check" />{L('{p} WhatsApp kullanıyor', { p: chk.phoneFmt ?? '' })}</span>}
        {chk && !checking && chk.valid && chk.exists === false && <span className="is-err"><I n="warn" />{L('{p} numarasında WhatsApp yok', { p: chk.phoneFmt ?? '' })}</span>}
        {chk && !checking && chk.valid && chk.exists == null && <span className="flxc-muted">{L('{p} — WhatsApp kontrol edilemedi, yine de deneyebilirsiniz.', { p: chk.phoneFmt ?? '' })}</span>}
        {chk && !checking && chk.chat && <span className="flxc-muted">{L('Bu kişiyle sohbet zaten var: {n}', { n: chk.name ?? '' })}</span>}
      </div>
      <div className="flxc-lbl">
        <Label htmlFor={id + '-name'}>{L('Kişi adı')}</Label>
        <Input id={id + '-name'} type="text" className="flxc-field" placeholder={chk?.name || L('İsteğe bağlı')} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={enter} />
      </div>
      {conns.length > 1 && (
        <div className="flxc-lbl">
          <Label htmlFor={id + '-account'}>{L('Hangi hattan?')}</Label>
          <NativeSelect id={id + '-account'} className="flxc-select" value={conn} onChange={(e) => setConn(e.target.value)}>
            {conns.map((c) => (
              <NativeSelectOption key={c.id} value={c.id}>
                {c.label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      )}
      <Button type="button" className="flxc-btn flxc-btn-block" disabled={disabled} aria-busy={busy} onClick={() => void go()}>
        {busy ? <span className="flxc-spin flxc-spin-sm" /> : <I n="newchat" />}
        {chk?.chat ? L('Sohbete git') : L('Sohbeti başlat')}
      </Button>
      <p className="flxc-help" id={id + '-help'}>{L('Numarayı 0 ile, +90 ile ya da ülke koduyla yazabilirsiniz.')}</p>
    </Modal>
  );
}

/* ---------- emoji ---------- */

const EMOJI: Record<string, string> = {
  '🕒': '',
  '😀': '😀 😃 😄 😁 😆 😅 😂 🤣 😊 😇 🙂 😉 😍 🥰 😘 😋 😜 🤗 🤭 🤔 🤐 😐 😏 😌 😴 😷 🤒 🥳 😎 🤓 😕 😟 😮 😲 😳 🥺 😢 😭 😱 😤 😡',
  '👍': '👍 👎 👌 ✌️ 🤞 🤝 🤲 🙏 👏 🙌 👋 💪 👀 👉 👈 👆 👇 ☝️ ✍️ ✋ 🤚 🖐️ 🫶 🫡 🤙 💁 🙋 🙆 🙅 🤷 🤦 🧕 👨‍👩‍👧 👶 🧓',
  '❤️': '❤️ 🧡 💛 💚 💙 💜 🤎 🖤 🤍 💔 ❤️‍🩹 💕 💞 💓 💗 💖 💝 💯 ✨ ⭐ 🌟 🔥 🎉 🎊 🎁 🎈 🏆 🥇 ✅ ☑️ ❌ ⚠️ ❓ ❗ ‼️ 📌 📍 🔔 🆗 🆕 ➡️ ⬅️ 🔝',
  '🌱': '🌱 🌿 ☘️ 🍀 🌳 🌲 🌴 🌵 🌾 🍃 🍂 🍁 🌸 🌼 🌻 🌷 🌹 💐 🌍 🌎 🏞️ ⛰️ ☀️ 🌤️ ⛅ 🌧️ ❄️ 🌈 💧 🌊 🌙 ⭐ 🕊️ 🐝 🦋 🐦 🐑 🐄 🍎 🍞 🫖 ☕ 🍲 🥘 🍉 🥗',
  '📞': '📞 ☎️ 📱 💬 🗨️ 📧 📨 📅 🗓️ 🕒 ⏰ ⏳ 📝 📄 📃 📑 📎 🔗 🖨️ 💳 💰 💵 💸 🏦 🧾 🏠 🏢 🕌 🏫 🏥 🚚 🚗 🚌 ✈️ 📦 🔒 🔑 💡 📢 📣 📷 🎥 🎤 🔍 ⚙️ 🛠️',
};
const EMO_KEYS = Object.keys(EMOJI);
const emoRecentList = () => (store('emo_recent') || '').split(' ').filter(Boolean);
export function emoRecent(e: string) {
  const l = emoRecentList().filter((x) => x !== e);
  l.unshift(e);
  store('emo_recent', l.slice(0, 24).join(' '));
}

export function EmojiPicker({ onPick }: { onPick: (e: string) => void }) {
  const { L } = useL();
  const [cat, setCat] = useState(() => (emoRecentList().length ? '🕒' : EMO_KEYS[1]!));
  const list = cat === '🕒' ? emoRecentList() : EMOJI[cat]!.split(' ');
  return (
    <div className="flxc-emo">
      <div className="flxc-emo-tabs">
        {EMO_KEYS.map((k) => (
          <Button
            key={k}
            type="button"
            variant="ghost"
            size="icon"
            aria-pressed={k === cat}
            className={k === cat ? 'is-on' : ''}
            title={k === '🕒' ? L('Son kullanılanlar') : ''}
            onClick={(ev) => {
              ev.stopPropagation();
              setCat(k);
            }}
          >
            {k}
          </Button>
        ))}
      </div>
      <div className="flxc-emo-grid">
        {!list.length && <p className="flxc-emo-empty">{L('Son kullanılan emoji yok.')}</p>}
        {list.map((e) => (
          <Button
            key={e}
            type="button"
            variant="ghost"
            size="icon"
            onClick={(ev) => {
              ev.stopPropagation();
              onPick(e);
            }}
          >
            {e}
          </Button>
        ))}
      </div>
    </div>
  );
}

/* ---------- ses kaydı ---------- */

function pickMime(): string {
  const list = ['audio/ogg;codecs=opus', 'audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
  return typeof MediaRecorder !== 'undefined' ? (list.find((m) => MediaRecorder.isTypeSupported(m)) ?? '') : '';
}

export const canRecord = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';

/** Kayıt çubuğu; açılınca kayda başlar. Gönder → onDone(blob, ad). 0.7 sn'den kısa kayıt atılır. */
export function Recorder({ onDone, onCancel, onTick, onError }: { onDone: (b: Blob, name: string) => void; onCancel: () => void; onTick: () => void; onError: (m: string) => void }) {
  const { L } = useL();
  const [secs, setSecs] = useState(0);
  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const started = useRef(0);
  const cancelled = useRef(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let iv: ReturnType<typeof setInterval>;
    void navigator.mediaDevices.getUserMedia({ audio: true }).then(
      (s) => {
        stream = s;
        const mime = pickMime();
        const r = new MediaRecorder(s, mime ? { mimeType: mime } : undefined);
        r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
        r.onstop = () => {
          s.getTracks().forEach((tr) => tr.stop());
          const len = (Date.now() - started.current) / 1000;
          if (cancelled.current || len < 0.7) return onCancel();
          const type = r.mimeType || mime || 'audio/webm';
          const ext = type.includes('ogg') ? 'ogg' : type.includes('mp4') ? 'm4a' : 'webm';
          onDone(new Blob(chunks.current, { type }), `ses-${Date.now()}.${ext}`);
        };
        rec.current = r;
        started.current = Date.now();
        r.start(250);
        iv = setInterval(() => {
          setSecs((Date.now() - started.current) / 1000);
          onTick();
        }, 250);
      },
      () => (onError(L('Mikrofon izni verilmedi.')), onCancel()),
    );
    return () => {
      clearInterval(iv);
      if (rec.current?.state === 'recording') {
        cancelled.current = true;
        rec.current.stop();
      }
      stream?.getTracks().forEach((tr) => tr.stop());
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flxc-rec">
      <Ib n="trash" title={L('Kaydı sil')} cls="flxc-rec-del" onClick={() => ((cancelled.current = true), rec.current ? rec.current.stop() : onCancel())} />
      <span className="flxc-rec-dot" />
      <span className="flxc-rec-t">{fmtSecs(secs)}</span>
      <span className="flxc-rec-l">{L('Kaydediliyor…')}</span>
      <Button type="button" size="icon" className="flxc-send" aria-label={L('Gönder')} onClick={() => rec.current?.stop()}>
        <I n="send" />
      </Button>
    </div>
  );
}
