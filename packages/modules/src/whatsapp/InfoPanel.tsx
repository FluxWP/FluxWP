// Sağdan açılan kişi bilgisi, sohbet işlemleri ve eklenti bölümleri.
import { Alert, AlertDescription, Button, Field, Input, SelectField, SelectOption, SheetDescription, SheetFooter, SheetHeader, SheetTitle, Textarea } from '@fluxwp/ui/reui';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useStore } from 'zustand';
import type { FlxcSection } from '@fluxwp/core';
import type { WaEngine } from './engine';
import { I, type IconName } from './icons';
import { Av, Ib, Modal, fmt, useL, useUi } from './ui';

function Head({ icon, children }: { icon?: IconName; children: ReactNode }) {
  return (
    <span className="flxc-info-h">
      {icon && <I n={icon} />}
      {children}
    </span>
  );
}

export function InfoPanel({ engine, id, onInsert, onLightbox }: { engine: WaEngine; id: number | null; onInsert: (s: string) => void; onLightbox: (src: string) => void }) {
  const { L, lang } = useL();
  const ui = useUi();
  const c = useStore(engine.store, (s) => (id ? s.chats[id] : undefined));
  const chats = useStore(engine.store, (s) => s.chats);
  const boot = useStore(engine.store, (s) => s.boot);
  const [sections, setSections] = useState<FlxcSection[]>([]);
  const edited = useRef({ name: false, notes: false });
  const saveButton = useRef<HTMLButtonElement>(null);
  const [savingName, setSavingName] = useState(false);
  const [name, setName] = useState(c?.name ?? '');
  const [notes, setNotes] = useState(c?.notes ?? '');
  const [phoneIn, setPhoneIn] = useState('');
  const [mergeId, setMergeId] = useState(0);
  const [askMerge, setAskMerge] = useState(false);
  const [linkBusy, setLinkBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const phoneKey = c?.phone ?? '';

  useEffect(() => {
    if (!id) return;
    let live = true;
    const snapshot = engine.s.chats[id];
    setSections([]);
    void engine.api.chat(id).then(
      (r) => {
        if (!live) return;
        // Geç dönen ayrıntılar, açılıştan sonra yapılan değişiklikleri ezmesin.
        const latest = engine.s.chats[id];
        if (!edited.current.name && !edited.current.notes && latest === snapshot) engine.upsert(r.chat);
        setSections(r.sections);
        if (!edited.current.name) setName(r.chat.name);
        if (!edited.current.notes) setNotes(r.chat.notes);
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [engine, id, phoneKey]);
  const isHiddenLid = !!(c && !c.group && (c.channel || 'whatsapp') === 'whatsapp' && !c.phone && /@lid$/.test(c.jid || ''));
  const mergeCandidates = useMemo(() => {
    if (!c || !isHiddenLid || !boot?.me.manage) return [];
    const norm = (s: string) => s.trim().toLocaleLowerCase('tr');
    const keys = [c.name, c.pushName, c.title].map(norm).filter(Boolean);
    const sameName = (other: typeof c) => {
      const okeys = [other.name, other.pushName, other.title].map(norm).filter(Boolean);
      return keys.some((k) => okeys.includes(k));
    };
    return Object.values(chats)
      .filter((other) => !other.group && other.id !== c.id && other.conn === c.conn && !!other.phone)
      .sort((a, b) => Number(sameName(b)) - Number(sameName(a)) || b.lastTs - a.lastTs || b.id - a.id);
  }, [boot?.me.manage, c, chats, isHiddenLid]);

  if (!c) return null;
  const patch = (p: Parameters<WaEngine['update']>[1], ok?: string) =>
    void engine.update(c.id, p).then(
      () => ok && ui.toast(ok),
      (e: Error) => ui.toast(e.message, 'err'),
    );
  const saveName = () => {
    if (!edited.current.name || savingName || name.trim() === c.name) return;
    setSavingName(true);
    void engine.update(c.id, { name: name.trim() }).then(
      (updated) => {
        edited.current.name = false;
        setName(updated.name);
        ui.toast(L('Kişi adı kaydedildi'));
      },
      (e: Error) => ui.toast(e.message, 'err'),
    ).finally(() => setSavingName(false));
  };
  const savePhone = () => {
    const v = phoneIn.trim();
    if (!v || linkBusy) return;
    setLinkBusy(true);
    void engine
      .update(c.id, { phone: v })
      .then(
        (updated) => {
          setPhoneIn('');
          setMergeId(0);
          ui.toast(updated.id !== c.id ? L('Sohbetler birleştirildi') : L('Numara kaydedildi'));
        },
        (e: Error) => ui.toast(e.message, 'err'),
      )
      .finally(() => setLinkBusy(false));
  };
  const doMerge = () => {
    if (!mergeId || linkBusy) return;
    setAskMerge(false);
    setLinkBusy(true);
    void engine
      .update(c.id, { mergeInto: mergeId })
      .then(
        () => {
          setPhoneIn('');
          setMergeId(0);
          ui.toast(L('Sohbetler birleştirildi'));
        },
        (e: Error) => ui.toast(e.message, 'err'),
      )
      .finally(() => setLinkBusy(false));
  };
  const labels = boot?.labels ?? [];
  const agents = boot?.agents ?? [];
  const f = fmt(lang);

  return (
    <>
      <SheetHeader>
        <SheetTitle>{L('Kişi bilgisi')}</SheetTitle>
      </SheetHeader>
      <div className="flxc-info-body">
        <div className="flxc-info-hero">
          {c.avatar ? (
            <Button variant="ghost" size={null} type="button" className="flxc-info-av" title={L('Büyüt')} aria-label={L('Fotoğrafı büyüt')} onClick={() => onLightbox(c.avatar)}>
              <Av c={c} size="xl" />
            </Button>
          ) : (
            <Av c={c} size="xl" />
          )}
          <SheetDescription className="flxc-contact-title">{c.title}</SheetDescription>
          {c.pushName && c.pushName !== c.name && (c.channel || 'whatsapp') === 'whatsapp' && <small className="flxc-muted">{L('WhatsApp adı: {n}', { n: c.pushName })}</small>}
          <div className="flxc-info-phone">
            <span>{c.phoneFmt || c.jid}</span>
            {c.phone && (
              <Ib
                n="copy"
                title={L('Numarayı kopyala')}
                onClick={() =>
                  void navigator.clipboard?.writeText('+' + c.phone).then(
                    () => ui.toast(L('Kopyalandı')),
                    () => undefined,
                  )
                }
              />
            )}
            {c.phone && (
              <Button asChild variant="ghost" size="icon" className="flxc-ib">
                <a href={'tel:+' + c.phone} title={L('Ara')} aria-label={L('Ara')}>
                  <I n="phone" />
                </a>
              </Button>
            )}
          </div>
        </div>
        <div className="flxc-info-sec">
          <Field label={<Head icon="edit">{L('Kişi adı')}</Head>} group>
          <div className="flxc-info-row">
            <Input
              aria-label={L('Kişi adı')}
              value={name}
              placeholder={c.pushName || c.phoneFmt}
              disabled={savingName}
              onChange={(e) => {
                edited.current.name = true;
                setName(e.target.value);
              }}
              onBlur={(e) => {
                if (e.relatedTarget !== saveButton.current) saveName();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) saveName();
              }}
            />
            <Button ref={saveButton} type="button" disabled={!edited.current.name || savingName || name.trim() === c.name} onClick={saveName}>
              {L('Kaydet')}
            </Button>
          </div>
          </Field>
        </div>
        {boot?.me.manage && isHiddenLid && (
          <div className="flxc-info-sec">
            <Field
              label={<Head icon="link">{L('Numara ekle veya birleştir')}</Head>}
              group
              help={L('Numara zaten başka bir sohbette kayıtlıysa iki sohbet otomatik birleşir; sonraki gizli numaralı mesajlar da o sohbete düşer.')}
            >
            <div className="flxc-info-row">
              <Input
                type="tel"
                value={phoneIn}
                placeholder={L('+90 5xx xxx xx xx')}
                aria-label={L('Telefon numarası')}
                disabled={linkBusy}
                onChange={(e) => setPhoneIn(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && savePhone()}
              />
              <Button type="button" disabled={linkBusy || !phoneIn.trim()} onClick={savePhone}>
                {L('Kaydet')}
              </Button>
            </div>
            {mergeCandidates.length > 0 && (
              <div className="flxc-info-row">
                <SelectField
                  aria-label={L('Mevcut kişiyle birleştir')}
                  value={mergeId}
                  disabled={linkBusy}
                  onValueChange={(next) => setMergeId(+next)}
                >
                  <SelectOption value="0">{L('— Mevcut sohbet seçin —')}</SelectOption>
                  {mergeCandidates.map((other) => (
                    <SelectOption key={other.id} value={other.id}>
                      {other.title + ' · ' + (other.phoneFmt || '+' + other.phone)}
                    </SelectOption>
                  ))}
                </SelectField>
                <Button type="button" variant="outline" disabled={linkBusy || !mergeId} onClick={() => setAskMerge(true)}>
                  {L('Birleştir')}
                </Button>
              </div>
            )}
            </Field>
            {askMerge && mergeId > 0 && (
              <Modal
                title={L('Sohbetleri birleştir')}
                onClose={() => setAskMerge(false)}
                foot={
                  <>
                    <Button variant="outline" type="button" disabled={linkBusy} onClick={() => setAskMerge(false)}>
                      {L('Vazgeç')}
                    </Button>
                    <Button variant="destructive" type="button" disabled={linkBusy} onClick={doMerge}>
                      {L('Birleştir')}
                    </Button>
                  </>
                }
              >
                <Alert variant="destructive">
                  <AlertDescription>
                    {L('Bu sohbetin mesajları, notları ve kişi hafızası "{n}" sohbetine taşınır, bu sohbet silinir. Geri alınamaz.', {
                      n: chats[mergeId]?.title || '#' + mergeId,
                    })}
                  </AlertDescription>
                </Alert>
              </Modal>
            )}
          </div>
        )}
        <div className="flxc-info-sec">
          <Field label={<Head icon="label">{L('Etiketler')}</Head>} group>
          <div className="flxc-info-labels">
            {labels.map((l) => {
              const on = c.labels.includes(l.id);
              return (
                <Button
                  variant="secondary"
                  size="sm"
                  aria-pressed={on}
                  key={l.id}
                  type="button"
                  className="flxc-chip flxc-chip-label"
                  style={{ ['--lc' as string]: l.color }}
                  onClick={() => {
                    const ls = on ? c.labels.filter((x) => x !== l.id) : [...c.labels, l.id];
                    patch({ labels: ls.length ? ls : [''] });
                  }}
                >
                  <i className="flxc-dot" />
                  {l.name}
                </Button>
              );
            })}
            {!labels.length && <small className="flxc-muted">{L('Etiketler Ayarlar sayfasından tanımlanır.')}</small>}
          </div>
          </Field>
        </div>
        <div className="flxc-info-sec">
          <Field label={<Head icon="assign">{L('Atanan temsilci')}</Head>}>
          <SelectField value={c.assigned} onValueChange={(next) => patch({ assigned: +next })}>
            <SelectOption value="0">{L('— Atanmadı —')}</SelectOption>
            {agents.map((a) => (
              <SelectOption key={a.id} value={a.id}>
                {a.name}
              </SelectOption>
            ))}
          </SelectField>
          </Field>
        </div>
        {boot?.me.manage && !!boot.staff?.length && !c.group && (
          <div className="flxc-info-sec">
            <Field
              label={<Head icon="person">{L('Personel')}</Head>}
              help={
                !c.phone && /@lid$/.test(c.jid || '')
                  ? L('WhatsApp bu kişinin numarasını gizliyor, asistan personeli numaradan tanıyamaz. Bu kişi ekibinizdense buradan bağlayın; asistan personel araçlarını açar.')
                  : L('Asistan personeli Flux Roles profilindeki numaradan tanır. Numara eşleşmiyorsa buradan bağlayabilirsiniz; numarası bilinen sohbette numara önceliklidir.')
              }
            >
            <SelectField
              value={c.staffUser ?? 0}
              onValueChange={(next) => patch({ staffUser: +next }, +next ? L('Sohbet personele bağlandı') : L('Personel bağlantısı kaldırıldı'))}
            >
              <SelectOption value="0">{L('— Personel değil —')}</SelectOption>
              {boot.staff.map((u) => (
                <SelectOption key={u.id} value={u.id}>
                  {u.name}
                </SelectOption>
              ))}
            </SelectField>
            </Field>
          </div>
        )}
        <div className="flxc-info-sec">
          <Field label={<Head icon="note">{L('Kişi notları')}</Head>}>
          <Textarea
            rows={4}
            value={notes}
            placeholder={L('Bu kişi hakkında yalnız temsilcilerin göreceği notlar')}
            onChange={(e) => {
              const v = e.target.value;
              edited.current.notes = true;
              setNotes(v);
              if (timer.current) clearTimeout(timer.current);
              timer.current = setTimeout(() => patch({ notes: v }, L('Not kaydedildi')), 900);
            }}
          />
          </Field>
        </div>
        <div>
          {sections.map((s) => (
            <div key={s.id} className="flxc-info-sec">
              <h3>
                <Head icon={s.id === 'flxs' ? 'cert' : s.id === 'flxb' ? 'gift' : undefined}>{s.title}</Head>
              </h3>
              {s.items.map((it, i) => (
                <div key={i} className="flxc-info-item">
                  <span>
                    <strong>{it.label}</strong>
                    {it.sub && <small>{it.sub}</small>}
                  </span>
                  {it.url && (
                    <Button asChild variant="ghost" size="icon" className="flxc-ib">
                      <a href={it.url} target="_blank" rel="noopener" title={L('Aç')} aria-label={L('Aç')}>
                        <I n="open" />
                      </a>
                    </Button>
                  )}
                  {it.insert && <Ib n="send" title={L('Mesaja ekle')} onClick={() => onInsert(it.insert!)} />}
                </div>
              ))}
            </div>
          ))}
        </div>
        <p className="flxc-info-since">{L('İlk kayıt: {d}', { d: f.long(c.created) })}</p>
      </div>
      <SheetFooter className="flxc-info-actions">
        <Button variant="outline" size="sm" type="button" onClick={() => patch({ pinned: !c.pinned })}>
          <I n="pin" />
          {c.pinned ? L('Sabitlemeyi kaldır') : L('Sohbeti sabitle')}
        </Button>
        {c.status === 'closed' ? (
          <Button variant="outline" size="sm" type="button" onClick={() => patch({ status: 'open' })}>
            <I n="reopen" />
            {L('Sohbeti yeniden aç')}
          </Button>
        ) : (
          <Button variant="outline" size="sm" type="button" className="flxc-danger" onClick={() => patch({ status: 'closed' })}>
            <I n="done" />
            {L('Sohbeti kapat')}
          </Button>
        )}
      </SheetFooter>
    </>
  );
}
