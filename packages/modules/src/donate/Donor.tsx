// Donor card: person, KPIs, latest gifts, recurring donations, certificates, consent and notes. With Flux
// CRM the donor page is the CRM person card instead (PHP keeps this screen off there). Staff who see only
// their own donors get the card with only the gifts they referred.
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxDonateDonor, FlxDonateDonors, FlxDonorSave } from '@fluxwp/graphql/operations';
import type { FlxDonateDonorQuery } from '@fluxwp/graphql/types';
import { Avatar, Check, Loading, Screen } from '@fluxwp/ui';
import { Button, Field, SaveBar, Stat, StatGroup, Textarea } from '@fluxwp/ui/reui';
import { useHost } from '../host';
import { Section, useLeaveGuard } from '../parts';
import { GiftTable } from './Donations';
import { Failed, Go, Ico, useBackButton, useDonate } from './shared';
import { SubsTable } from './Subscriptions';

type D = NonNullable<FlxDonateDonorQuery['flxDonor']>;

export function Donor({ id, notice }: { id: number; notice: ReactNode }) {
  const host = useHost();
  const { t } = useDonate();
  const q = useFlxQuery(FlxDonateDonor, { id });
  const d = q.data?.flxDonor;
  const back = useBackButton(d?.listUrl ?? 'admin.php?page=flxb-donors', d?.ownOnly ? t('My donors') : t('Donors'));
  if (!q.data) {
    return (
      <Screen className="flxdn" width="wide" icon={host.appIcon} backButton={back} title={t('Donor card')} notice={notice}>
        {q.isError ? <Failed retry={() => void q.refetch()} /> : <Loading />}
      </Screen>
    );
  }
  if (!d) {
    return (
      <Screen className="flxdn" width="wide" icon={host.appIcon} backButton={back} title={t('Donor not found')} notice={notice}>
        {null}
      </Screen>
    );
  }
  const actions = d.canAdd ? (
    <Button asChild>
      <Go href={d.addUrl}>
        <Ico name="plus" />
        {t('Add donation')}
      </Go>
    </Button>
  ) : null;
  return (
    <Screen className="flxdn" width="wide" icon={host.appIcon} backButton={back} title={t('Donor card')} actions={actions} notice={notice}>
      <Section>
        <div className="flxdn-person">
          <Avatar name={d.name} size={56} />
          <div className="flxpt-cell">
            <h2>{d.name}</h2>
            <div className="flxpt-row flxpt-muted">
              {d.email ? <a href={'mailto:' + d.email}>{d.email}</a> : null}
              {d.phone ? <a href={'tel:' + d.phone}>{d.phoneLabel}</a> : null}
              {d.sinceLabel ? <span>{t('Donor since %s', d.sinceLabel)}</span> : null}
            </div>
          </div>
        </div>
      </Section>
      <StatGroup>
        <Stat label={t('Total given')} value={d.totalLabel} />
        <Stat label={t('Gifts')} value={d.giftCount.toLocaleString()} />
        <Stat label={t('Average gift')} value={d.averageLabel} />
        <Stat label={t('Latest gift')} value={d.lastGiftLabel || '—'} />
      </StatGroup>
      <div className={d.ownOnly ? 'flxpt-stack' : 'flxdn-grid is-wide'}>
        <div className="flxpt-stack">
          {d.gifts.length ? (
            <GiftTable
              compact
              id="flxb-donor-gifts"
              rows={d.gifts}
              header={
                <>
                  <h2 className="flxpt-head">{t('All gifts')}</h2>
                  {d.giftsTotal > d.gifts.length ? <Go href={d.giftsUrl}>{t('See all %s gifts', d.giftsTotal.toLocaleString())}</Go> : null}
                </>
              }
            />
          ) : (
            <Section title={t('All gifts')}>
              <p className="flxpt-muted">{t('No gifts yet.')}</p>
            </Section>
          )}
          {d.ownOnly ? null : d.subscriptions.length ? (
            <SubsTable rows={d.subscriptions} showDonor={false} header={<h2 className="flxpt-head">{t('Recurring donations')}</h2>} />
          ) : (
            <Section title={t('Recurring donations')}>
              <p className="flxpt-muted">{t('No recurring donation.')}</p>
            </Section>
          )}
        </div>
        {!d.ownOnly ? (
          <div className="flxpt-stack">
            {d.certificatesOn ? <Certs d={d} /> : null}
            <Consent d={d} />
          </div>
        ) : null}
      </div>
    </Screen>
  );
}

function Certs({ d }: { d: D }) {
  const { t, tn } = useDonate();
  return (
    <Section title={t('Certificates')}>
      {d.certificates.length ? (
        <>
          <ul className="flxdn-lines">
            {d.certificates.map((c, i) => (
              <li key={c.number + i}>
                <span>
                  <strong>{c.number}</strong> <small>{c.dateLabel}</small>
                </span>
                {c.url ? (
                  <a href={c.url} target="_blank" rel="noopener noreferrer">
                    {t('View')}
                  </a>
                ) : null}
              </li>
            ))}
          </ul>
          {d.moreCertificates > 0 ? <p className="flxpt-muted">{tn('and %s more', 'and %s more', d.moreCertificates, d.moreCertificates.toLocaleString())}</p> : null}
        </>
      ) : (
        <p className="flxpt-muted">{t('No certificate yet.')}</p>
      )}
    </Section>
  );
}

function Consent({ d }: { d: D }) {
  const { t, told } = useDonate();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const from = () => ({ consentKvkk: d.consentKvkk, consentEmail: d.consentEmail, consentSms: d.consentSms, note: d.note });
  const [v, setV] = useState(from);
  useEffect(() => setV(from()), [d.consentKvkk, d.consentEmail, d.consentSms, d.note]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = useFlxMutation(FlxDonorSave, {
    onSuccess: (r) => {
      const res = r.flxDonorSave;
      const err = res?.errors?.[0]?.message;
      if (err) {
        told({ kind: 'error', text: err });
        return;
      }
      if (res?.message) told({ kind: 'ok', text: res.message });
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxDonateDonor) });
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxDonateDonors) });
    },
    onError: (e) => told({ kind: 'error', text: e.message || t('The action could not be completed.') }),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate({ id: d.databaseId, ...v });
  };
  const sw = (k: 'consentKvkk' | 'consentEmail' | 'consentSms', label: string) => (
    <Check switch checked={v[k]} disabled={!d.canEdit} onChange={(on: boolean) => setV({ ...v, [k]: on })}>
      {label}
    </Check>
  );
  const was = from();
  const dirty = d.canEdit && (Object.keys(was) as (keyof typeof was)[]).some((k) => v[k] !== was[k]);
  useLeaveGuard(dirty);
  return (
    <Section title={t('Consent and notes')}>
      <form className="flxpt-stack" onSubmit={submit}>
        {sw('consentKvkk', t('Privacy notice (KVKK) accepted'))}
        {sw('consentEmail', t('May be contacted by e-mail'))}
        {sw('consentSms', t('May be contacted by SMS'))}
        <Field label={t('Notes')}>
          <Textarea rows={4} value={v.note} disabled={!d.canEdit} onChange={(e) => setV({ ...v, note: e.target.value })} />
        </Field>
        {d.canEdit ? <SaveBar label={t('Save')} busy={save.isPending} dirty={dirty} /> : null}
      </form>
    </Section>
  );
}
