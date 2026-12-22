import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Calendar, Check, Clock, Coins, Mail, MapPin, MessageCircle, Package, Phone, Receipt, RefreshCw, ShoppingBag, StickyNote, User } from 'lucide-react';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxCommerceCustomer, FlxCommerceCustomerNote, FlxCommerceCustomers } from '@fluxwp/graphql/operations';
import { Avatar, Loading } from '@fluxwp/ui';
import { Button, Field, Segmented, StatGroup, Textarea } from '@fluxwp/ui/reui';
import { EmptyBox, Section, StatusBadge, useLeaveGuard } from '../parts';
import { digitsOnly, errText, Failed, ItemList, Kpi, money, moneyCalc, ordersOf, payloadErr, when, type TabProps } from './common';

type Filter = 'all' | 'orders' | 'paid' | 'notes';
const shown = (filter: Filter, e: { type: string; paid?: boolean | null }) => {
  if (filter === 'orders') return e.type === 'order';
  if (filter === 'paid') return e.type === 'paid' || e.type === 'refund' || e.type === 'order_paid' || (e.type === 'order' && !!e.paid);
  if (filter === 'notes') return e.type === 'note' || e.type === 'customer_note';
  return true;
};

/** Store › Customers › one customer: totals, timeline, contact details, note, addresses and products. */
export function CustomerPage({ t, lang, num, manage, adminUrl, id, tell, go }: TabProps & { id: string }) {
  const q = useFlxQuery(FlxCommerceCustomer, { id });
  const [filter, setFilter] = useState<Filter>('all');
  const row = q.data?.flxCommerceCustomer;
  if (q.isLoading) return <Loading />;
  if (q.error) return <Failed t={t} error={q.error} />;
  const back = (
    <div>
      <Button type="button" variant="outline" onClick={() => go('customers')}>
        <ArrowLeft aria-hidden="true" className="flxpt-flip" />
        {row ? t('Customers') : t('Back')}
      </Button>
    </div>
  );
  if (!row)
    return (
      <>
        {back}
        <EmptyBox icon={User} title={t('No customers.')} />
      </>
    );

  const name = row.name.trim() || row.email;
  const firstTs = row.firstAt?.timestamp ?? 0;
  const lastTs = row.lastAt?.timestamp ?? 0;
  const gapDays = row.orders >= 2 && firstTs && lastTs && lastTs > firstTs ? Math.max(1, Math.round((lastTs - firstTs) / 86400 / (row.orders - 1))) : 0;
  const lapsed = lastTs > 0 && lastTs < Math.floor(Date.now() / 1000) - 90 * 86400;
  const ordersUrl = ordersOf(adminUrl, row.email);
  const events = (row.timeline ?? []).filter((e) => shown(filter, e));

  return (
    <>
      {back}
      <Section>
        <div className="flxcm-hero">
          <Avatar name={name} size={56} />
          <div className="flxpt-cell">
            <h2>{name}</h2>
            <span className="flxpt-row">
              <StatusBadge>{row.guest ? t('Guest') : t('Member')}</StatusBadge>
              {row.orders >= 2 && <StatusBadge tone="ok">{t('Repeat buyers')}</StatusBadge>}
              {lapsed && <StatusBadge tone="warn">{t('Lapsed')}</StatusBadge>}
            </span>
            <span className="flxcm-contact">
              {row.email && (
                <a href={`mailto:${row.email}`}>
                  <Mail size={14} aria-hidden="true" />
                  {row.email}
                </a>
              )}
              {row.phone && (
                <a href={`tel:+${digitsOnly(row.phone)}`}>
                  <Phone size={14} aria-hidden="true" />
                  {row.phone}
                </a>
              )}
              {row.city && (
                <span>
                  <MapPin size={14} aria-hidden="true" />
                  {row.city}
                </span>
              )}
              {row.firstAt && <span className="flxpt-muted">{t('Customer since %s', when(row.firstAt))}</span>}
            </span>
          </div>
          <div className="flxpt-row">
            {row.phone && (
              <Button asChild variant="outline">
                <a href={`https://wa.me/${digitsOnly(row.phone)}`} target="_blank" rel="noopener noreferrer">
                  <MessageCircle aria-hidden="true" />
                  {t('WhatsApp')}
                </a>
              </Button>
            )}
            {row.email && (
              <Button asChild variant="outline">
                <a href={`mailto:${row.email}`}>
                  <Mail aria-hidden="true" />
                  {t('E-mail')}
                </a>
              </Button>
            )}
            {ordersUrl && (
              <Button asChild variant="outline">
                <a href={ordersUrl}>
                  <ShoppingBag aria-hidden="true" />
                  {t('Orders')}
                </a>
              </Button>
            )}
          </div>
        </div>
      </Section>
      <StatGroup className="flxcm-six">
        <Kpi lang={lang} icon={<Coins aria-hidden="true" />} label={t('Total spent')} value={row.orders ? money(row.total) : '—'} />
        <Kpi lang={lang} icon={<ShoppingBag aria-hidden="true" />} label={t('Orders')} value={num(row.orders)} hint={row.openOrders ? t('%s open orders', num(row.openOrders)) : undefined} />
        <Kpi lang={lang} icon={<Receipt aria-hidden="true" />} label={t('Average order')} value={row.orders > 0 ? moneyCalc(row.total.amount / row.orders, row.total.currency) : '—'} />
        <Kpi lang={lang} icon={<Calendar aria-hidden="true" />} label={t('First order')} value={row.firstAt ? when(row.firstAt) : '—'} />
        <Kpi lang={lang} icon={<Clock aria-hidden="true" />} label={t('Last order')} value={row.lastAt ? row.lastAt.relative || when(row.lastAt) : '—'} />
        <Kpi lang={lang} icon={<RefreshCw aria-hidden="true" />} label={t('Order frequency')} value={gapDays ? t('Every %s days', num(gapDays)) : '—'} />
      </StatGroup>
      <div className="flxcm-grid">
        <div className="flxpt-stack is-wide">
          <Section
            icon={Clock}
            title={t('Timeline')}
            actions={
              <Segmented
                size="sm"
                aria-label={t('Timeline')}
                value={filter}
                onValueChange={setFilter}
                options={[
                  { value: 'all', label: t('All') },
                  { value: 'orders', label: t('Orders') },
                  { value: 'paid', label: t('Payments') },
                  { value: 'notes', label: t('Notes') },
                ]}
              />
            }
          >
            {events.length === 0 ? (
              <EmptyBox title={t('Nothing in this filter.')} />
            ) : (
              <ol className="flxcm-timeline">
                {events.map((e, i) => {
                  const Icon = e.type === 'paid' ? Check : e.type === 'order' ? ShoppingBag : StickyNote;
                  return (
                    <li key={`${e.type}-${i}`} className={e.type === 'paid' ? 'is-paid' : undefined}>
                      <Icon size={14} aria-hidden="true" />
                      <div className="flxpt-cell">
                        <span className="flxpt-row">
                          <small>{e.label}</small>
                          {e.paid && <StatusBadge tone="ok">{t('Payments')}</StatusBadge>}
                          {e.at && (
                            <small>
                              <time dateTime={e.at.iso}>{e.at.label}</time>
                            </small>
                          )}
                        </span>
                        {e.title && <strong>{e.url ? <a href={e.url}>{e.title}</a> : e.title}</strong>}
                        {e.text && <p>{e.text}</p>}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </Section>
          <Section icon={ShoppingBag} title={t('Recent orders')}>
            {(row.recentOrders ?? []).length === 0 ? (
              <EmptyBox title={t('No orders.')} />
            ) : (
              <ItemList
                items={row.recentOrders.map((o) => ({
                  key: o.id,
                  href: o.url,
                  title: t('Order #%s', o.number),
                  sub: when(o.createdAt),
                  side: (
                    <>
                      <strong className="flxpt-amount">{money(o.total)}</strong>
                      <StatusBadge tone={o.paid ? 'ok' : o.status === 'cancelled' || o.status === 'failed' ? 'bad' : 'warn'}>{o.statusLabel}</StatusBadge>
                    </>
                  ),
                }))}
              />
            )}
          </Section>
        </div>
        <aside className="flxpt-stack">
          <Section icon={User} title={t('Details')}>
            <dl className="flxcm-details">
              <dt>{t('E-mail')}</dt>
              <dd>{row.email || '—'}</dd>
              <dt>{t('Phone')}</dt>
              <dd>{row.phone || '—'}</dd>
              <dt>{t('City')}</dt>
              <dd>{row.city || '—'}</dd>
              <dt>{t('Account')}</dt>
              <dd>{row.userId > 0 ? t('Registered member') : t('Guest')}</dd>
            </dl>
            {manage ? (
              <NoteForm key={row.note} t={t} id={id} note={row.note} tell={tell} />
            ) : (
              row.note && (
                <Field group label={t('Store note')}>
                  <p>{row.note}</p>
                </Field>
              )
            )}
          </Section>
          {(row.addresses ?? []).length > 0 && (
            <Section icon={MapPin} title={t('Addresses')}>
              {row.addresses.map((a) => (
                <div key={a.kind}>
                  <h3>{a.kind === 'shipping' ? t('Shipping') : t('Billing')}</h3>
                  <address>{a.text.split(/<br\s*\/?>|\n/i).filter(Boolean).join('\n')}</address>
                </div>
              ))}
              <p className="flxpt-muted">{t('From the latest order')}</p>
            </Section>
          )}
          {(row.products ?? []).length > 0 && (
            <Section icon={Package} title={t('Frequently bought')}>
              <ItemList items={row.products.map((p) => ({ key: p.productId || p.name, title: p.name, sub: `${num(p.quantity)} ${t('pcs')}`, side: <span className="flxpt-tabular">{money(p.total)}</span> }))} />
            </Section>
          )}
        </aside>
      </div>
    </>
  );
}

function NoteForm({ t, id, note, tell }: { t: TabProps['t']; id: string; note: string; tell: TabProps['tell'] }) {
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const [text, setText] = useState(note);
  useLeaveGuard(text !== note);
  const save = useFlxMutation(FlxCommerceCustomerNote, {
    onSuccess: (res) => {
      const msg = payloadErr(res.flxCommerceCustomerNote?.errors);
      if (msg) return tell('bad', msg);
      tell('ok', t('Saved'));
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxCommerceCustomer, { id }) });
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxCommerceCustomers) });
    },
    onError: (e) => tell('bad', errText(e, t)),
  });
  return (
    <form
      className="flxpt-stack"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        save.mutate({ input: { id, note: text } });
      }}
    >
      <Field label={t('Store note')}>
        <Textarea value={text} maxLength={2000} onChange={(e) => setText(e.currentTarget.value)} />
      </Field>
      <div>
        <Button type="submit" disabled={save.isPending}>
          {t('Save note')}
        </Button>
      </div>
    </form>
  );
}
