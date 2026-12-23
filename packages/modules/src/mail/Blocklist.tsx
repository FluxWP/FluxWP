// Blocklist: people who asked not to be messaged. Two kinds in one list: blocked on every channel (Flux Chat)
// and "no promotions" on one channel (they replied STOP). Each row says when and how, what the person wrote and
// the last message before it.
import { useEffect, useState, type FormEvent, type ReactElement } from 'react';
import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxMailBlockAdd, FlxMailBlocklist, FlxMailBlockRemove, FlxMailOptoutAdd, FlxMailOptoutRemove, FlxMailSettings } from '@fluxwp/graphql/operations';
import type { FlxMailBlocklistQuery, FlxMailBlocklistQueryVariables } from '@fluxwp/graphql/types';
import { Ban, ShieldCheck } from 'lucide-react';
import { DataTable, ListFilters, listPerPage, Loading, type DataTableColumn } from '@fluxwp/ui';
import { Button, Field, Input, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { ConfirmDialog, EmptyBox, Note, Section, StatusBadge, useTyped } from '../parts';
import { adminHref, cursorAt, errorText, LoadError, payloadError, useMail } from './common';
import { LogDialog } from './Logs';

type Entry = FlxMailBlocklistQuery['flxMailBlocklist']['nodes'][number];
type Kind = NonNullable<FlxMailBlocklistQueryVariables['type']>;
type Channel = NonNullable<FlxMailBlocklistQueryVariables['channel']>;
const KINDS: Kind[] = ['BLOCK', 'OPTOUT'];
const CHANNELS: Channel[] = ['EMAIL', 'WHATSAPP', 'SMS'];
const LIST = 'flxi-blocklist';

export function BlocklistPage({ type: type0, channel: channel0, search: search0 }: { type: string; channel: string; search: string }) {
  const { t, toast, go, adminUrl, lang } = useMail();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [typed, setTyped, q, find] = useTyped(search0, () => setPage(1));
  const [type, setType] = useState(type0.toUpperCase());
  const [channel, setChannel] = useState(channel0.toUpperCase());
  const [per, setPer] = useState(() => Math.min(50, listPerPage(LIST, 20)));
  const [adding, setAdding] = useState(false);
  const [log, setLog] = useState<number | null>(null);
  const [removing, setRemoving] = useState<Entry | null>(null);
  const blockRemove = useFlxMutation(FlxMailBlockRemove);
  const optoutRemove = useFlxMutation(FlxMailOptoutRemove);
  useEffect(() => {
    setType(type0.toUpperCase());
    setChannel(channel0.toUpperCase());
    find(search0);
  }, [type0, channel0, search0]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setPage(1), [type, channel, per]);

  const list = useFlxQuery(
    FlxMailBlocklist,
    {
      first: per,
      after: cursorAt((page - 1) * per),
      type: KINDS.find((k) => k === type),
      channel: CHANNELS.find((c) => c === channel),
      search: q || undefined,
    },
    { placeholderData: keepPreviousData },
  );
  const rows = list.data?.flxMailBlocklist.nodes ?? [];
  const total = list.data?.flxMailBlocklist.totalCount ?? 0;
  const full = list.data?.flxMailFullBlocks;
  const filtered = Boolean(type || channel);
  const reload = () => {
    void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxMailBlocklist) });
    void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxMailSettings) });
  };

  const remove = async (e: Entry) => {
    try {
      const r =
        e.kind === 'BLOCK' || !e.channel
          ? (await blockRemove.mutateAsync({ input: { id: e.databaseId } })).flxMailBlockRemove
          : (await optoutRemove.mutateAsync({ input: { channel: e.channel, recipient: e.recipient } })).flxMailOptoutRemove;
      const err = payloadError(r?.errors);
      toast(err ?? r?.message ?? '', err ? 'error' : 'ok');
      setRemoving(null);
      reload();
    } catch (error) {
      toast(errorText(error, t('Something went wrong.')), 'error');
    }
  };

  const columns: DataTableColumn<Entry>[] = [
    {
      id: 'person',
      label: t('Person'),
      className: 'flxpt-block',
      render: (e) => (
        <span className="flxpt-cell">
          {e.personUrl ? (
            <a href={e.personUrl}>
              <strong>{e.name || e.address}</strong>
            </a>
          ) : (
            <strong>{e.name || e.address}</strong>
          )}
          <Sub
            items={[
              e.name ? <bdi key="a">{e.address}</bdi> : null,
              e.email ? <span key="e">{e.email}</span> : null,
              e.chatUrl ? (
                <a key="c" href={e.chatUrl}>
                  {t('Open chat')}
                </a>
              ) : null,
              e.personUrl ? (
                <a key="p" href={e.personUrl}>
                  {t('Contact card')}
                </a>
              ) : null,
            ]}
          />
        </span>
      ),
    },
    {
      id: 'type',
      label: t('Type'),
      minPreset: 'simple',
      render: (e) => (
        <span className="flxpt-cell">
          <StatusBadge tone={e.kind === 'BLOCK' ? 'bad' : 'warn'}>{e.kind === 'BLOCK' ? t('Blocked') : t('No promotions')}</StatusBadge>
          <small>{e.channelLabel}</small>
        </span>
      ),
    },
    {
      id: 'when',
      label: t('When and how'),
      render: (e) => (
        <span className="flxpt-cell">
          <span className="flxpt-nowrap">{e.at?.label ?? '—'}</span>
          <small>{[e.at?.relative, e.how].filter(Boolean).join(' · ')}</small>
        </span>
      ),
    },
    {
      id: 'details',
      label: t('Details'),
      className: 'flxpt-block flxmail-details',
      render: (e) => (
        <span className="flxpt-cell">
          {e.reason ? (
            <span>
              <small>{t('Reason')}:</small> {e.reason}
            </span>
          ) : null}
          {e.said ? (
            <span>
              <small>{t('They wrote')}:</small> <q>{e.said}</q>
            </span>
          ) : null}
          {e.lastSent ? <LastSent sent={e.lastSent} onOpen={setLog} /> : null}
          {!e.reason && !e.said && !e.lastSent ? '—' : null}
        </span>
      ),
    },
    {
      id: 'actions',
      label: t('Actions'),
      locked: true,
      className: 'flxpt-num',
      render: (e) => (
        <Button type="button" variant="outline" size="sm" aria-label={t('Remove') + ': ' + (e.name || e.address)} onClick={() => setRemoving(e)}>
          {t('Remove')}
        </Button>
      ),
    },
  ];

  return (
    <>
      <div className="flxpt-row is-end">
        <Button type="button" variant={adding ? 'outline' : 'default'} aria-expanded={adding} aria-controls="flxi-bl-add" onClick={() => setAdding(!adding)}>
          {adding ? t('Cancel') : t('Add to the blocklist')}
        </Button>
      </div>
      {adding ? (
        <AddForm
          full={full === true}
          onDone={() => {
            setAdding(false);
            reload();
          }}
        />
      ) : null}
      <DataTable<Entry>
        id={LIST}
        label={t('Blocklist')}
        locale={lang}
        rows={rows}
        rowId={(e) => e.id}
        columns={columns}
        features={['search', 'filters', 'pagination', 'resizing', 'reordering']}
        busy={list.isFetching}
        searchActive={q !== ''}
        filtersActive={filtered}
        toolbar={(visible) => (
          <ListFilters
            id={LIST}
            locale={lang}
            search={visible.search && { label: t('Phone, email or reason'), value: typed, onChange: setTyped, onSubmit: () => find(), ...(typed ? { onClear: () => find('') } : {}) }}
            chips={
              visible.filters && (
                <div className="flxmail-filters">
                  <SelectField aria-label={t('Type')} value={type} onValueChange={setType}>
                    <SelectOption value="">{t('All types')}</SelectOption>
                    <SelectOption value="BLOCK">{t('Blocked')}</SelectOption>
                    <SelectOption value="OPTOUT">{t('No promotions')}</SelectOption>
                  </SelectField>
                  <SelectField aria-label={t('Channel')} value={channel} onValueChange={setChannel}>
                    <SelectOption value="">{t('All channels')}</SelectOption>
                    <SelectOption value="EMAIL">{t('Email')}</SelectOption>
                    <SelectOption value="WHATSAPP">WhatsApp</SelectOption>
                    <SelectOption value="SMS">SMS</SelectOption>
                  </SelectField>
                  {filtered ? (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => {
                        setType('');
                        setChannel('');
                      }}
                    >
                      {t('Clear')}
                    </Button>
                  ) : null}
                </div>
              )
            }
          />
        )}
        pagination={{ total, per, page, onPage: setPage, onPer: setPer, options: [10, 20, 50] }}
        status={
          list.isLoading ? (
            <Loading />
          ) : list.isError && !list.data ? (
            <LoadError error={list.error} retry={() => void list.refetch()} />
          ) : rows.length === 0 ? (
            <EmptyBox icon={ShieldCheck} title={filtered || q ? t('No matching entries.') : t('Nobody is on the blocklist.')} />
          ) : undefined
        }
      />
      {full === false ? <p className="flxpt-muted">{t('Full blocks are kept by Flux Chat. Install it to block people on all channels from here and from chats.')}</p> : null}
      <p>
        <a
          href={adminHref(adminUrl, 'flxi-ayarlar') + '#iptal'}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey) return;
            e.preventDefault();
            go('settings', { section: 'iptal' });
          }}
        >
          {t('STOP keywords and replies')}
        </a>
      </p>
      {log !== null ? <LogDialog id={log} onClose={() => setLog(null)} /> : null}
      {removing ? (
        <ConfirmDialog
          title={(removing.name || removing.address) + ' · ' + removing.channelLabel}
          text={
            removing.kind === 'BLOCK'
              ? t('Messages will be sent to this person again on all channels. Remove only if they asked for it.')
              : t('Promotional messages will be sent to this person again. Remove only if they asked for it.')
          }
          cancel={t('Cancel')}
          action={t('Remove')}
          busy={blockRemove.isPending || optoutRemove.isPending}
          onConfirm={() => void remove(removing)}
          onClose={() => setRemoving(null)}
        />
      ) : null}
    </>
  );
}

function Sub({ items }: { items: (ReactElement | null)[] }) {
  const shown = items.filter((x): x is ReactElement => x !== null);
  if (!shown.length) return null;
  return (
    <small>
      {shown.map((x, i) => (
        <span key={x.key}>
          {i ? ' · ' : ''}
          {x}
        </span>
      ))}
    </small>
  );
}

function LastSent({ sent, onOpen }: { sent: NonNullable<Entry['lastSent']>; onOpen: (id: number) => void }) {
  const { t, go, adminUrl } = useMail();
  return (
    <span>
      <small>{t('After')}:</small>{' '}
      <Button type="button" variant="link" size={null} className="flxpt-link" onClick={() => onOpen(sent.logId)}>
        {sent.text || '—'}
      </Button>{' '}
      <small>
        ({sent.at?.short ?? ''}
        {sent.campaign ? (
          <>
            {' · '}
            <a
              href={adminHref(adminUrl, 'flxi-kayitlar') + '&campaign=' + sent.campaignId}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey) return;
                e.preventDefault();
                go('logs', { campaign: String(sent.campaignId) });
              }}
            >
              {sent.campaign}
            </a>
          </>
        ) : sent.source ? (
          ' · ' + sent.source
        ) : null}
        )
      </small>
    </span>
  );
}

function AddForm({ full, onDone }: { full: boolean; onDone: () => void }) {
  const { t, toast } = useMail();
  const blockAdd = useFlxMutation(FlxMailBlockAdd);
  const optoutAdd = useFlxMutation(FlxMailOptoutAdd);
  const [phone, setPhone] = useState('');
  const [kind, setKind] = useState('WHATSAPP');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const busy = blockAdd.isPending || optoutAdd.isPending;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError('');
    try {
      const r =
        kind === 'BLOCK'
          ? (await blockAdd.mutateAsync({ input: { phone, note } })).flxMailBlockAdd
          : (await optoutAdd.mutateAsync({ input: { phone, note, channel: kind === 'SMS' ? 'SMS' : 'WHATSAPP' } })).flxMailOptoutAdd;
      const err = payloadError(r?.errors);
      if (err) {
        setError(err);
        return;
      }
      toast(r?.message ?? '');
      onDone();
    } catch (x) {
      setError(errorText(x, t('Something went wrong.')));
    }
  };
  return (
    <Section id="flxi-bl-add" icon={Ban} title={t('Add to the blocklist')}>
      <form className="flxpt-stack" onSubmit={(e) => void submit(e)}>
        <div className="flxpt-fields">
          <Field label={t('Phone')} required>
            <Input type="tel" value={phone} required autoFocus placeholder="0532 123 45 67" aria-invalid={error ? true : undefined} onChange={(e) => setPhone(e.target.value)} />
          </Field>
          <Field label={t('Type')}>
            <SelectField value={kind} onValueChange={setKind}>
              <SelectOption value="WHATSAPP">{t('No promotions · WhatsApp')}</SelectOption>
              <SelectOption value="SMS">{t('No promotions · SMS')}</SelectOption>
              {full ? <SelectOption value="BLOCK">{t('Blocked · all channels')}</SelectOption> : null}
            </SelectField>
          </Field>
          <Field label={t('Reason (optional)')}>
            <Input type="text" value={note} maxLength={250} placeholder={t('e.g. Asked on the phone')} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>
        {error ? <Note kind="bad">{error}</Note> : null}
        <div className="flxpt-row">
          <Button type="submit" disabled={busy}>
            {t('Add')}
          </Button>
        </div>
      </form>
    </Section>
  );
}
