// Files of a tracked item, wherever the screen shows them (board card, detail panel): one preview window (PDF,
// video, photo, audio) with Download / Open in a new page and the send buttons, and the same send buttons for
// the detail card. A send goes over WhatsApp through Flux Chat (FlxDonationTrackFileSend): "again" = to the owner
// (or to staff, following Flux Chat › Messages meant for the donor), to the partner for the prayer PDF, "to me" =
// the signed-in user's own number, "to a number" = any number typed in the shared phone field.
import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useGraphQL } from '@fluxwp/graphql/react';
import { FlxDonateTrack, FlxDonateTrackBoard, FlxDonateTrackItem, FlxDonationTrackFileSend } from '@fluxwp/graphql/operations';
import { FilePreview, PhoneField, readPhone, confirmDialog } from '@fluxwp/ui';
import { Button } from '@fluxwp/ui/reui';
import { Note } from '../parts';
import { Ico, useDonate } from './shared';

export type MediaFile = { att: number; key: string; url: string; downloadUrl: string; kind: string; name: string; meta?: string; sent?: string[] };

type To = 'owner' | 'me' | 'number';

/** A document made on request (the prayer PDF) goes to the partner; a kept file goes to the owner. */
const isDoc = (f: MediaFile) => f.att === 0 && f.key !== '';

/** The send mutation with its notice; `after` runs once it went through (refresh the screen). */
export function useSendFile(after?: () => void) {
  const { t, told } = useDonate();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const m = useFlxMutation(FlxDonationTrackFileSend, {
    onSuccess: (r) => {
      const res = r.flxDonationTrackFileSend;
      const err = res?.errors?.[0]?.message;
      if (err || !res?.message) {
        const n = { kind: 'error' as const, text: err || t('The action could not be completed.') };
        setMsg(n);
        told(n);
        return;
      }
      const n = { kind: 'ok' as const, text: res.message };
      setMsg(n);
      told(n);
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxDonateTrackItem) });
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxDonateTrackBoard) });
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxDonateTrack) });
      after?.();
    },
    onError: (e: Error) => {
      const n = { kind: 'error' as const, text: e.message || t('The action could not be completed.') };
      setMsg(n);
      told(n);
    },
  });
  return { msg, clear: () => setMsg(null), pending: m.isPending, send: (itemId: number, f: MediaFile, to: To, phone = '') => m.mutate({ input: { id: itemId, ...(isDoc(f) ? { doc: f.key } : { att: f.att }), to, phone } }) };
}

/**
 * Send buttons of one file: again (owner / partner), to me, to a number. The confirmation is flxDialog.
 * `compact` = one row of small buttons (preview window); otherwise the buttons of a file card.
 */
export function SendButtons({ itemId, file, myPhone, canSend, send, pending, small }: { itemId: number; file: MediaFile; myPhone: string; canSend: boolean; send: ReturnType<typeof useSendFile>['send']; pending: boolean; small?: boolean }) {
  const { t } = useDonate();
  const [typing, setTyping] = useState(false);
  const [bad, setBad] = useState('');
  const ph = useRef<HTMLDivElement>(null);
  if (!canSend) return null;
  const doc = isDoc(file);
  const ask = async (text: string, to: To, phone = '') => {
    if (await confirmDialog(text)) send(itemId, file, to, phone);
  };
  return (
    <>
      <Button size={small ? 'xs' : 'sm'} type="button" disabled={pending} onClick={() => void ask(doc ? t('Send this PDF to the partner again?') : t('Send this file to its owner again?'), 'owner')}>
        {doc ? t('Send to the partner again') : t('Send to the owner again')}
      </Button>
      <Button
        variant="outline"
        size={small ? 'xs' : 'sm'}
        type="button"
        disabled={pending || !myPhone}
        title={myPhone ? undefined : t('Add your WhatsApp number to your profile first.')}
        onClick={() => void ask(t('Send this file to yourself (%s)?', myPhone), 'me')}
      >
        {t('Send to me')}
      </Button>
      <Button variant="outline" size={small ? 'xs' : 'sm'} type="button" disabled={pending} aria-expanded={typing} onClick={() => setTyping((v) => !v)}>
        {t('Send to a number…')}
      </Button>
      {typing ? (
        <div className="flxpt-row flxdn-sendnum">
          <PhoneField ref={ph} label={t('Phone')} country={t('Country')} />
          <Button
            size={small ? 'xs' : 'sm'}
            type="button"
            disabled={pending}
            onClick={() => {
              const p = readPhone(ph.current);
              if (!p.value || p.bad) return setBad(t('Enter a valid phone number.'));
              setBad('');
              void ask(t('Send this file to %s?', p.value), 'number', p.value);
            }}
          >
            {t('Send')}
          </Button>
          {bad ? <Note kind="bad">{bad}</Note> : null}
        </div>
      ) : null}
    </>
  );
}

/** The preview window of a card or a file: the file, Download, Open in a new page, and the send buttons. */
export function FileViewer({ itemId, file, canSend, myPhone, onClose }: { itemId: number; file: MediaFile; canSend: boolean; myPhone: string; onClose: () => void }) {
  const { t } = useDonate();
  const s = useSendFile();
  return (
    <FilePreview
      kind={file.kind}
      url={file.url}
      name={file.name}
      onClose={onClose}
      actions={
        <>
          {s.msg ? <Note kind={s.msg.kind === 'error' ? 'bad' : 'ok'}>{s.msg.text}</Note> : null}
          <div className="flxpt-row">
            <Button variant="outline" size="sm" asChild>
              <a href={file.downloadUrl} download={file.name}>
                <Ico name="download" size={14} />
                {t('Download')}
              </a>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <a href={file.url} target="_blank" rel="noopener noreferrer">
                <Ico name="external" size={14} />
                {t('Open in new page')}
              </a>
            </Button>
          </div>
          <div className="flxpt-row">
            <SendButtons itemId={itemId} file={file} myPhone={myPhone} canSend={canSend} send={s.send} pending={s.pending} small />
          </div>
        </>
      }
    />
  );
}
