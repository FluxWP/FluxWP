// Add donation (?page=flxb-add[&donor=N]). The manager records a gift paid or promised by bank transfer, in
// cash or another way (one "type · option" choice, live total, people on behalf of with one certificate each);
// staff with the request right open a donation request instead and get the payment link. PHP preloads the form
// (FLXB_Admin::preload_add()); the phone fields are the flx-brand phone widget (flx_phone_field markup).
import { useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useFlxMutation, useFlxQuery } from '@fluxwp/graphql/react';
import { FlxDonateAdd, FlxDonationAdd, FlxDonationRequest } from '@fluxwp/graphql/operations';
import type { FlxDonateAddQuery } from '@fluxwp/graphql/types';
import { Check, DatePicker, Loading, PhoneField, readPhone, Screen } from '@fluxwp/ui';
import { Badge, Button, Field, Input, Segmented, SelectField, SelectOption, Textarea } from '@fluxwp/ui/reui';
import { Minus, Plus, X } from 'lucide-react';
import { useHost } from '../host';
import { EmptyBox, Note, Section } from '../parts';
import { Failed, useBackButton, useDonate } from './shared';

type F = NonNullable<FlxDonateAddQuery['flxDonationAddForm']>;
type T = F['types'][number];
type O = T['options'][number];
type Person = { id: number; name: string; email: string; phone: string };

const NONE = '';
const numOf = (s: string) => Number(s.replace(',', '.')) || 0;

export function Add({ query, notice }: { query: string; notice: ReactNode }) {
  const host = useHost();
  const { t } = useDonate();
  const donorId = Number(new URLSearchParams(query).get('donor')) || 0;
  const q = useFlxQuery(FlxDonateAdd, { donorId });
  const f = q.data?.flxDonationAddForm;
  if (!f) {
    return (
      <Screen className="flxdn" width="wide" icon={host.appIcon} title={t('Add donation')} notice={notice}>
        {q.isError ? <Failed retry={() => void q.refetch()} /> : <Loading />}
      </Screen>
    );
  }
  return f.request ? <Request f={f} notice={notice} /> : <Record f={f} notice={notice} />;
}

/** Money as the classic form shows it: 1.234,50 ₺. */
function useMoney(lang: string) {
  return useMemo(() => {
    const loc = lang.replace('_', '-') || undefined;
    return (v: number, c: string) => {
      let sym = c;
      try {
        new Intl.NumberFormat(loc, { style: 'currency', currency: c || 'TRY', currencyDisplay: 'narrowSymbol' }).formatToParts(0).forEach((x) => {
          if (x.type === 'currency') sym = x.value;
        });
      } catch {
        /* unknown currency: the code */
      }
      try {
        return new Intl.NumberFormat(loc, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v) + ' ' + sym;
      } catch {
        return v.toFixed(2) + ' ' + sym;
      }
    };
  }, [lang]);
}

/** A phone field of a form with several: `k` finds its number again when the form is sent. */
export function Phone({ id, k, value, label, placeholder, onType }: { id?: string; k: string; value?: string; label: string; placeholder?: string; onType?: (v: string) => void }) {
  const { t } = useDonate();
  return (
    <div data-flxdn-phone={k} onInput={(e) => onType?.((e.target as HTMLInputElement).value)}>
      <PhoneField id={id} value={value} label={label} placeholder={placeholder} country={t('Country')} />
    </div>
  );
}

/** The number of a phone field: the widget's E.164 value, or what was typed without the widget. */
export const phoneOf = (root: HTMLElement | null, k: string): string => readPhone(root?.querySelector<HTMLElement>(`[data-flxdn-phone="${k}"] .flx-ph`) ?? null).value;

function Stepper({ id, value, onChange }: { id?: string; value: number; onChange: (n: number) => void }) {
  const { t } = useDonate();
  const set = (n: number) => onChange(Math.min(1000, Math.max(1, n || 1)));
  return (
    <div className="flxdn-stepper">
      <Button variant="outline" size="icon" type="button" aria-label={t('Decrease')} onClick={() => set(value - 1)}>
        <Minus aria-hidden="true" />
      </Button>
      <Input type="number" id={id} min={1} max={1000} step={1} value={value} inputMode="numeric" onChange={(e) => set(parseInt(e.target.value, 10))} />
      <Button variant="outline" size="icon" type="button" aria-label={t('Increase')} onClick={() => set(value + 1)}>
        <Plus aria-hidden="true" />
      </Button>
    </div>
  );
}

function Record({ f, notice }: { f: F; notice: ReactNode }) {
  const host = useHost();
  const { t, tn, lang, told } = useDonate();
  const back = useBackButton(f.listUrl, f.listLabel || t('Donations'));
  const money = useMoney(lang);
  const root = useRef<HTMLFormElement>(null);
  const picks = useMemo(() => {
    const out: { value: string; label: string }[] = [];
    f.types.forEach((ty) => {
      ty.options.forEach((o) => {
        const label = ty.options.length > 1 || ty.free ? ty.title + ' · ' + o.label : ty.title;
        out.push({ value: ty.databaseId + '|' + o.key, label: label + (o.price > 0 ? ' · ' + money(o.price, ty.currency) : '') });
      });
      if (ty.free || !ty.options.length) out.push({ value: ty.databaseId + '|', label: ty.title + ' · ' + t('Free amount') });
    });
    out.push({ value: '0|', label: t('No donation type (free amount)') });
    return out;
  }, [f.types, money, t]);
  const [pick, setPick] = useState(picks[0]?.value ?? '0|');
  const [qty, setQty] = useState(1);
  const [priceOpen, setPriceOpen] = useState(false);
  const [unitIn, setUnitIn] = useState(NONE);
  const [reason, setReason] = useState(NONE);
  const [amount, setAmount] = useState(NONE);
  const [currency, setCurrency] = useState(f.currency);
  const [ben, setBen] = useState(NONE);
  const [proxyOk, setProxyOk] = useState(false);
  const [name, setName] = useState(f.donor.name);
  const [email, setEmail] = useState(f.donor.email);
  const [consent, setConsent] = useState({ kvkk: f.donor.consentKvkk, email: f.donor.consentEmail, sms: f.donor.consentSms });
  const [forOther, setForOther] = useState(false);
  const [people, setPeople] = useState<Person[]>([{ id: 0, name: NONE, email: NONE, phone: NONE }]);
  const [nextId, setNextId] = useState(1);
  const [method, setMethod] = useState('bank_transfer');
  const [account, setAccount] = useState(NONE);
  const [paid, setPaid] = useState('completed');
  const [date, setDate] = useState(f.now);
  const [reference, setReference] = useState(NONE);
  const [ref, setRef] = useState('0');
  const [note, setNote] = useState(NONE);
  const [more, setMore] = useState(false);

  const [tid, okey] = pick.split('|');
  const d: T | null = f.types.find((x) => String(x.databaseId) === tid) ?? null;
  const o: O | null = (d && okey ? d.options.find((x) => x.key === okey) : null) ?? null;
  const free = !o;
  const n = free ? 1 : qty;
  const cur = d && o ? d.currency : currency;
  const unit = o ? (unitIn !== '' ? numOf(unitIn) : o.price) : 0;
  const total = free ? numOf(amount) : unit * n;
  const proxy = !!d?.proxy;
  const on = forOther && !proxy;
  const rows = people.slice(0, Math.max(1, n));
  const per = o ? o.per : 1;
  const unitWord = (k: number) => (o?.unitOne ? k + ' ' + (k === 1 ? o.unitOne : o.unitMany || o.unitOne) : tn('%s piece', '%s pieces', k, k.toLocaleString()));
  const share = (i: number) => (i === 0 ? n - (rows.length - 1) : 1) * per;
  const how = (p: Person) => (p.phone && p.email ? t('WhatsApp + e-mail') : p.phone ? t('WhatsApp') : p.email ? t('e-mail') : t('to the donor'));
  const certs: { name: string; note: string }[] = on
    ? rows.filter((p) => p.name.trim()).map((p) => ({ name: p.name.trim(), note: unitWord(share(rows.indexOf(p))) + ' · ' + how(p) }))
    : [];
  if (!certs.length && d && !proxy && name.trim()) certs.push({ name: name.trim(), note: unitWord(n * per) });
  const showCerts = certs.length > 0 && (!!d?.cert || on);

  const setPerson = (id: number, k: 'name' | 'email' | 'phone', v: string) => setPeople((ps) => ps.map((p) => (p.id === id ? { ...p, [k]: v } : p)));
  const addPerson = () => {
    setPeople((ps) => [...ps.slice(0, Math.max(1, n)), { id: nextId, name: NONE, email: NONE, phone: NONE }]);
    setNextId((x) => x + 1);
  };
  const togglePrice = () => {
    if (priceOpen) {
      setUnitIn(NONE);
      setReason(NONE);
    }
    setPriceOpen(!priceOpen);
  };

  const save = useFlxMutation(FlxDonationAdd, {
    onSuccess: (r) => {
      const res = r.flxDonationAdd;
      const err = res?.errors?.[0]?.message;
      if (err || !res?.url) {
        told({ kind: 'error', text: err || t('The action could not be completed.') });
        return;
      }
      if (host.mode === 'wp' && typeof location !== 'undefined') location.assign(res.url + (res.url.includes('?') ? '&' : '?') + 'flxb_msg=saved');
      else host.openUrl(res.url);
    },
    onError: (e) => told({ kind: 'error', text: e.message || t('The action could not be completed.') }),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const form = root.current;
    save.mutate({
      input: {
        typeId: d ? d.databaseId : 0,
        optionKey: o ? o.key : '',
        quantity: n,
        unitPrice: o && priceOpen && unitIn.trim() !== '' ? numOf(unitIn) : null,
        priceReason: reason,
        amount: free ? numOf(amount) : null,
        currency: cur,
        beneficiaries: proxy ? ben : '',
        proxyConsent: proxy && proxyOk,
        donor: { name, phone: phoneOf(form, 'donor'), email, consentKvkk: consent.kvkk, consentEmail: consent.email, consentSms: consent.sms },
        forOther: on,
        people: on ? rows.map((p) => ({ name: p.name, phone: phoneOf(form, 'p-' + p.id), email: p.email })) : [],
        method,
        account: method === 'bank_transfer' ? account : '',
        paid: paid === 'completed',
        date,
        reference,
        refUserId: Number(ref) || 0,
        note,
      },
    });
  };

  const sumType = d ? d.title + (o && d.options.length > 1 ? ' · ' + o.label : '') : t('Free amount');
  return (
    <Screen
      className="flxdn"
      width="wide"
      icon={host.appIcon}
      title={t('Add donation')}
      subtitle={t('Record a gift paid or promised by bank transfer, in cash or another way.')}
      backButton={back}
      notice={notice}
    >
      <form ref={root} className="flxdn-grid is-wide" onSubmit={submit}>
        <div className="flxpt-stack">
          <Section title={t('Donation')}>
            <div className="flxdn-gift">
              <Field
                label={t('Donation type')}
                aside={
                  !free ? (
                    <Button variant="link" size={null} type="button" onClick={togglePrice} aria-expanded={priceOpen}>
                      {t('Different unit price')}
                    </Button>
                  ) : null
                }
              >
                <SelectField value={pick} onValueChange={setPick}>
                  {picks.map((p) => (
                    <SelectOption key={p.value} value={p.value}>
                      {p.label}
                    </SelectOption>
                  ))}
                </SelectField>
              </Field>
              {!free ? (
                <Field label={t('Quantity')}>
                  <Stepper value={qty} onChange={setQty} />
                </Field>
              ) : null}
            </div>
            {!free && priceOpen ? (
              <div className="flxpt-fields">
                <Field label={t('Unit price')}>
                  <Input type="number" min={0} step="0.01" value={unitIn} placeholder={o ? String(o.price) : undefined} onChange={(e) => setUnitIn(e.target.value)} autoFocus />
                </Field>
                <Field label={t('Reason for a different price')}>
                  <Input type="text" maxLength={190} value={reason} onChange={(e) => setReason(e.target.value)} />
                </Field>
              </div>
            ) : null}
            {free ? (
              <div className="flxpt-fields">
                <Field label={t('Amount')}>
                  <Input type="number" min={0} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
                </Field>
                <Field label={t('Currency')}>
                  <SelectField value={currency} onValueChange={setCurrency}>
                    {f.currencies.map((c) => (
                      <SelectOption key={c.value} value={c.value}>
                        {c.label}
                      </SelectOption>
                    ))}
                  </SelectField>
                </Field>
              </div>
            ) : null}
            {proxy ? (
              <>
                <Field label={t('On behalf of')} help={t('One name per line, one per unit. Units without a name are given on behalf of the donor.')}>
                  <Textarea rows={3} value={ben} onChange={(e) => setBen(e.target.value)} />
                </Field>
                {f.proxyVersion != null ? (
                  <Check checked={proxyOk} onChange={setProxyOk} note={t('Not yet? Save without it: the record opens and the proxy is added later on the board or the donation page, or the WhatsApp assistant asks the donor.')}>
                    {t('The donor accepted the proxy (vekâlet) text, version %s', f.proxyVersion.toLocaleString())}
                  </Check>
                ) : null}
              </>
            ) : null}
          </Section>

          <Section title={t('Donor')} actions={<Badge variant="secondary">{t('Matched on phone or e-mail')}</Badge>}>
            <Field label={t('Full name')}>
              <Input type="text" maxLength={190} value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <div className="flxpt-fields">
              <Field label={t('Phone')}>
                <Phone k="donor" value={f.donor.phone} label={t('Phone')} />
              </Field>
              <Field label={t('E-mail')}>
                <Input type="email" maxLength={190} value={email} onChange={(e) => setEmail(e.target.value)} />
              </Field>
            </div>
            <div className="flxpt-row flxdn-checks">
              <Check checked={consent.kvkk} onChange={(on) => setConsent({ ...consent, kvkk: on })}>
                {t('Privacy notice (KVKK) accepted')}
              </Check>
              <Check checked={consent.email} onChange={(on) => setConsent({ ...consent, email: on })}>
                {t('E-mail allowed')}
              </Check>
              <Check checked={consent.sms} onChange={(on) => setConsent({ ...consent, sms: on })}>
                {t('SMS allowed')}
              </Check>
            </div>
          </Section>

          {!proxy ? (
            <Section title={t('On behalf of')} actions={on ? <Badge variant="secondary">{t('%1$s / %2$s', (n * per).toLocaleString(), unitWord(n * per))}</Badge> : undefined}>
              <Check checked={forOther} onChange={setForOther}>
                {t('This donation is on behalf of other people (one certificate each)')}
              </Check>
              {on ? (
                <>
                  <ol className="flxdn-people">
                    {rows.map((p, i) => (
                      <li key={p.id}>
                        <span className="flxdn-people__n">{i + 1}</span>
                        <Input type="text" maxLength={80} placeholder={t('Full name')} aria-label={t('Full name')} value={p.name} onChange={(e) => setPerson(p.id, 'name', e.target.value)} />
                        <Phone k={'p-' + p.id} label={t('WhatsApp')} placeholder={t('WhatsApp')} onType={(v) => setPerson(p.id, 'phone', v.trim())} />
                        <Input type="email" maxLength={190} placeholder={t('E-mail')} aria-label={t('E-mail')} value={p.email} onChange={(e) => setPerson(p.id, 'email', e.target.value)} />
                        <span className="flxpt-row is-tight is-end">
                          <Badge variant="secondary">{unitWord(share(i))}</Badge>
                          {i > 0 ? (
                            <Button variant="ghost" size="icon-sm" type="button" aria-label={t('Remove')} title={t('Remove')} onClick={() => setPeople((ps) => ps.filter((x) => x.id !== p.id))}>
                              <X aria-hidden="true" />
                            </Button>
                          ) : null}
                        </span>
                      </li>
                    ))}
                  </ol>
                  {rows.length < n ? (
                    <Button variant="outline" size="sm" type="button" className="flxdn-start" onClick={addPerson}>
                      {t('+ Add person')}
                    </Button>
                  ) : null}
                  <p className="flxpt-muted">{t('Each person gets one unit and their own certificate; the remaining units go to the first person. A certificate without WhatsApp or e-mail goes to the donor.')}</p>
                </>
              ) : null}
            </Section>
          ) : null}
        </div>

        <aside className="flxdn-side">
          <Section>
            <div className="flxdn-sum" aria-live="polite">
              <small>{t('Total')}</small>
              <strong className="flxpt-amount">{total > 0 ? money(total, cur) : '—'}</strong>
              <div className="flxdn-pair">
                <span>{sumType}</span>
                <span className="flxpt-amount">{o ? t('%1$s × %2$s', n.toLocaleString(), money(unit, cur)) : ''}</span>
              </div>
              {showCerts ? (
                <ul className="flxdn-lines">
                  {certs.map((c, i) => (
                    <li key={i}>
                      <span>{c.name}</span>
                      <small>{c.note}</small>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
            <Field label={t('Payment method')} group>
              <Segmented value={method} onValueChange={setMethod} options={f.methods} aria-label={t('Payment method')} />
            </Field>
            {f.accounts.length && method === 'bank_transfer' ? (
              <Field label={t('Account')}>
                <SelectField value={account} onValueChange={setAccount}>
                  <SelectOption value="">—</SelectOption>
                  {f.accounts.map((a) => (
                    <SelectOption key={a.value} value={a.value}>
                      {a.label}
                    </SelectOption>
                  ))}
                </SelectField>
              </Field>
            ) : null}
            <Field label={t('Status')} group>
              <Segmented
                full
                value={paid}
                onValueChange={setPaid}
                options={[
                  { value: 'completed', label: t('Paid') },
                  { value: 'pending', label: t('Awaiting payment') },
                ]}
                aria-label={t('Status')}
              />
            </Field>
            <Field label={t('Date')}>
              <DatePicker time value={date} onChange={setDate} />
            </Field>
            <Field label={t('Receipt or transaction no.')}>
              <Input type="text" maxLength={120} placeholder={t('Optional')} value={reference} onChange={(e) => setReference(e.target.value)} />
            </Field>
            {more ? (
              <>
                {f.referrals.length ? (
                  <Field label={t('Referral')} help={t('The staff member who brought this donation. They see it under their referrals.')}>
                    <SelectField value={ref} onValueChange={setRef}>
                      <SelectOption value="0">{t('None')}</SelectOption>
                      {f.referrals.map((r) => (
                        <SelectOption key={r.value} value={r.value}>
                          {r.label}
                        </SelectOption>
                      ))}
                    </SelectField>
                  </Field>
                ) : null}
                <Field label={t('Notes')}>
                  <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
                </Field>
              </>
            ) : (
              <Button variant="link" size={null} type="button" className="flxdn-start" aria-expanded={false} onClick={() => setMore(true)}>
                {f.referrals.length ? t('+ Add referral and note') : t('+ Add note')}
              </Button>
            )}
            <Button type="submit" size="lg" disabled={save.isPending}>
              {t('Save donation')}
            </Button>
          </Section>
        </aside>
      </form>
    </Screen>
  );
}

function Request({ f, notice }: { f: F; notice: ReactNode }) {
  const host = useHost();
  const { t, lang, told } = useDonate();
  const back = useBackButton(f.listUrl, f.listLabel || t('Donations'));
  const money = useMoney(lang);
  const root = useRef<HTMLFormElement>(null);
  const [tid, setTid] = useState(String(f.types[0]?.databaseId ?? 0));
  const d = f.types.find((x) => String(x.databaseId) === tid) ?? null;
  const [okey, setOkey] = useState(d?.options[0]?.key ?? NONE);
  const [qty, setQty] = useState(1);
  const [amount, setAmount] = useState(NONE);
  const [ben, setBen] = useState(NONE);
  const [name, setName] = useState(NONE);
  const [email, setEmail] = useState(NONE);
  const [mail, setMail] = useState(true);
  const [note, setNote] = useState(NONE);
  const [done, setDone] = useState<{ payUrl: string; whatsappUrl: string; emailed: boolean } | null>(null);
  const [copied, setCopied] = useState(false);
  const [round, setRound] = useState(0);
  const opts = d ? d.options : [];
  const pickType = (v: string) => {
    setTid(v);
    setOkey(f.types.find((x) => String(x.databaseId) === v)?.options[0]?.key ?? NONE);
  };

  const send = useFlxMutation(FlxDonationRequest, {
    onSuccess: (r) => {
      const res = r.flxDonationRequest;
      const err = res?.errors?.[0]?.message;
      if (err || !res?.payUrl) {
        told({ kind: 'error', text: err || t('The action could not be completed.') });
        return;
      }
      told(null);
      setCopied(false);
      setDone({ payUrl: res.payUrl, whatsappUrl: res.whatsappUrl ?? '', emailed: !!res.emailed });
      // A clean form for the next request (the phone field is redrawn with it).
      setQty(1);
      setAmount(NONE);
      setBen(NONE);
      setName(NONE);
      setEmail(NONE);
      setNote(NONE);
      setRound((x) => x + 1);
      window.scrollTo?.({ top: 0, behavior: 'smooth' });
    },
    onError: (e) => told({ kind: 'error', text: e.message || t('The action could not be completed.') }),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    send.mutate({
      input: {
        typeId: d ? d.databaseId : 0,
        optionKey: okey,
        quantity: qty,
        amount: okey ? null : numOf(amount),
        beneficiaries: ben,
        donor: { name, phone: phoneOf(root.current, 'donor'), email },
        sendEmail: mail,
        note,
      },
    });
  };
  const copy = () => {
    void navigator.clipboard?.writeText(done?.payUrl ?? '');
    setCopied(true);
  };

  return (
    <Screen
      className="flxdn"
      width="wide"
      icon={host.appIcon}
      title={t('New donation request')}
      subtitle={t('Open a donation on behalf of a donor. The donor gets a payment link and you are the referral.')}
      backButton={back}
      notice={notice}
    >
      {done ? (
        <Section title={t('Request created')}>
          <Field label={t('Payment link')}>
            <Input type="text" readOnly value={done.payUrl} onFocus={(e) => e.target.select()} />
          </Field>
          <div className="flxpt-row">
            <Button variant="outline" type="button" onClick={copy}>
              {copied ? t('Copied') : t('Copy link')}
            </Button>
            {done.whatsappUrl ? (
              <Button asChild>
                <a target="_blank" rel="noopener noreferrer" href={done.whatsappUrl}>{t('Send on WhatsApp')}</a>
              </Button>
            ) : null}
          </div>
          {done.emailed ? <p className="flxpt-muted">{t('The payment link was also e-mailed to the donor.')}</p> : null}
        </Section>
      ) : null}
      {!f.types.length ? (
        <Section>
          <EmptyBox title={t('There is no open donation type yet.')} />
        </Section>
      ) : (
        <form ref={root} key={round} className="flxdn-grid is-wide" onSubmit={submit}>
          <div className="flxpt-stack">
            <Section title={t('Donation')}>
              <div className="flxpt-fields">
                <Field label={t('Donation type')}>
                  <SelectField value={tid} onValueChange={pickType}>
                    {f.types.map((ty) => (
                      <SelectOption key={ty.databaseId} value={String(ty.databaseId)}>
                        {ty.title}
                      </SelectOption>
                    ))}
                  </SelectField>
                </Field>
                <Field label={t('Option')}>
                  <SelectField value={okey} onValueChange={setOkey}>
                    {!d || d.free || !opts.length ? <SelectOption value="">{t('Free amount')}</SelectOption> : null}
                    {opts.map((o) => (
                      <SelectOption key={o.key} value={o.key}>
                        {o.label + (o.price > 0 && d ? ' — ' + money(o.price, d.currency) : '')}
                      </SelectOption>
                    ))}
                  </SelectField>
                </Field>
              </div>
              <div className="flxpt-fields">
                <Field label={t('Quantity')}>
                  <Stepper value={qty} onChange={setQty} />
                </Field>
                <Field label={t('Amount')} help={t('Only for a free amount.')}>
                  <Input type="number" min={0} step="0.01" value={amount} disabled={!!okey} onChange={(e) => setAmount(e.target.value)} />
                </Field>
              </div>
              <Field label={t('On behalf of')} help={t("One name per line, one per unit; this name goes on the certificate. Empty = the donor's name.")}>
                <Textarea rows={3} value={ben} onChange={(e) => setBen(e.target.value)} />
              </Field>
            </Section>
            <Section title={t('Donor')}>
              <Field label={t('Name')}>
                <Input type="text" maxLength={190} required value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
              <div className="flxpt-fields">
                <Field label={t('Phone')}>
                  <Phone k="donor" label={t('Phone')} />
                </Field>
                <Field label={t('E-mail')}>
                  <Input type="email" maxLength={190} value={email} onChange={(e) => setEmail(e.target.value)} />
                </Field>
              </div>
              <p className="flxpt-muted">{t('Phone or e-mail is required: the payment link goes there.')}</p>
              <Check checked={mail} onChange={setMail}>
                {t('E-mail the payment link to the donor')}
              </Check>
            </Section>
          </div>
          <div className="flxpt-stack">
            <Section>
              <Field label={t('Notes')}>
                <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
              </Field>
              <p className="flxpt-muted">{t('The donor pays by card or bank transfer on the payment page. You are told when the donation is paid or cancelled.')}</p>
              <div className="flxpt-row">
                <Button type="submit" disabled={send.isPending}>
                  {t('Create request')}
                </Button>
              </div>
            </Section>
          </div>
        </form>
      )}
    </Screen>
  );
}
