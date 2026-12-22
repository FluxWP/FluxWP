// Posts list and the approvals queue: tabs, search and filters, bulk actions, row actions, load more.
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCheck, Clock, Copy, Ellipsis, Inbox, MessageSquare, Pencil, Play, Plus, Repeat, Search, Trash2 } from 'lucide-react';
import { useFlxMutation, useFlxQuery } from '@fluxwp/graphql/react';
import { FlxSocialPostBulkAct, FlxSocialPostDelete, FlxSocialPostDuplicate, FlxSocialPosts } from '@fluxwp/graphql/operations';
import type { FlxSocialBulkAction, FlxSocialPostStatus } from '@fluxwp/graphql/types';
import { Check, Loading } from '@fluxwp/ui';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Input,
  SelectField,
  SelectOption,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@fluxwp/ui/reui';
import { NetDot, StatusBadge, STATUS_KEYS, errorText, excerpt, payloadError, postTime, useSocial, TARGET_KEYS, type Post, type Query } from './common';
import { Blank, Note } from './parts';

const PAGE = 20;
const TABS: { id: string; label: string; status: FlxSocialPostStatus[] }[] = [
  { id: 'all', label: 'All', status: [] },
  { id: 'draft', label: 'Drafts', status: ['DRAFT'] },
  { id: 'pending', label: 'Awaiting approval', status: ['PENDING'] },
  { id: 'scheduled', label: 'Scheduled', status: ['SCHEDULED', 'PUBLISHING'] },
  { id: 'published', label: 'Published', status: ['PUBLISHED', 'PARTIAL'] },
  { id: 'failed', label: 'Failed', status: ['FAILED', 'PARTIAL'] },
];

const ALL_STATUS = Object.keys(STATUS_KEYS) as FlxSocialPostStatus[];

function tabFromStatus(s: string | undefined): string {
  if (!s) return 'all';
  const want = s.split(',').sort().join(',');
  return TABS.find((x) => x.status.length && [...x.status].sort().join(',') === want)?.id ?? 'all';
}

export function PostsPage({ approvals, initial }: { approvals: boolean; initial: Query }) {
  const s = useSocial();
  const { t, boot } = s;
  const cfg = boot.flxSocialConfig;
  const [tab, setTab] = useState(() => tabFromStatus(initial.status));
  const [search, setSearch] = useState(initial.search ?? '');
  const [q, setQ] = useState(initial.search ?? '');
  const [account, setAccount] = useState(initial.account ?? '');
  const [mine, setMine] = useState(initial.mine === '1');
  const [limit, setLimit] = useState(PAGE);
  const [sel, setSel] = useState<string[]>([]);

  useEffect(() => {
    const id = window.setTimeout(() => setQ(search.trim()), 300);
    return () => window.clearTimeout(id);
  }, [search]);
  useEffect(() => {
    setLimit(PAGE);
    setSel([]);
  }, [tab, q, account, mine]);

  const status = useMemo<FlxSocialPostStatus[]>(() => {
    if (approvals) return ['PENDING'];
    const fromQuery = initial.status && tab === 'all' ? (initial.status.split(',').filter((x) => (ALL_STATUS as string[]).includes(x)) as FlxSocialPostStatus[]) : [];
    return fromQuery.length ? fromQuery : (TABS.find((x) => x.id === tab)?.status ?? []);
  }, [approvals, tab, initial.status]);

  const list = useFlxQuery(
    FlxSocialPosts,
    {
      first: limit,
      status: status.length ? status : undefined,
      search: q || undefined,
      accountId: account ? Number(account) : undefined,
      mine: mine || undefined,
      ascending: approvals || tab === 'scheduled' ? true : undefined,
    },
    { placeholderData: (prev) => prev },
  );

  const bulk = useFlxMutation(FlxSocialPostBulkAct);
  const del = useFlxMutation(FlxSocialPostDelete);
  const dup = useFlxMutation(FlxSocialPostDuplicate);

  const rows = list.data?.flxSocialPosts.nodes ?? [];

  const runBulk = (action: FlxSocialBulkAction) => {
    const go = () =>
      bulk.mutate(
        { input: { action, ids: sel } },
        {
          onSuccess: (r) => {
            const p = r.flxSocialPostBulkAct;
            const err = payloadError(p?.errors);
            if (err) s.toast(err, 'error');
            else s.toast(t('{n} posts updated.', { n: p?.done ?? 0 }) + (p?.issues?.length ? ' ' + p.issues.join(' ') : ''), p?.issues?.length ? 'error' : 'ok');
            setSel([]);
            s.refreshPosts();
          },
          onError: (e) => s.toast(errorText(e, t('Something went wrong.')), 'error'),
        },
      );
    if (action === 'DELETE')
      s.confirm({ title: t('Delete posts'), text: t('{n} posts will be deleted from the panel. Posts already shared stay on the networks.', { n: sel.length }), action: t('Delete'), danger: true, run: go });
    else go();
  };

  const rowDelete = (p: Post) => {
    const shared = p.targets.some((x) => x.status === 'PUBLISHED' && x.remoteUrl);
    s.confirm({
      title: t('Delete post'),
      text: shared ? t('This post is deleted from the panel only. To remove it from a network, open the post and use "Delete from network".') : t('This post will be deleted.'),
      action: t('Delete'),
      danger: true,
      run: () =>
        del.mutate(
          { input: { id: p.id } },
          {
            onSuccess: (r) => {
              const err = payloadError(r.flxSocialPostDelete?.errors);
              if (err) s.toast(err, 'error');
              else {
                s.toast(t('Post deleted.'));
                s.refreshPosts();
              }
            },
            onError: (e) => s.toast(errorText(e, t('Something went wrong.')), 'error'),
          },
        ),
    });
  };
  const rowDup = (p: Post) =>
    dup.mutate(
      { input: { id: p.id } },
      {
        onSuccess: (r) => {
          const np = r.flxSocialPostDuplicate?.post;
          const err = payloadError(r.flxSocialPostDuplicate?.errors);
          if (err || !np) s.toast(err ?? t('Something went wrong.'), 'error');
          else {
            s.toast(t('Copy created as a draft.'));
            s.refreshPosts();
            s.edit(np);
          }
        },
        onError: (e) => s.toast(errorText(e, t('Something went wrong.')), 'error'),
      },
    );

  const bulkActions: { action: FlxSocialBulkAction; label: string; show: boolean; danger?: boolean }[] = [
    { action: 'APPROVE', label: t('Approve'), show: cfg.canPublish && (approvals || tab === 'all') },
    { action: 'SUBMIT', label: t('Send for approval'), show: !cfg.canPublish },
    { action: 'SCHEDULE', label: t('Schedule'), show: cfg.canPublish && !approvals },
    { action: 'NOW', label: t('Share now'), show: cfg.canPublish && !approvals },
    { action: 'DRAFT', label: t('Back to draft'), show: true },
    { action: 'CANCEL', label: t('Cancel'), show: true },
    { action: 'DELETE', label: t('Delete'), show: true, danger: true },
  ];

  const head = s.topSlot
    ? createPortal(
        <div className="flxsm-searchbox">
          <Search size={16} aria-hidden="true" />
          <Input type="search" value={search} placeholder={t('Search text, title or tag')} aria-label={t('Search posts')} onChange={(e) => setSearch(e.target.value)} />
        </div>,
        s.topSlot,
      )
    : null;

  const body = (
    <>
      {sel.length > 0 && (
        <div className="flxsm-bulk" role="toolbar" aria-label={t('Actions')}>
          <span>{t('{n} selected', { n: sel.length })}</span>
          {bulkActions
            .filter((b) => b.show)
            .map((b) => (
              <Button key={b.action} type="button" size="sm" variant={b.danger ? 'destructive' : 'outline'} disabled={bulk.isPending} onClick={() => runBulk(b.action)}>
                {b.label}
              </Button>
            ))}
          <Button type="button" variant="link" size="sm" onClick={() => setSel([])}>
            {t('Clear')}
          </Button>
        </div>
      )}

      {list.isLoading ? (
        <Loading />
      ) : list.isError ? (
        <Note kind="error">{errorText(list.error, t('Something went wrong.'))}</Note>
      ) : !rows.length ? (
        <Blank
          icon={approvals ? <CheckCheck size={28} aria-hidden="true" /> : <Inbox size={28} aria-hidden="true" />}
          title={approvals ? t('Nothing waiting for approval') : t('No posts')}
          text={approvals ? undefined : t('Create your first post; you can share to several accounts at once, with a separate text for each.')}
        >
          {!approvals && (
            <Button type="button" onClick={() => s.edit(null)}>
              <Plus /> {t('New post')}
            </Button>
          )}
        </Blank>
      ) : (
        <ul className="flxsm-plist">
          {rows.map((p) => {
            const m = p.media[0];
            const thumb = m ? m.thumb || (m.kind === 'image' ? m.url : '') : '';
            const ts = postTime(p);
            return (
              <li key={p.id} className={'flxsm-prow' + (sel.includes(p.id) ? ' is-sel' : '')}>
                <Check
                  className="flxsm-pck"
                  aria-label={t('Select') + ': ' + excerpt(p, t)}
                  checked={sel.includes(p.id)}
                  onChange={(on) => setSel(on ? [...sel, p.id] : sel.filter((x) => x !== p.id))}
                />
                <div className="flxsm-pthumb">
                  {thumb ? <img src={thumb} alt="" loading="lazy" /> : <MessageSquare size={18} aria-hidden="true" />}
                  {m?.kind === 'video' && (
                    <span className="flxsm-pplay">
                      <Play size={12} aria-hidden="true" />
                    </span>
                  )}
                </div>
                <div className="flxsm-pbody">
                  {/* The button of the row: its click area is the whole row. */}
                  <Button type="button" variant="ghost" size={null} className="flxsm-popen" onClick={() => s.detail(p)}>
                    <span className="flxsm-ptext">{excerpt(p, t)}</span>
                  </Button>
                  <div className="flxsm-pmeta">
                    <StatusBadge status={p.status} label={t(STATUS_KEYS[p.status])} />
                    {ts > 0 && (
                      <span>
                        <Clock size={13} aria-hidden="true" />
                        {s.fmt(ts)}
                      </span>
                    )}
                    {p.author && <span>{p.author}</span>}
                    {p.repeatDays > 0 && (
                      <span>
                        <Repeat size={13} aria-hidden="true" />
                        {t('Every {n} days', { n: p.repeatDays })}
                      </span>
                    )}
                    {p.note && p.status === 'DRAFT' && (
                      <span className="flxsm-pnote">
                        <MessageSquare size={13} aria-hidden="true" />
                        {p.note}
                      </span>
                    )}
                  </div>
                </div>
                <span className="flxsm-nets">
                  {p.targets.map((x) => (
                    <span key={x.id} className={'flxsm-tg is-' + x.status.toLowerCase()} title={x.account + ' · ' + t(TARGET_KEYS[x.status])}>
                      <NetDot provider={x.provider} size={20} />
                    </span>
                  ))}
                </span>
                <DropdownMenu modal={false}>
                  <DropdownMenuTrigger asChild>
                    <Button type="button" variant="ghost" size="icon-sm" className="flxsm-pmore" aria-label={t('Actions')} title={t('Actions')}>
                      <Ellipsis />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" data-flxa-modal="" data-flxa-nodim="">
                    <DropdownMenuItem onSelect={() => s.edit(p)}>
                      <Pencil /> {t('Edit')}
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => rowDup(p)}>
                      <Copy /> {t('Duplicate')}
                    </DropdownMenuItem>
                    <DropdownMenuItem variant="destructive" onSelect={() => rowDelete(p)}>
                      <Trash2 /> {t('Delete')}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            );
          })}
        </ul>
      )}
      {list.data?.flxSocialPosts.pageInfo.hasNextPage && (
        <Button type="button" variant="outline" className="flxsm-more" disabled={list.isFetching} onClick={() => setLimit((n) => n + PAGE)}>
          {list.isFetching ? t('Loading…') : t('Load more')}
        </Button>
      )}
    </>
  );

  if (approvals)
    return (
      <div className="flxsm-posts">
        {head}
        <p className="flxsm-lead">{t('Posts waiting for someone who can publish to approve them.')}</p>
        {body}
      </div>
    );
  return (
    <Tabs value={tab} onValueChange={setTab} className="flxsm-posts">
      {head}
      <div className="flxsm-toolbar">
        <TabsList variant="line" className="flxsm-tabs" aria-label={t('Posts')}>
          {TABS.map((x) => (
            <TabsTrigger key={x.id} value={x.id}>
              {t(x.label)}
            </TabsTrigger>
          ))}
        </TabsList>
        <div className="flxsm-row">
          <AccountFilter value={account} onChange={setAccount} />
          <Check checked={mine} onChange={setMine}>
            {t('Only mine')}
          </Check>
        </div>
      </div>
      <TabsContent value={tab}>{body}</TabsContent>
    </Tabs>
  );
}

/** Account filter of the list and the calendar. */
export function AccountFilter({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const s = useSocial();
  return (
    <SelectField value={value} aria-label={s.t('Account')} className="flxsm-accsel" onValueChange={onChange}>
      <SelectOption value="">{s.t('All accounts')}</SelectOption>
      {s.accounts.map((a) => (
        <SelectOption key={a.id} value={a.databaseId}>
          {(s.net(a.provider)?.label ?? a.provider) + ' › ' + a.name}
        </SelectOption>
      ))}
    </SelectField>
  );
}
