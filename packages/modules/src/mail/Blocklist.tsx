// Blocklist: people who asked not to be messaged. Two kinds in one list: blocked on every channel (Flux Chat)
// and "no promotions" on one channel (they replied STOP). Each row says when and how, what the person wrote and
// the last message before it.
import { useEffect, useState, type FormEvent, type ReactElement } from 'react';
import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxMailBlockAdd, FlxMailBlocklist, FlxMailBlockRemove, FlxMailOptoutAdd, FlxMailOptoutRemove, FlxMailSettings } from '@fluxwp/graphql/operations';
import type { FlxMailBlocklistQuery, FlxMailBlocklistQueryVariables } from '@fluxwp/graphql/types';
import { ListBar, ListPages, Loading, listPerPage } from '@fluxwp/ui';
import { Badge, Button, Card, CardTitle, Input, Label, SelectField, SelectOption, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import { adminHref, ConfirmDialog, cursorAt, errorText, payloadError, useMail } from './common';
import { LogDialog } from './Logs';

type Entry = FlxMailBlocklistQuery['flxMailBlocklist']['nodes'][number];
type Kind = NonNullable<FlxMailBlocklistQueryVariables['type']>;
type Channel = NonNullable<FlxMailBlocklistQueryVariables['channel']>;
const KINDS: Kind[] = ['BLOCK', 'OPTOUT'];
const CHANNELS: Channel[] = ['EMAIL', 'WHATSAPP', 'SMS'];
const LIST = 'flxi-blocklist';

export function BlocklistPage({ type: type0, channel: channel0, search: search0 }: { type: string; channel: string; search: string }) {
  const { t, toast, go, adminUrl } = useMail();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const [search, setSearch] = useState(search0);
  const [q, setQ] = useState(search0);
  const [type, setType] = useState(type0.toUpperCase());
  const [channel, setChannel] = useState(channel0.toUpperCase());
  const [per, setPer] = useState(() => Math.min(50, listPerPage(LIST, 20)));
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const [log, setLog] = useState<number | null>(null);
  const [removing, setRemoving] = useState<Entry | null>(null);
  const blockRemove = useFlxMutation(FlxMailBlockRemove);
  const optoutRemove = useFlxMutation(FlxMailOptoutRemove);
  useEffect(() => {
    setType(type0.toUpperCase());
    setChannel(channel0.toUpperCase());
    setSearch(search0);
    setQ(search0);
  }, [type0, channel0, search0]);
  useEffect(() => setPage(1), [q, type, channel, per]);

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
  const filtered = Boolean(q || type || channel);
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

  return (
    <div>
      <ListBar
        id={LIST}
        className="flxi-filters"
        onSubmit={() => setQ(search.trim())}
        onClear={
          filtered
            ? () => {
                setSearch('');
                setQ('');
                setType('');
                setChannel('');
              }
            : undefined
        }
        search={<Input type="search" value={search} placeholder={t('Phone, email or reason')} aria-label={t('Phone, email or reason')} onChange={(e) => setSearch(e.target.value)} />}
        primary={
          <>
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
          </>
        }
      />
      <div className="flxi-bl-toolbar">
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
      {list.isError ? (
        <p className="flxi-err" role="alert">
          {errorText(list.error, t('Something went wrong.'))}{' '}
          <Button type="button" variant="link" size={null} onClick={() => void list.refetch()}>
            {t('Try again')}
          </Button>
        </p>
      ) : null}
      {list.isLoading && !list.data ? (
        <Loading />
      ) : list.data ? (
        <Card className="flxi-card flxi-card--flush" aria-busy={list.isFetching}>
          <div className="flxi-tablewrap">
            <Table className="flxi-table flxi-table--bl">
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">{t('Person')}</TableHead>
                  <TableHead scope="col">{t('Type')}</TableHead>
                  <TableHead scope="col">{t('When and how')}</TableHead>
                  <TableHead scope="col">{t('Details')}</TableHead>
                  <TableHead scope="col">
                    <span className="flxmail-sr">{t('Remove')}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.length ? null : (
                  <TableRow>
                    <TableCell colSpan={5} className="flxi-empty">
                      {filtered ? t('No matching entries.') : t('Nobody is on the blocklist.')}
                    </TableCell>
                  </TableRow>
                )}
                {rows.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="flxi-bl-person">
                      {e.personUrl ? (
                        <a className="flxi-bl-name" href={e.personUrl}>
                          {e.name || e.address}
                        </a>
                      ) : (
                        <strong className="flxi-bl-name">{e.name || e.address}</strong>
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
                    </TableCell>
                    <TableCell>
                      <Badge radius="full" variant={e.kind === 'BLOCK' ? 'destructive-light' : 'warning-light'}>
                        {e.kind === 'BLOCK' ? t('Blocked') : t('No promotions')}
                      </Badge>
                      <div className="flxi-muted">{e.channelLabel}</div>
                    </TableCell>
                    <TableCell className="flxi-nowrap">
                      {e.at?.label ?? '—'}
                      <div className="flxi-muted">{[e.at?.relative, e.how].filter(Boolean).join(' · ')}</div>
                    </TableCell>
                    <TableCell className="flxi-bl-detail">
                      {e.reason ? (
                        <div>
                          <span className="flxi-bl-k">{t('Reason')}</span> {e.reason}
                        </div>
                      ) : null}
                      {e.said ? (
                        <div>
                          <span className="flxi-bl-k">{t('They wrote')}</span> <q>{e.said}</q>
                        </div>
                      ) : null}
                      {e.lastSent ? <LastSent sent={e.lastSent} onOpen={setLog} /> : null}
                      {!e.reason && !e.said && !e.lastSent ? <span className="flxi-muted">—</span> : null}
                    </TableCell>
                    <TableCell className="flxi-bl-act">
                      <Button type="button" variant="outline" size="sm" aria-label={t('Remove') + ': ' + (e.name || e.address)} onClick={() => setRemoving(e)}>
                        {t('Remove')}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Card>
      ) : null}
      <ListPages id={LIST} total={total} per={per} page={page} onPage={setPage} onPer={setPer} options={[10, 20, 50]} />
      {full === false ? <p className="flxi-muted">{t('Full blocks are kept by Flux Chat. Install it to block people on all channels from here and from chats.')}</p> : null}
      <p className="flxi-muted">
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
          yes={t('Remove')}
          danger
          busy={blockRemove.isPending || optoutRemove.isPending}
          onYes={() => void remove(removing)}
          onClose={() => setRemoving(null)}
        />
      ) : null}
    </div>
  );
}

function Sub({ items }: { items: (ReactElement | null)[] }) {
  const shown = items.filter((x): x is ReactElement => x !== null);
  if (!shown.length) return null;
  return (
    <div className="flxi-muted flxi-bl-sub">
      {shown.map((x, i) => (
        <span key={x.key}>
          {i ? ' · ' : ''}
          {x}
        </span>
      ))}
    </div>
  );
}

function LastSent({ sent, onOpen }: { sent: NonNullable<Entry['lastSent']>; onOpen: (id: number) => void }) {
  const { t, go, adminUrl } = useMail();
  return (
    <div>
      <span className="flxi-bl-k">{t('After')}</span>{' '}
      <Button type="button" variant="link" size={null} className="flxi-bl-log" onClick={() => onOpen(sent.logId)}>
        {sent.text || '—'}
      </Button>{' '}
      <span className="flxi-muted">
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
      </span>
    </div>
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
    <Card className="flxi-card flxi-bl-add" id="flxi-bl-add">
      <CardTitle className="flxi-card__title">{t('Add to the blocklist')}</CardTitle>
      <form className="flxi-bl-form" onSubmit={(e) => void submit(e)}>
        <Label className="flxi-field">
          <span>{t('Phone')}</span>
          <Input type="tel" value={phone} required autoFocus placeholder="0532 123 45 67" aria-invalid={error ? true : undefined} aria-describedby={error ? 'flxi-bl-err' : undefined} onChange={(e) => setPhone(e.target.value)} />
        </Label>
        <Label className="flxi-field">
          <span>{t('Type')}</span>
          <SelectField aria-label={t('Type')} value={kind} onValueChange={setKind}>
            <SelectOption value="WHATSAPP">{t('No promotions · WhatsApp')}</SelectOption>
            <SelectOption value="SMS">{t('No promotions · SMS')}</SelectOption>
            {full ? <SelectOption value="BLOCK">{t('Blocked · all channels')}</SelectOption> : null}
          </SelectField>
        </Label>
        <Label className="flxi-field">
          <span>{t('Reason (optional)')}</span>
          <Input type="text" value={note} maxLength={250} placeholder={t('e.g. Asked on the phone')} onChange={(e) => setNote(e.target.value)} />
        </Label>
        <Button type="submit" disabled={busy}>
          {t('Add')}
        </Button>
      </form>
      {error ? (
        <p className="flxi-err" id="flxi-bl-err" role="alert">
          {error}
        </p>
      ) : null}
    </Card>
  );
}
