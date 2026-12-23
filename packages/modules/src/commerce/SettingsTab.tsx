import { useState, type FormEvent, type ReactNode } from 'react';
import { Bell, Check, ChartColumn, Copy, Landmark, RefreshCw, Rss, ShoppingCart } from 'lucide-react';
import { useFlxMutation, useFlxQuery } from '@fluxwp/graphql/react';
import { FlxCommerceBankSettingsSave, FlxCommerceRenewalsRun, FlxCommerceSettings, FlxCommerceSettingsSave } from '@fluxwp/graphql/operations';
import type { FlxCommerceSettingsQuery } from '@fluxwp/graphql/types';
import { Check as Checkbox, Loading } from '@fluxwp/ui';
import { Button, Field, Input, SaveBar, Textarea } from '@fluxwp/ui/reui';
import { Section, useLeaveGuard } from '../parts';
import { adminLink, errText, Failed, money, payloadErr, when, type TabProps } from './common';

type Shop = NonNullable<FlxCommerceSettingsQuery['flxCommerceSettings']>;
type Bank = NonNullable<FlxCommerceSettingsQuery['flxCommerceBankSettings']>;
type FormProps<T> = Pick<TabProps, 't' | 'adminUrl' | 'tell'> & { saved: T; onSaved: () => void };
type KeysOf<T, V> = { [K in keyof T]: T[K] extends V ? K : never }[keyof T];

/** Store › Settings: the shop settings, the bank transfer method and the renewal pass. */
export function SettingsTab({ t, adminUrl, tell }: TabProps) {
  const q = useFlxQuery(FlxCommerceSettings, {});
  const onSaved = () => void q.refetch();
  const run = useFlxMutation(FlxCommerceRenewalsRun, {
    onSuccess: (res) => {
      const msg = payloadErr(res.flxCommerceRenewalsRun?.errors);
      if (msg) return tell('bad', msg);
      tell('ok', t('Done'));
      onSaved();
    },
    onError: (e) => tell('bad', errText(e, t)),
  });
  const shop = q.data?.flxCommerceSettings;
  const bank = q.data?.flxCommerceBankSettings;
  const status = q.data?.flxCommerceRenewalStatus;
  if (q.isLoading) return <Loading />;
  if (q.error || !shop || !bank) return <Failed t={t} error={q.error} />;
  return (
    <>
      <ShopForm t={t} adminUrl={adminUrl} tell={tell} saved={shop} onSaved={onSaved} />
      <BankForm t={t} adminUrl={adminUrl} tell={tell} saved={bank} onSaved={onSaved} />
      <Section icon={RefreshCw} title={t('Last renewal pass')}>
        <p>{status?.ran ? when(status.at) : t('Not run yet.')}</p>
        <div>
          <Button type="button" variant="outline" disabled={run.isPending} onClick={() => run.mutate({ input: {} })}>
            {t('Run renewals now')}
          </Button>
        </div>
      </Section>
    </>
  );
}

function ShopForm({ t, adminUrl, tell, saved, onSaved }: FormProps<Shop>) {
  const [edit, setEdit] = useState<Partial<Shop>>({});
  // A number stays as typed until it is saved: "12." and an empty field are allowed on the way.
  const [typed, setTyped] = useState<Partial<Record<KeysOf<Shop, number>, string>>>({});
  const [copied, setCopied] = useState(false);
  const s = { ...saved, ...edit };
  const dirty = Object.keys(edit).length + Object.keys(typed).length > 0;
  useLeaveGuard(dirty);
  const reset = () => {
    setEdit({});
    setTyped({});
  };
  const save = useFlxMutation(FlxCommerceSettingsSave, {
    onSuccess: (res) => {
      const msg = payloadErr(res.flxCommerceSettingsSave?.errors);
      if (msg) return tell('bad', msg);
      tell('ok', t('Saved'));
      reset();
      onSaved();
    },
    onError: (e) => tell('bad', errText(e, t)),
  });
  const n = (key: KeysOf<Shop, number>) => Number(typed[key] ?? s[key]);
  const toggle = (key: KeysOf<Shop, boolean>, label: string, note?: string) => (
    <Checkbox switch checked={s[key]} onChange={(on) => setEdit((e) => ({ ...e, [key]: on }))} note={note}>
      {label}
    </Checkbox>
  );
  const number = (key: KeysOf<Shop, number>, label: string, min: number, max?: number, help?: ReactNode, step?: string) => (
    <Field layout="row" label={label} help={help}>
      <Input type="number" className="flxcm-number" min={min} max={max} step={step} value={typed[key] ?? s[key]} onChange={(e) => {
        const value = e.currentTarget.value;
        setTyped((x) => ({ ...x, [key]: value }));
      }} />
    </Field>
  );
  const text = (key: KeysOf<Shop, string>, label: string, help?: string, type = 'text', placeholder?: string) => (
    <Field layout="row" label={label} help={help}>
      <Input type={type} placeholder={placeholder} value={s[key]} onChange={(e) => {
        const value = e.currentTarget.value;
        setEdit((x) => ({ ...x, [key]: value }));
      }} />
    </Field>
  );
  const copyFeedUrl = () => {
    if (!s.feedUrl || !navigator.clipboard) return;
    void navigator.clipboard.writeText(s.feedUrl).then(() => {
      setCopied(true);
      tell('ok', t('Copied'));
      setTimeout(() => setCopied(false), 1500);
    });
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate({
      input: {
        paidStatuses: s.paidStatuses,
        // Without the Flux Donate cart the switch is not shown and counts as off, as before.
        excludeDonations: s.donateCart && s.excludeDonations,
        lowStock: n('lowStock'),
        hideCompany: s.hideCompany,
        hideAddress2: s.hideAddress2,
        virtualNoAddress: s.virtualNoAddress,
        orderNotes: s.orderNotes,
        stickyPay: s.stickyPay,
        freeShipBar: s.freeShipBar,
        freeShipAmount: n('freeShipAmount'),
        receiptMaxMb: n('receiptMaxMb'),
        receiptNotify: s.receiptNotify,
        deferToDonate: s.donateHavale && s.deferToDonate,
        cancelAfterDays: n('cancelAfterDays'),
        feed: s.feed,
        feedBrand: s.feedBrand,
        notifyCustomerWa: s.notifyCustomerWa,
        notifyAdminPhone: s.notifyAdminPhone,
        notifyAdminOrder: s.notifyAdminOrder,
        subRenewDays: n('subRenewDays'),
        subGraceDays: n('subGraceDays'),
        hiddenRedirect: s.hiddenRedirect,
      },
    });
  };

  return (
    <form className="flxpt-stack" onSubmit={submit}>
      <Section icon={ChartColumn} title={t('Dashboard and reports')}>
        <Field layout="row" group label={t('Order statuses counted as revenue')} help={t('On-hold (bank transfer) orders count once the payment is confirmed.')}>
          <div className="flxcm-checks">
            {(s.orderStatuses ?? []).map((st) => (
              <Checkbox
                key={st.slug}
                checked={s.paidStatuses.includes(st.slug)}
                onChange={(on) => setEdit((e) => ({ ...e, paidStatuses: (s.orderStatuses ?? []).map((x) => x.slug).filter((slug) => (slug === st.slug ? on : s.paidStatuses.includes(slug))) }))}
              >
                {st.label}
              </Checkbox>
            ))}
          </div>
        </Field>
        {s.donateCart && toggle('excludeDonations', t('Leave donation orders out of the store statistics'), t('Flux Donate is installed: orders with only donations stay in the Donations dashboard.'))}
        {number('lowStock', t('Low stock threshold'), 0, 9999, t('Products whose stock falls to this number or below are listed on the Overview.'))}
      </Section>
      <Section icon={ShoppingCart} title={t('Cart and checkout')}>
        {toggle('hideCompany', t('Hide the company name field'))}
        {toggle('hideAddress2', t('Hide the second address line'))}
        {toggle('virtualNoAddress', t('Do not ask for an address when the cart only has virtual/downloadable products'), t('On the classic checkout. Country, name, e-mail and phone stay.'))}
        {toggle('orderNotes', t('Order notes field'))}
        {toggle('stickyPay', t('On mobile, keep the "Place order" button fixed at the bottom'))}
        {toggle('freeShipBar', t('Free shipping bar'), t('"Add X more for free shipping" in the cart and at checkout.'))}
        {number(
          'freeShipAmount',
          t('Free shipping amount'),
          0,
          undefined,
          saved.freeShipAmount > 0 || !saved.freeShipThreshold?.amount
            ? t('Empty or 0 = the minimum amount of WooCommerce\'s "Free shipping" method.')
            : t('Empty = from WooCommerce\'s "Free shipping" method: %s', money(saved.freeShipThreshold)),
          '0.01',
        )}
      </Section>
      <Section
        icon={Landmark}
        title={t('Bank transfer')}
        description={
          <>
            {t('Turning the method on, the IBAN and the reference format are in WooCommerce › Settings › Payments › Bank transfer.')} {adminUrl && <a href={bankUrl(adminUrl)}>{t('Open the payment method')}</a>}
          </>
        }
      >
        {s.donateHavale && toggle('deferToDonate', t("Hide this method when Flux Donate's bank transfer is on"), t('So the checkout does not show two separate "Bank transfer" options.'))}
        {number('receiptMaxMb', t('Largest receipt (MB)'), 1, 20)}
        {text('receiptNotify', t('Receipt notification e-mail'), t('Empty = the site admin e-mail.'), 'email')}
        {number('cancelAfterDays', t('Cancel unpaid bank transfers after (days)'), 0, 60, t('0 = never cancel. Orders with a receipt are not cancelled; stock is restored.'))}
      </Section>
      <Section
        icon={RefreshCw}
        title={t('Subscriptions')}
        description={t(
          'Tick "Subscription" on a simple product and enter a monthly and/or yearly price. If the first payment is made with a card provider that can store cards, renewals are charged to that card automatically; otherwise they are paid by bank transfer or through the payment link.',
        )}
      >
        <p className="flxpt-muted">
          <strong>{t('Automatic card renewal:')}</strong> {(s.cardProviders ?? []).join(', ') || t('no card provider yet (Flux Donate iyzico adds one).')}
        </p>
        {number(
          'subRenewDays',
          t('Create the renewal order (days before the period ends)'),
          0,
          60,
          t('The customer gets the reminder e-mail with the bank details or payment link at the same time, and once more on the last day if unpaid.'),
        )}
        {number('subGraceDays', t('Grace period after the period ends (days)'), 0, 60, t('Access stays on while the renewal is unpaid; after this the subscription ends. 0 = ends on the last day.'))}
        {text('hiddenRedirect', t('Hidden products: send visitors to'), t('Where a customer goes when opening a hidden product page (e.g. your pricing page). Empty = home page.'), 'url')}
      </Section>
      <Section icon={Rss} title={t('Product feed (Google Merchant)')}>
        {toggle('feed', t('Feed on'), t('Google Merchant Center, Meta catalog and similar services read this address.'))}
        {saved.feed && saved.feedUrl && (
          <Field layout="row" group label={t('Feed address')}>
            <div className="flxpt-row is-tight">
              <Input type="text" readOnly value={saved.feedUrl} aria-label={t('Feed address')} onFocus={(e) => e.currentTarget.select()} />
              <Button type="button" variant="outline" onClick={copyFeedUrl}>
                {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                {copied ? t('Copied') : t('Copy')}
              </Button>
            </div>
          </Field>
        )}
        {text('feedBrand', t('Brand'), t('Empty = site name.'))}
      </Section>
      <Section
        icon={Bell}
        title={t('Notifications')}
        description={s.whatsappReady ? t("WhatsApp messages go through Flux Mail's WhatsApp connection.") : t('WhatsApp needs Flux Mail and a WhatsApp connection; only e-mail is sent for now.')}
      >
        {toggle('notifyCustomerWa', t('Send the bank details and the payment confirmation to the customer by WhatsApp'))}
        {text('notifyAdminPhone', t('Admin WhatsApp number'), t('Gets a message when a receipt arrives (and, if on, for every new order).'), 'tel', '+90 5xx xxx xx xx')}
        {toggle('notifyAdminOrder', t('WhatsApp the admin for every new paid order'))}
      </Section>
      <SaveBar label={t('Save')} busyLabel={t('Saving…')} busy={save.isPending} dirty={dirty} dirtyLabel={t('Unsaved changes')} resetLabel={t('Undo')} onReset={reset} />
    </form>
  );
}

const bankUrl = (adminUrl: string) => adminLink(adminUrl, 'admin.php?page=wc-settings&tab=checkout&section=flxcm_bank');

function BankForm({ t, adminUrl, tell, saved, onSaved }: FormProps<Bank>) {
  const [edit, setEdit] = useState<Partial<Bank>>({});
  const b = { ...saved, ...edit };
  useLeaveGuard(Object.keys(edit).length > 0);
  const save = useFlxMutation(FlxCommerceBankSettingsSave, {
    onSuccess: (res) => {
      const msg = payloadErr(res.flxCommerceBankSettingsSave?.errors);
      if (msg) return tell('bad', msg);
      tell('ok', t('Saved'));
      setEdit({});
      onSaved();
    },
    onError: (e) => tell('bad', errText(e, t)),
  });
  const field = (key: KeysOf<Bank, string>, label: string) => (
    <Field layout="row" label={label}>
      <Input value={b[key]} onChange={(e) => {
        const value = e.currentTarget.value;
        setEdit((x) => ({ ...x, [key]: value }));
      }} />
    </Field>
  );
  return (
    <form
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        save.mutate({ input: { enabled: b.enabled, title: b.title, description: b.description, holder: b.holder, iban: b.iban, bank: b.bank, refFormat: b.refFormat, refPrefix: b.refPrefix } });
      }}
    >
      <Section
        icon={Landmark}
        title={t('Bank transfer')}
        description={t('The IBAN and the method switch are the same values WooCommerce Payments stores.')}
        actions={
          adminUrl && (
            <Button asChild variant="link" size={null}>
              <a href={bankUrl(adminUrl)}>WooCommerce →</a>
            </Button>
          )
        }
      >
        <Checkbox switch checked={b.enabled} onChange={(enabled) => setEdit((x) => ({ ...x, enabled }))}>
          {t('Enabled')}
        </Checkbox>
        {field('title', t('Title'))}
        <Field layout="row" label={t('Description')}>
          <Textarea rows={4} value={b.description} onChange={(e) => {
            const description = e.currentTarget.value;
            setEdit((x) => ({ ...x, description }));
          }} />
        </Field>
        {field('holder', t('Account holder'))}
        {field('iban', t('IBAN'))}
        {field('bank', t('Bank'))}
        {field('refFormat', t('Reference format'))}
        {field('refPrefix', t('Reference prefix'))}
        <div>
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? t('Saving…') : t('Save')}
          </Button>
        </div>
      </Section>
    </form>
  );
}
