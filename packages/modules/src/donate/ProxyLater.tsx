// 2.49.0: the donor's proxy (vekâlet) taken after the record was opened. A record of a kurban type may open
// without it; staff says "I took the proxy" here (board, donation page) and the history keeps how it was taken.
// The WhatsApp assistant records it itself when the donor agrees in the chat.
import { useState } from 'react';
import { useFlxMutation } from '@fluxwp/graphql/react';
import { FlxDonationTrackConsent } from '@fluxwp/graphql/operations';
import { Button, Input } from '@fluxwp/ui/reui';
import { useDonate } from './shared';

export function ProxyLater({ ids, donationId, onSaved, onCancel }: { ids?: number[]; donationId?: number; onSaved: () => void; onCancel?: () => void }) {
  const { t, told } = useDonate();
  const hows = [t('By phone'), t('Face to face'), t('On WhatsApp')];
  const [how, setHow] = useState(hows[0]!);
  const [note, setNote] = useState('');
  const m = useFlxMutation(FlxDonationTrackConsent, {
    onSuccess: (r) => {
      const x = r.flxDonationTrackConsent;
      const err = x?.errors?.[0]?.message;
      if (err || !x?.message) {
        told({ kind: 'error', text: err || t('The action could not be completed.') });
        return;
      }
      told({ kind: 'ok', text: x.message });
      onSaved();
    },
    onError: (e) => told({ kind: 'error', text: e.message || t('The action could not be completed.') }),
  });
  return (
    <div className="flxdn-plater">
      <p className="flxdn-plater__q">{t('The donor gave the proxy (vekâlet) after the record was opened? Say how you took it.')}</p>
      <div className="flxdn-seg flxdn-plater__how" role="radiogroup" aria-label={t('How')}>
        {hows.map((h) => (
          <Button variant="ghost" size="sm" key={h} type="button" role="radio" aria-checked={how === h} className={how === h ? 'is-on' : ''} onClick={() => setHow(h)}>
            {h}
          </Button>
        ))}
      </div>
      <Input type="text" className="flxdn-input flxdn-plater__note" maxLength={150} value={note} placeholder={t('Note (optional)')} onChange={(e) => setNote(e.target.value)} />
      <div className="flxdn-formactions">
        {onCancel ? (
          <Button variant="outline" size="sm" type="button" onClick={onCancel}>
            {t('Cancel')}
          </Button>
        ) : null}
        <Button size="sm"
          type="button"
          disabled={m.isPending}
          onClick={() => m.mutate({ ids: ids?.length ? ids : undefined, donationId, how: [how, note.trim()].filter(Boolean).join(' · ') })}
        >
          {t('I took the proxy')}
        </Button>
      </div>
    </div>
  );
}
