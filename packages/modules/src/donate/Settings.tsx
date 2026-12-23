// Donation settings (?page=flxb-settings&tab=…): general, organisation, categories, tracking words, extra tabs
// and the import of earlier payments. Tabs other modules add (WooCommerce, look, lookup, system check) stay
// their own PHP forms: the page prints the open one hidden ("island", FLXB_Admin_Settings_Service) and it is
// moved into place here; another such tab opens with the page.
// PHP preloads the settings (FLXB_Admin::preload_settings()).
import { createContext, useCallback, useContext, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import {
  FlxDonateSettings,
  FlxDonationSettingsBackfill,
  FlxDonationSettingsCategories,
  FlxDonationSettingsGeneral,
  FlxDonationSettingsOrganisation,
  FlxDonationSettingsTabs,
  FlxDonationSettingsTrack,
} from '@fluxwp/graphql/operations';
import type { FlxDonateSettingsQuery } from '@fluxwp/graphql/types';
import { Check, Loading, Screen, useWpGlobal } from '@fluxwp/ui';
import { Button, ColorField, Field, Input, SelectField, SelectOption, Textarea } from '@fluxwp/ui/reui';
import { X } from 'lucide-react';
import { useHost } from '../host';
import { Note, Section } from '../parts';
import { Failed, Go, Ico, Save, useDirty, useDonate } from './shared';
import { useStartNotice } from './Partners';
import { IslandNode } from './Detail';

type S = FlxDonateSettingsQuery['flxDonationSettings'];
type Res = { message?: string | null; errors?: ReadonlyArray<{ message: string }> | null } | null | undefined;

/** A save of one tab: the notice, then the settings again. */
function useSave() {
  const { t, told } = useDonate();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  return {
    done: (r: Res): boolean => {
      const err = r?.errors?.[0]?.message;
      if (err || !r?.message) {
        told({ kind: 'error', text: err || t('The action could not be completed.') });
        return false;
      }
      told({ kind: 'ok', text: r.message });
      void qc.invalidateQueries({ queryKey: flxQueryKey(scope, FlxDonateSettings) });
      return true;
    },
    fail: (e: Error) => told({ kind: 'error', text: e.message || t('The action could not be completed.') }),
  };
}

const KeepCtx = createContext<(dirty: boolean) => void>(() => {});

/** `useDirty()` of a tab's form: while something in it is not saved, the tab stays mounted behind the others. */
function useTabDirty(value: unknown): [boolean, () => void] {
  const keep = useContext(KeepCtx);
  const state = useDirty(value);
  const dirty = state[0];
  useEffect(() => keep(dirty), [dirty, keep]);
  return state;
}

function TabBox({ id, hidden, onKeep, children }: { id: string; hidden: boolean; onKeep: (id: string, dirty: boolean) => void; children: ReactNode }) {
  const keep = useCallback((dirty: boolean) => onKeep(id, dirty), [id, onKeep]);
  return (
    <KeepCtx.Provider value={keep}>
      <div className="flx-stack" hidden={hidden}>
        {children}
      </div>
    </KeepCtx.Provider>
  );
}

export function Settings({ query, notice }: { query: string; notice: ReactNode }) {
  const host = useHost();
  const { t, open } = useDonate();
  useStartNotice(query);
  const [start] = useState(() => new URLSearchParams(query).get('tab') || 'general');
  const [tab, setTab] = useState(start);
  const q = useFlxQuery(FlxDonateSettings, {});
  const s = q.data?.flxDonationSettings;

  useEffect(() => {
    if (host.mode !== 'wp' || typeof history === 'undefined') return;
    const u = new URL(location.href);
    if (u.searchParams.get('page') !== 'flxb-settings') return;
    const next = '?' + new URLSearchParams({ page: 'flxb-settings', tab }).toString();
    if (u.search !== next) history.replaceState(history.state, '', u.pathname + next);
  }, [tab, host.mode]);

  const onTab = (id: string) => {
    const x = s?.tabs.find((y) => y.id === id);
    // Another module's tab is printed with the page: open its address (the start tab is already here).
    if (x?.island && id !== start) {
      if (host.mode === 'wp' && typeof location !== 'undefined') location.assign(x.url);
      else open(x.url);
      return;
    }
    setTab(id);
  };

  const [kept, setKept] = useState<readonly string[]>([]);
  const onKeep = useCallback((id: string, dirty: boolean) => setKept((d) => (d.includes(id) === dirty ? d : dirty ? [...d, id] : d.filter((x) => x !== id))), []);

  const content = (s: S, id: string): ReactNode => {
    if (id === 'organisation') return <Organisation s={s} />;
    if (id === 'categories') return <Categories s={s} />;
    if (id === 'kurban') return <Tracking s={s} />;
    if (id === 'tabs') return <XTabs s={s} />;
    if (id === 'import') return <Backfill s={s} />;
    if (id === 'general') return <General s={s} island={start === 'general'} />;
    return id === start ? <IslandNode id={'settings-' + id} /> : <Note>{t('Open this page in wp-admin.')}</Note>;
  };

  return (
    <Screen<string>
      className="flxdn"
      width="wide"
      icon={host.appIcon}
      title={t('Donation settings')}
      notice={notice}
      tabs={(s?.tabs ?? []).map((x) => ({ id: x.id, label: x.label }))}
      tab={tab}
      onTab={onTab}
    >
      {s ? (
        [...new Set([...kept, tab])].sort().map((id) => (
          <TabBox key={id} id={id} hidden={id !== tab} onKeep={onKeep}>
            {content(s, id)}
          </TabBox>
        ))
      ) : q.isError ? (
        <Failed retry={() => void q.refetch()} />
      ) : (
        <Loading />
      )}
    </Screen>
  );
}

function General({ s, island }: { s: S; island: boolean }) {
  const host = useHost();
  const { t } = useDonate();
  const { done, fail } = useSave();
  const [v, setV] = useState(() => ({
    currency: s.currency,
    donationForms: s.donationForms,
    formIds: [...s.formIds],
    moduleTrack: s.moduleTrack,
    moduleReports: s.moduleReports,
    moduleKurban: s.moduleKurban,
  }));
  const [dirty, saved] = useTabDirty(v);
  const save = useFlxMutation(FlxDonationSettingsGeneral, {
    onSuccess: (r) => {
      if (!done(r.flxDonationSettingsGeneral)) return;
      saved();
      // The modules change the menu: the page comes again with it.
      const modules = v.moduleTrack !== s.moduleTrack || v.moduleReports !== s.moduleReports || v.moduleKurban !== s.moduleKurban;
      if (modules && host.mode === 'wp' && typeof location !== 'undefined') setTimeout(() => location.reload(), 50);
    },
    onError: fail,
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate({ input: v });
  };
  const toggle = (id: number, on: boolean) => setV((d) => ({ ...d, formIds: on ? [...d.formIds, id] : d.formIds.filter((x) => x !== id) }));
  return (
    <>
      <div className="flxdn-grid is-wide">
        <Section>
          <form className="flxpt-stack" onSubmit={submit}>
            <Field label={t('Default currency')} help={t('Dashboard totals are in this currency; gifts in other currencies are listed but not added to the totals.')}>
              <SelectField value={v.currency} onValueChange={(next) => setV((d) => ({ ...d, currency: next }))}>
                {s.currencies.map((c) => (
                  <SelectOption key={c.value} value={c.value}>
                    {c.label}
                  </SelectOption>
                ))}
              </SelectField>
            </Field>
            <Check switch checked={v.moduleTrack} onChange={(x) => setV((d) => ({ ...d, moduleTrack: x }))} note={t('Chosen donation types get one item per unit with a code, sent to partners (with agreed prices and settlement), files and history. Leave it off if you do not need it.')}>
              {t('Tracking module')}
            </Check>
            <Check switch checked={v.moduleReports} onChange={(x) => setV((d) => ({ ...d, moduleReports: x }))} note={t('A Reports screen with editable JSON reports (always on with the tracking module).')}>
              {t('Reports')}
            </Check>
            <Check switch checked={v.moduleKurban} onChange={(x) => setV((d) => ({ ...d, moduleKurban: x }))} note={t('Adds a proxy (vekâlet) text the donor accepts, intentions and one item per unit with the name of the person it is given for. Turns tracking on too.')}>
              {t('Gifts on behalf of a person')}
            </Check>
            <Field label={t('Which payments are donations?')} group>
              <Check radio name="flxdn-dforms" checked={v.donationForms === 'payments'} onChange={() => setV((d) => ({ ...d, donationForms: 'payments' }))}>
                {t('Every payment taken through a Flux Forms form')}
              </Check>
              <Check radio name="flxdn-dforms" checked={v.donationForms === 'list'} onChange={() => setV((d) => ({ ...d, donationForms: 'list' }))}>
                {t('Only payments through the forms selected below (and forms linked to a donation type)')}
              </Check>
              {s.forms.length ? (
                <div className="flxdn-checks">
                  {s.forms.map((f) => (
                    <Check key={f.value} checked={v.formIds.includes(Number(f.value))} onChange={(x) => toggle(Number(f.value), x)}>
                      {f.label}
                    </Check>
                  ))}
                </div>
              ) : null}
            </Field>
            <Save label={t('Save settings')} busy={save.isPending} dirty={dirty} />
          </form>
        </Section>
        <Section title={t('How donations are recorded')}>
          <p>{t("A donation is stored when a Flux Forms payment is completed: at the final form submission (with name, phone and e-mail from the form), from the payment provider's notifications (refunds, renewals of recurring gifts) and by an hourly check that catches payments whose form was not submitted.")}</p>
          <p>{t('Donors are matched on phone number or e-mail address, never on name alone.')}</p>
        </Section>
      </div>
      {island ? <IslandNode id="settings-general" /> : null}
    </>
  );
}

type WpMedia = (o: { title: string; multiple: boolean; library: { type: string } }) => {
  on: (ev: string, cb: () => void) => void;
  open: () => void;
  state: () => { get: (k: string) => { first: () => { toJSON: () => { id: number; url: string; sizes?: Record<string, { url: string }> } } } };
};

function Organisation({ s }: { s: S }) {
  const { t } = useDonate();
  const { done, fail } = useSave();
  const [v, setV] = useState(() => ({ orgName: s.orgName, logoId: s.logoId, logoUrl: s.logoUrl, primaryColor: s.primaryColor, receiptText: s.receiptText, footerText: s.footerText }));
  const [dirty, saved] = useTabDirty(v);
  const save = useFlxMutation(FlxDonationSettingsOrganisation, { onSuccess: (r) => void (done(r.flxDonationSettingsOrganisation) && saved()), onError: fail });
  const media = useWpGlobal<WpMedia>('wp.media');
  const pick = async () => {
    const open = await media.load();
    if (!open) return;
    const fr = open({ title: t('Choose a logo'), multiple: false, library: { type: 'image' } });
    fr.on('select', () => {
      const a = fr.state().get('selection').first().toJSON();
      setV((d) => ({ ...d, logoId: a.id, logoUrl: a.sizes?.medium?.url ?? a.url }));
    });
    fr.open();
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const { logoUrl, ...input } = v;
    void logoUrl;
    save.mutate({ input });
  };
  return (
    <div className="flxdn-grid is-wide">
      <Section title={t('Organisation')} description={t('Shown on receipts, donation pages and in exports. Empty fields fall back to the site name, the theme logo and the theme colours.')}>
        <form className="flxpt-stack" onSubmit={submit}>
          <Field label={t('Organisation name')}>
            <Input type="text" maxLength={190} value={v.orgName} placeholder={s.orgPlaceholder} onChange={(e) => setV((d) => ({ ...d, orgName: e.target.value }))} />
          </Field>
          <Field label={t('Logo')} group>
            <div className="flxpt-row flxdn-media">
              {v.logoUrl ? <img alt="" src={v.logoUrl} /> : null}
              {media.can ? (
                <Button variant="outline" size="sm" type="button" onClick={() => void pick()}>
                  {t('Choose logo')}
                </Button>
              ) : null}
              {v.logoId ? (
                <Button variant="outline" size="sm" type="button" onClick={() => setV((d) => ({ ...d, logoId: 0, logoUrl: '' }))}>
                  {t('Remove')}
                </Button>
              ) : null}
            </div>
          </Field>
          <Field label={t('brand color')} help={t("Hex color such as #1F2937. Empty = the theme's primary colour.")}>
            <ColorField value={v.primaryColor} fallback={s.colorHolder} onValueChange={(c) => setV((d) => ({ ...d, primaryColor: c.toUpperCase() }))} />
          </Field>
          <Field label={t('Receipt text')} help={t('A thank-you note printed on the donation receipt.')}>
            <Textarea rows={3} value={v.receiptText} onChange={(e) => setV((d) => ({ ...d, receiptText: e.target.value }))} />
          </Field>
          <Field label={t('Footer text')} help={t('Address, registration number, bank details and similar; printed at the bottom of receipts.')}>
            <Textarea rows={3} value={v.footerText} onChange={(e) => setV((d) => ({ ...d, footerText: e.target.value }))} />
          </Field>
          <Save label={t('Save settings')} busy={save.isPending} dirty={dirty} />
        </form>
      </Section>
      <Section title={t('Preview')}>
        <div className="flxdn-person">
          {s.brandLogo ? <img src={s.brandLogo} alt="" /> : null}
          <div className="flxpt-cell">
            <strong>{s.brandName}</strong>
            <span className="flxpt-row">
              <span className="flxdn-swatch" style={{ background: s.brandPrimary }} />
              <span className="flxdn-swatch" style={{ background: s.brandDark }} />
            </span>
          </div>
        </div>
      </Section>
    </div>
  );
}

function Categories({ s }: { s: S }) {
  const { t, tn } = useDonate();
  const { done, fail } = useSave();
  const [rows, setRows] = useState(() => s.categories.map((c) => ({ key: c.key, label: c.label, used: c.used })));
  const [dirty, saved] = useTabDirty(rows);
  const save = useFlxMutation(FlxDonationSettingsCategories, { onSuccess: (r) => void (done(r.flxDonationSettingsCategories) && saved()), onError: fail });
  const set = (i: number, p: Partial<{ key: string; label: string }>) => setRows((d) => d.map((x, j) => (j === i ? { ...x, ...p } : x)));
  return (
    <Section title={t('Donation type categories')} description={t('Group donation types, e.g. Sacrifice, Ramadan, General. The key is stored on the types; a category that is in use cannot be removed.')}>
      <form
        className="flxpt-stack"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate({ input: { categories: rows.map((r) => ({ key: r.key, label: r.label })) } });
        }}
      >
        <ul className="flxdn-pairs">
          {rows.map((r, i) => (
            <li key={i}>
              <Input type="text" maxLength={80} value={r.label} aria-label={t('Name')} placeholder={t('Name')} onChange={(e) => set(i, { label: e.target.value })} />
              <Input type="text" maxLength={40} value={r.key} aria-label={t('Key')} placeholder={t('Key')} readOnly={r.used > 0} title={r.used > 0 ? tn('Used by %s type', 'Used by %s types', r.used, r.used) : undefined} onChange={(e) => set(i, { key: e.target.value })} />
              {r.used > 0 ? (
                <span />
              ) : (
                <Button variant="ghost" size="icon-sm" type="button" title={t('Remove category')} aria-label={t('Remove category') + ' · ' + (r.label || String(i + 1))} onClick={() => setRows((d) => d.filter((_, j) => j !== i))}>
                  <X aria-hidden="true" />
                </Button>
              )}
            </li>
          ))}
        </ul>
        <Button variant="outline" size="sm" type="button" className="flxdn-start" onClick={() => setRows((d) => [...d, { key: '', used: 0, label: String() }])}>
          <Ico name="plus" size={14} />
          {t('Add category')}
        </Button>
        <Save label={t('Save categories')} busy={save.isPending} dirty={dirty} />
      </form>
    </Section>
  );
}

function Tracking({ s }: { s: S }) {
  const { t } = useDonate();
  const { done, fail } = useSave();
  const [early, setEarly] = useState(String(s.earlyDays));
  const [close, setClose] = useState(String(s.closeDays));
  const [lock, setLock] = useState(s.consentLock);
  const [labels, setLabels] = useState<Record<string, string>>(() => Object.fromEntries(s.labels.map((l) => [l.key, l.value])));
  const [proxy, setProxy] = useState(s.proxyText);
  const [dirty, saved] = useTabDirty({ early, close, lock, labels, proxy });
  const save = useFlxMutation(FlxDonationSettingsTrack, { onSuccess: (r) => void (done(r.flxDonationSettingsTrack) && saved()), onError: fail });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate({ input: { earlyDays: Math.max(0, Math.min(30, Number(early) || 0)), closeDays: Math.max(0, Math.min(365, Number(close) || 0)), consentLock: lock, labels: s.labels.map((l) => ({ key: l.key, value: labels[l.key] ?? '' })), proxyText: proxy } });
  };
  return (
    <div className="flxdn-grid is-wide">
      <Section title={t('Tracking')} description={t('The words on the tracking screens. A donation type can use its own words (Donation types › Tracking); empty fields use these, and empty ones here the built-in words.')}>
        <form className="flxpt-stack" onSubmit={submit}>
          <Field label={t('Early days')} help={t('How many days before the target date an item may already be done. After the target day it is still allowed, but shown as late.')}>
            <Input type="number" min={0} max={30} step={1} value={early} onChange={(e) => setEarly(e.target.value)} />
          </Field>
          <Field label={t('Close after (days)')} help={t('On the board, an item whose file went to the owner moves to the last column by itself after this many days; late extra files or notes can come in until then. 0 = only with the Close button.')}>
            <Input type="number" min={0} max={365} step={1} value={close} onChange={(e) => setClose(e.target.value)} />
          </Field>
          {s.kurban ? (
            <Check switch checked={lock} onChange={setLock} note={t('An item whose donor has not given the proxy consent cannot be sent to a partner. On the board, staff can record a consent taken by phone or face to face.')}>
              {t('Proxy consent required before sending')}
            </Check>
          ) : null}
          <div className="flxpt-fields">
            {s.labels.map((l) => (
              <Field key={l.key} label={l.label}>
                <Input type="text" maxLength={l.max} value={labels[l.key] ?? ''} placeholder={l.placeholder} onChange={(e) => setLabels((d) => ({ ...d, [l.key]: e.target.value }))} />
              </Field>
            ))}
          </div>
          {s.kurban ? (
            <Field label={t('Proxy (vekâlet) text')} help={t('The text a donor accepts to authorise the organisation to give on their behalf. Every change is saved as a new version; each donation keeps the version that was accepted.')}>
              <Textarea rows={8} value={proxy} onChange={(e) => setProxy(e.target.value)} />
            </Field>
          ) : null}
          <Save label={t('Save settings')} busy={save.isPending} dirty={dirty} />
        </form>
      </Section>
      <Section title={t('Partners')}>
        <p>{t('Who items are sent to, their agreed prices and payments are kept under Donations › Partners.')}</p>
        <Button variant="outline" asChild className="flxdn-start">
          <Go href="admin.php?page=flxb-partners">{t('Partners')}</Go>
        </Button>
        {s.kurban ? (
          <>
            <h3 className="flxpt-head">{t('Proxy text versions')}</h3>
            {s.proxyVersions.length ? (
              <ul className="flxdn-lines">
                {s.proxyVersions.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            ) : (
              <p className="flxpt-muted">{t('No text yet. Donations of types that require a proxy cannot be paid until a text is saved.')}</p>
            )}
          </>
        ) : null}
      </Section>
    </div>
  );
}

function XTabs({ s }: { s: S }) {
  const { t, tn } = useDonate();
  const { done, fail } = useSave();
  const [json, setJson] = useState(s.tabsJson);
  const [dirty, saved] = useTabDirty(json);
  const save = useFlxMutation(FlxDonationSettingsTabs, { onSuccess: (r) => void (done(r.flxDonationSettingsTabs) && saved()), onError: fail });
  return (
    <div className="flxdn-grid is-wide">
      <Section title={t('Extra tabs')} description={t('Add your own tabs with fields to tracked records ("on": "item") or donations ("on": "donation"), for all or some donation types. Leave it empty if you do not need any.')}>
        <form
          className="flxpt-stack"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate({ input: { json } });
          }}
        >
          <Field label={t('Tabs (JSON list)')}>
            <Textarea rows={20} className="flxdn-code" spellCheck={false} placeholder="[]" value={json} onChange={(e) => setJson(e.target.value)} />
          </Field>
          <Save label={t('Save')} busy={save.isPending} dirty={dirty} />
        </form>
      </Section>
      <Section title={t('Tabs in use')}>
        {s.tabsInUse.length ? (
          <ul className="flxdn-lines">
            {s.tabsInUse.map((x) => (
              <li key={x.id}>
                <span className="flxpt-cell">
                  <b>{x.title}</b>
                  <small>
                    <code>{x.id}</code> · {x.donation ? t('Donation page') : t('Record page')} · {tn('%d field', '%d fields', x.fields, x.fields)}
                    {x.builtin ? ' · ' + t('from a plugin') : ''}
                  </small>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="flxpt-muted">{t('No extra tabs yet.')}</p>
        )}
        <p className="flxpt-muted">
          <b>type</b> {s.fieldTypes}
        </p>
        <details>
          <summary>{t('Example')}</summary>
          <pre className="flxdn-code">{s.tabsExample}</pre>
        </details>
      </Section>
    </div>
  );
}

function Backfill({ s }: { s: S }) {
  const { t } = useDonate();
  const { done, fail } = useSave();
  const run = useFlxMutation(FlxDonationSettingsBackfill, { onSuccess: (r) => void done(r.flxDonationSettingsBackfill), onError: fail });
  return (
    <Section title={t('Import existing payments')} description={t('Reads completed payments stored by Flux Forms and adds the missing ones as donations. Safe to run more than once: a payment is never imported twice.')}>
      {!s.importReady ? (
        <Note kind="warn">{t("Flux Forms's payment table was not found. Is Flux Forms installed?")}</Note>
      ) : null}
      <Button type="button" className="flxdn-start" disabled={run.isPending} onClick={() => run.mutate({ input: {} })}>
        <Ico name="download" /> {run.isPending ? t('Importing...') : t('Import now')}
      </Button>
      {s.importLast ? <p className="flxpt-muted">{s.importLast}</p> : null}
    </Section>
  );
}
