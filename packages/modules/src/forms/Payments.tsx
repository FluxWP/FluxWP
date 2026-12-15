// Forms › Payments: WooCommerce (payment forms are paid on its checkout, with any of its payment methods) and the
// latest payments, over flxFormsPayments. Flux Forms has no payment gateway of its own; other forms need nothing.
import { Badge, Button, Card, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import type { FlxFormsPaymentsAllFragment } from '@fluxwp/graphql/types';
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxFormsPayments } from '@fluxwp/graphql/operations';
import { Loading } from '@fluxwp/ui';
import { useHost } from '../host';
import { FormsError, toneVariant, errorText, useForms } from './common';

type Checkout = FlxFormsPaymentsAllFragment['checkout'];

export function PaymentsPage() {
  const { t } = useForms();
  const q = useFlxQuery(FlxFormsPayments, {});
  const d = q.data?.flxFormsPayments;
  if (q.isError) return <FormsError>{errorText(q.error, t('Something went wrong.'))}</FormsError>;
  if (!d) return <Loading />;
  return (
    <div>
      <p className="flxfrm-muted flxfrm-lead">{t('Payment forms are paid on the WooCommerce checkout. Forms that take no payment need nothing.')}</p>
      <CheckoutCard wc={d.checkout} />
      {!d.available ? <p className="flxfrm-muted">{t('Flux Donate keeps the payment records: see Donations › Payments.')}</p> : null}
      <h2>{t('Recent payments')}</h2>
      <Card size="sm" className="flxfrm-card is-flush">
        {d.payments.length ? (
          <Table className="flxfrm-table">
            <TableHeader>
              <TableRow>
                <TableHead>{t('Date')}</TableHead>
                <TableHead>{t('Form')}</TableHead>
                <TableHead>{t('Confirmation code')}</TableHead>
                <TableHead>{t('Provider')}</TableHead>
                <TableHead>{t('Type')}</TableHead>
                <TableHead className="is-num">{t('Amount')}</TableHead>
                <TableHead>{t('Status')}</TableHead>
                <TableHead>{t('Transaction ID')}</TableHead>
                <TableHead>{t('Email')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {d.payments.map((r) => (
                <TableRow key={r.id}>
                  <TableCell data-label={t('Date')}>{r.date ? <span title={r.date.label}>{r.date.label}</span> : '—'}</TableCell>
                  <TableCell data-label={t('Form')}>
                    <strong>{r.formName || '—'}</strong> <span className="flxfrm-muted">#{r.formId}</span>
                  </TableCell>
                  <TableCell data-label={t('Confirmation code')}>
                    <code>{r.track}</code>
                  </TableCell>
                  <TableCell data-label={t('Provider')}>{r.provider}</TableCell>
                  <TableCell data-label={t('Type')}>{(r.type === 'subscription' ? t('Subscription') : t('One-time')) + (r.interval ? ' / ' + r.interval : '')}</TableCell>
                  <TableCell data-label={t('Amount')} className="is-num">
                    {r.formatted}
                  </TableCell>
                  <TableCell data-label={t('Status')}>
                    <Badge radius="full" variant={toneVariant(r.tone)} className={'flxfrm-pill is-' + r.tone}>{r.statusLabel}</Badge>
                  </TableCell>
                  <TableCell data-label={t('Transaction ID')}>
                    <code className="flxfrm-clip">{r.reference}</code>
                  </TableCell>
                  <TableCell data-label={t('Email')}>{r.email}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <p className="flxfrm-empty">{t('No payments yet.')}</p>
        )}
      </Card>
      {d.payments.length ? <p className="flxfrm-muted">{t('The latest {n} payments are shown.', { n: d.limit })}</p> : null}
    </div>
  );
}

function CheckoutCard({ wc }: { wc: Checkout }) {
  const { t } = useForms();
  const host = useHost();
  const [tone, label, text] = !wc.active
    ? ([
        'is-pending',
        wc.installed ? t('Not active') : t('Not installed'),
        t('WooCommerce is needed to take payments. Until it is active, the payment box of payment forms says online payment is not available.'),
      ] as const)
    : !wc.configured
      ? (['is-pending', t('No payment method'), t('WooCommerce is active but has no enabled payment method. Enable one (for example Flux POS card or bank transfer).')] as const)
      : (['is-ok', t('Ready'), t('Payment methods: {list}. Payment forms must use the store currency ({currency}).', { list: wc.gateways.join(', '), currency: wc.currency })] as const);
  return (
    <Card size="sm" className={'flxfrm-card' + (wc.active && wc.configured ? ' is-active' : '')}>
      <div className="flxfrm-card__head">
        <h3>WooCommerce</h3>
        <Badge radius="full" variant={toneVariant(tone)} className={'flxfrm-pill ' + tone}>{label}</Badge>
      </div>
      <p className="flxfrm-muted">{text}</p>
      <p>
        <Button variant="outline" size="sm" type="button" onClick={() => host.openUrl(wc.url)}>
          {wc.active ? t('Payment methods') : t('Plugins')}
        </Button>
      </p>
    </Card>
  );
}
