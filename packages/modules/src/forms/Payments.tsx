// Forms › Payments: WooCommerce (payment forms are paid on its checkout, with any of its payment methods) and the
// latest payments, over flxFormsPayments. Flux Forms has no payment gateway of its own; other forms need nothing.
import { CreditCard } from 'lucide-react';
import type { FlxFormsPaymentsAllFragment } from '@fluxwp/graphql/types';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxFormsPayments } from '@fluxwp/graphql/operations';
import { DataTable, Loading, type DataTableColumn } from '@fluxwp/ui';
import { Button } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { EmptyBox, Section, StatusBadge } from '../parts';
import { FormsError, toneOf, useForms } from './common';

type Checkout = FlxFormsPaymentsAllFragment['checkout'];
type Payment = FlxFormsPaymentsAllFragment['payments'][number];

export function PaymentsPage() {
  const { t } = useForms();
  const q = useFlxQuery(FlxFormsPayments, {});
  const d = q.data?.flxFormsPayments;
  if (q.isError) return <FormsError error={q.error} retry={() => void q.refetch()} />;
  if (!d) return <Loading />;
  const columns: DataTableColumn<Payment>[] = [
    {
      id: 'form',
      label: t('Form'),
      className: 'flxpt-block',
      render: (r) => (
        <span className="flxpt-cell">
          <strong>{r.formName || '—'}</strong>
          <small>#{r.formId}</small>
        </span>
      ),
    },
    { id: 'date', label: t('Date'), minPreset: 'simple', className: 'flxpt-nowrap', render: (r) => r.date?.label ?? '—' },
    { id: 'track', label: t('Confirmation code'), render: (r) => <code>{r.track}</code> },
    { id: 'provider', label: t('Provider'), render: (r) => r.provider },
    { id: 'type', label: t('Type'), render: (r) => (r.type === 'subscription' ? t('Subscription') : t('One-time')) + (r.interval ? ' / ' + r.interval : '') },
    { id: 'amount', label: t('Amount'), minPreset: 'simple', className: 'flxpt-num', render: (r) => <span className="flxpt-amount">{r.formatted}</span> },
    { id: 'status', label: t('Status'), minPreset: 'simple', render: (r) => <StatusBadge tone={toneOf(r.tone)}>{r.statusLabel}</StatusBadge> },
    { id: 'reference', label: t('Transaction ID'), render: (r) => <code>{r.reference}</code> },
    { id: 'email', label: t('Email'), render: (r) => r.email },
  ];
  return (
    <>
      <p className="flxpt-muted">{t('Payment forms are paid on the WooCommerce checkout. Forms that take no payment need nothing.')}</p>
      <CheckoutCard wc={d.checkout} />
      {!d.available ? <p className="flxpt-muted">{t('Flux Donate keeps the payment records: see Donations › Payments.')}</p> : null}
      <DataTable<Payment>
        id="flxfrm-payments"
        label={t('Recent payments')}
        header={<h2 className="flxpt-head">{t('Recent payments')}</h2>}
        rows={d.payments}
        rowId={(r) => String(r.id)}
        columns={columns}
        features={['resizing', 'reordering']}
        busy={q.isFetching}
        status={d.payments.length ? undefined : <EmptyBox icon={CreditCard} title={t('No payments yet.')} />}
      />
      {d.payments.length ? <p className="flxpt-muted">{t('The latest {n} payments are shown.', { n: d.limit })}</p> : null}
    </>
  );
}

function CheckoutCard({ wc }: { wc: Checkout }) {
  const { t } = useForms();
  const host = useHost();
  const [tone, label, text] = !wc.active
    ? ([
        'warn',
        wc.installed ? t('Not active') : t('Not installed'),
        t('WooCommerce is needed to take payments. Until it is active, the payment box of payment forms says online payment is not available.'),
      ] as const)
    : !wc.configured
      ? (['warn', t('No payment method'), t('WooCommerce is active but has no enabled payment method. Enable one (for example Flux POS card or bank transfer).')] as const)
      : (['ok', t('Ready'), t('Payment methods: {list}. Payment forms must use the store currency ({currency}).', { list: wc.gateways.join(', '), currency: wc.currency })] as const);
  return (
    <Section title="WooCommerce" actions={<StatusBadge tone={tone}>{label}</StatusBadge>}>
      <p className="flxpt-muted">{text}</p>
      <div className="flxpt-row">
        <Button variant="outline" size="sm" type="button" onClick={() => host.openUrl(wc.url)}>
          {wc.active ? t('Payment methods') : t('Plugins')}
        </Button>
      </div>
    </Section>
  );
}
