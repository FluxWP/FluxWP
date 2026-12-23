// The saved lines: WhatsApp numbers grouped by their server, then SMS accounts.
import { Fragment, useMemo, useState } from 'react';
import { ChevronLeft, CloudCog, MessageSquareText, Plug, Plus, Smartphone } from 'lucide-react';
import { useFlxMutation } from '@fluxwp/graphql/react';
import { FlxMailConnectionDefault } from '@fluxwp/graphql/operations';
import { Button, DropdownMenuItem, DropdownMenuSeparator } from '@fluxwp/ui/reui';
import { ConfirmDialog, EmptyBox, NoticeBar, RowMenu, Section, StatusBadge } from '../../parts';
import { errorText, payloadError, useMail } from '../common';
import { CHANNELS, isEvo, NO_STATUS, stateLabel, stateTone, StatusText, useRest, type Conn, type Data, type Nav, type Open, type Status, type WaState } from './common';

interface Actions {
  setOpen: (o: Open) => void;
  setState: (id: number, s: WaState) => void;
  reload: () => Promise<unknown>;
  setFlash: (s: Status) => void;
  nav: Nav;
}

export function BackLink({ nav }: { nav: Nav }) {
  const { t } = useMail();
  return (
    <div className="flxpt-row">
      <Button variant="outline" type="button" onClick={() => nav()}>
        <ChevronLeft aria-hidden="true" className="flxpt-flip" />
        {t('Connections')}
      </Button>
    </div>
  );
}

export function List({ data, live, flash, ...actions }: Actions & { data: Data; live: Record<number, WaState>; flash: Status }) {
  const { t, lang } = useMail();
  const { nav, setFlash } = actions;
  const types = useMemo(() => Object.fromEntries(data.types.map((x) => [x.type, x])), [data.types]);
  const add = (
    <Button type="button" onClick={() => nav({ edit: 'new' })}>
      <Plus aria-hidden="true" />
      {t('Add connection')}
    </Button>
  );
  return (
    <>
      <NoticeBar notice={flash.text ? { kind: flash.kind === 'err' ? 'bad' : 'ok', text: flash.text } : null} close={t('Close')} onClose={() => setFlash(NO_STATUS)} />
      {data.items.length ? (
        <div className="flxmail-top">
          <p className="flxpt-muted">{t('Each row is one line. Press "Connect" to link a WhatsApp number or see its status.')}</p>
          {add}
        </div>
      ) : (
        <Section>
          <EmptyBox icon={Plug} title={t('No connections yet')} body={t('Add a WhatsApp server or an SMS account to start sending.')} />
          <div className="flxmail-center">{add}</div>
        </Section>
      )}
      {CHANNELS.map(([ch, chLabel]) => {
        const list = data.items.filter((c) => c.channel === ch);
        if (!list.length) return null;
        // WhatsApp: grouped by server (numbers on the same server together).
        const groups = new Map<string, Conn[]>();
        list.forEach((c) => {
          const key = ch === 'whatsapp' ? (c.host ? c.type + '|' + c.host : c.type) : 'sms';
          groups.set(key, [...(groups.get(key) ?? []), c]);
        });
        return (
          <Section
            key={ch}
            icon={ch === 'sms' ? MessageSquareText : Smartphone}
            title={
              <>
                {chLabel} <StatusBadge>{list.length.toLocaleString(lang)}</StatusBadge>
              </>
            }
          >
            {[...groups.entries()].map(([key, rows]) => {
              const first = rows[0]!;
              const lines = (
                <ul className="flxmail-list">
                  {rows.map((c) => (
                    <Row key={c.databaseId} c={c} live={live[c.databaseId]} {...actions} />
                  ))}
                </ul>
              );
              if (ch !== 'whatsapp') return <Fragment key={key}>{lines}</Fragment>;
              return (
                <div key={key} className="flxmail-server">
                  <div className="flxmail-server__head">
                    <CloudCog size={16} aria-hidden="true" />
                    <span className="flxpt-cell">
                      <strong>{first.host || types[first.type]?.label || first.type}</strong>
                      <small>{types[first.type]?.name ?? first.type}</small>
                    </span>
                    {isEvo(first.type) ? (
                      <Button variant="ghost" size="sm" type="button" onClick={() => nav({ edit: 'new', type: first.type, copy: String(first.databaseId) })}>
                        <Plus aria-hidden="true" />
                        {t('Add account on this server')}
                      </Button>
                    ) : null}
                  </div>
                  {lines}
                </div>
              );
            })}
          </Section>
        );
      })}
      {data.certificates ? <p className="flxpt-muted">{t('Flux Certificates sends WhatsApp and SMS through the active connections here; certificate emails use the corporate template.')}</p> : null}
    </>
  );
}

function Row({ c, live, setOpen, setState, reload, setFlash, nav }: Actions & { c: Conn; live: WaState | undefined }) {
  const { t } = useMail();
  const rest = useRest();
  const makeDefault = useFlxMutation(FlxMailConnectionDefault);
  const [st, setSt] = useState<Status>(NO_STATUS);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const evo = isEvo(c.type);
  const cloud = c.type === 'wacloud';
  const state = live ?? { state: c.state, me: '' };
  const isOpen = state.state === 'open';

  const waAct = async (path: 'restart' | 'logout') => {
    setConfirmLogout(false);
    setSt({ text: t('Please wait…'), kind: '' });
    try {
      const s = await rest<WaState>('wa/' + c.databaseId + '/' + path, {});
      setState(c.databaseId, s);
      setSt({ text: t('OK'), kind: 'ok' });
    } catch (e) {
      setSt({ text: t('Error') + ': ' + errorText(e, ''), kind: 'err' });
    }
  };
  const asDefault = async () => {
    try {
      const r = await makeDefault.mutateAsync({ input: { id: c.databaseId } });
      const err = payloadError(r.flxMailConnectionDefault?.errors);
      setFlash(err ? { text: err, kind: 'err' } : { text: r.flxMailConnectionDefault?.message ?? '', kind: 'ok' });
      void reload();
    } catch (e) {
      setFlash({ text: errorText(e, t('Something went wrong.')), kind: 'err' });
    }
  };
  const openWa = (forcePick: boolean) => setOpen({ kind: 'wa', id: c.databaseId, name: c.name, pick: forcePick || c.noInstance, number: '' });

  return (
    <li className="flxmail-conn">
      <div className="flxpt-cell">
        <span className="flxpt-row">
          <strong>{c.name}</strong>
          {c.isDefault ? <StatusBadge tone="accent">{t('Default')}</StatusBadge> : null}
          {c.active ? null : <StatusBadge>{t('Disabled')}</StatusBadge>}
          {evo || cloud ? (
            <StatusBadge tone={stateTone(state.state)} title={state.error || state.name || undefined}>
              {live ? stateLabel(t, live) : c.stateLabel}
            </StatusBadge>
          ) : null}
          {cloud && c.appSecretMissing ? <StatusBadge tone="warn">{t('App Secret missing · webhook off')}</StatusBadge> : null}
        </span>
        <span className="flxpt-muted">
          {c.detail}
          {c.testOk !== null ? (
            <>
              {' · '}
              <span className={c.testOk ? 'flxmail-ok' : 'flxmail-bad'}>{c.testOk ? t('Test successful') : c.testError}</span>
            </>
          ) : null}
          {c.origin ? ' · ' + t('Migrated from Flux Certificates') : null}
        </span>
        <StatusText s={st} />
      </div>
      <div className="flxpt-row">
        {cloud ? (
          <Button type="button" variant="outline" onClick={() => setOpen({ kind: 'wac', id: c.databaseId, name: c.name })}>
            {t('Setup')}
          </Button>
        ) : null}
        {evo && !isOpen ? (
          <Button type="button" onClick={() => openWa(false)}>
            {t('Connect')}
          </Button>
        ) : null}
        <Button variant="outline" type="button" onClick={() => setOpen({ kind: 'test', conn: c })}>
          {t('Test')}
        </Button>
        <RowMenu label={t('More actions')} name={c.name}>
          <DropdownMenuItem onSelect={() => nav({ edit: String(c.databaseId) })}>{t('Edit')}</DropdownMenuItem>
          {evo ? (
            <>
              <DropdownMenuItem onSelect={() => openWa(false)}>{t('Status / reconnect (QR)')}</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => openWa(true)}>{t('Change account (server list / new)')}</DropdownMenuItem>
              {c.noInstance ? null : <DropdownMenuItem onSelect={() => setOpen({ kind: 'prov', conn: c })}>{t('Provider settings')}</DropdownMenuItem>}
              <DropdownMenuItem onSelect={() => void waAct('restart')}>{t('Restart')}</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setConfirmLogout(true)}>{t('Log the number out')}</DropdownMenuItem>
              {c.type === 'flxwpapi' ? <DropdownMenuItem onSelect={() => setOpen({ kind: 'server', conn: c })}>{t('Server settings')}</DropdownMenuItem> : null}
            </>
          ) : null}
          {c.isDefault ? null : <DropdownMenuItem onSelect={() => void asDefault()}>{t('Make default')}</DropdownMenuItem>}
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => setOpen({ kind: 'del', conn: c })}>
            {t('Delete…')}
          </DropdownMenuItem>
        </RowMenu>
      </div>
      {confirmLogout ? (
        <ConfirmDialog
          title={t('Log the number out')}
          text={t("Log the number out? Messages won't arrive; reconnecting needs a QR scan.")}
          cancel={t('Cancel')}
          action={t('Log the number out')}
          onConfirm={() => void waAct('logout')}
          onClose={() => setConfirmLogout(false)}
        />
      ) : null}
    </li>
  );
}
