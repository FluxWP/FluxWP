// Deletes a connection; a number on an own server can be deleted there too.
import { useState } from 'react';
import { useFlxMutation } from '@fluxwp/graphql/react';
import { FlxMailConnectionDelete } from '@fluxwp/graphql/operations';
import { Check } from '@fluxwp/ui';
import { ConfirmDialog } from '../../parts';
import { errorText, payloadError, useMail } from '../common';
import { isEvo, type Conn } from './common';

export function DeleteDialog({ conn, onClose, onDone }: { conn: Conn; onClose: () => void; onDone: (msg: string, ok: boolean) => void }) {
  const { t } = useMail();
  const del = useFlxMutation(FlxMailConnectionDelete);
  const [remote, setRemote] = useState(false);
  const [opts, setOpts] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      const r = await del.mutateAsync({ input: { id: conn.databaseId, remote, options: opts } });
      const err = payloadError(r.flxMailConnectionDelete?.errors);
      onDone(err ?? r.flxMailConnectionDelete?.message ?? '', !err);
    } catch (x) {
      onDone(errorText(x, t('Something went wrong.')), false);
    }
  };
  return (
    <ConfirmDialog
      title={t('Delete connection')}
      text={t('Delete the connection "%s"?').replace('%s', conn.name)}
      cancel={t('Cancel')}
      action={t('Delete')}
      busy={busy}
      onConfirm={() => void submit()}
      onClose={onClose}
    >
      {conn.deleteNotice ? <p className="flxpt-muted">{conn.deleteNotice}</p> : null}
      {isEvo(conn.type) ? (
        <>
          <Check radio name="remote" value="0" checked={!remote} onChange={() => setRemote(false)} note={t('The number stays on the server; you can add it again later without a QR scan.')}>
            {t('Delete the connection only')}
          </Check>
          <Check radio name="remote" value="1" checked={remote} onChange={() => setRemote(true)} note={t('The session, message history and contacts are deleted on the server; adding it again needs a QR scan.')}>
            {t('Also delete from the server')}
          </Check>
        </>
      ) : null}
      {conn.deleteOptions.map((o) => (
        <Check key={o.name} checked={opts.includes(o.name)} onChange={(v) => setOpts((l) => (v ? [...l, o.name] : l.filter((x) => x !== o.name)))}>
          {o.label}
        </Check>
      ))}
    </ConfirmDialog>
  );
}
