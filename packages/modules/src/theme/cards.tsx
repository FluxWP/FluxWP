// The cards of the Theme Settings form. They only show and change the draft; ThemeSettingsScreen saves it.
import type { ReactNode } from 'react';
import { ChevronLeft, ImagePlus, X } from 'lucide-react';
import type { FlxThemeMigrationSourcesQuery, FlxThemePattern, FlxThemeSettingsQuery } from '@fluxwp/graphql/types';
import { Check } from '@fluxwp/ui';
import {
  Alert,
  AlertDescription,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ColorField,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Field,
  Input,
  SelectField,
  SelectOption,
  Textarea,
} from '@fluxwp/ui/reui';
import type { Translate } from './i18n';
import { iban, type Draft, type EditKey, type Logo, type LogoDraft, type Settings } from './model';

export interface CardProps {
  s: Settings;
  draft: Draft;
  set: <K extends keyof Draft>(key: K, value: Draft[K]) => void;
  errors: Partial<Record<EditKey, string>>;
  t: Translate;
}

export function LoadError({ text }: { text: string }) {
  return (
    <div className="flxt-app flx-reui">
      <Alert variant="destructive">
        <AlertDescription>{text}</AlertDescription>
      </Alert>
    </div>
  );
}

function Section({ id, title, lead, children }: { id?: string; title: string; lead?: ReactNode; children: ReactNode }) {
  return (
    <Card id={id} className="flxt-card">
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          {title}
        </CardTitle>
        {lead && <CardDescription>{lead}</CardDescription>}
      </CardHeader>
      <CardContent className="flxt-fields">{children}</CardContent>
    </Card>
  );
}

/** One of several values, all of them in view. */
function Choices<V extends string>({ name, value, onChange, options }: { name: string; value: V; onChange: (value: V) => void; options: { value: V; label: string; note?: string; disabled?: boolean }[] }) {
  return (
    <div className="flxt-choices">
      {options.map((o) => (
        <Check key={o.value} radio name={name} value={o.value} checked={value === o.value} disabled={o.disabled} note={o.note} onChange={() => onChange(o.value)}>
          {o.label}
        </Check>
      ))}
    </div>
  );
}

export function VisibilityCard({ s, draft, set, errors, t }: CardProps) {
  return (
    <Section id="flx-visibility" title={t('Site visibility')}>
      <Field
        layout="row"
        group
        label={t('Visibility')}
        error={errors.visibility}
        help={
          s.woocommerceActive
            ? t('Administrators, shop managers and editors keep seeing the site. This is the same setting as WooCommerce › Settings › Site visibility; changing either one updates the other, and WooCommerce private preview links keep working.')
            : t('Administrators and editors keep seeing the site.')
        }
      >
        <Choices
          name="visibility"
          value={draft.visibility}
          onChange={(v) => set('visibility', v)}
          options={[
            { value: 'LIVE', label: t('Live'), note: t('Everyone can see the whole site.') },
            { value: 'COMING_SOON', label: t('Coming soon: entire site'), note: t('Visitors, including signed-in customers, only see the coming-soon page.') },
            {
              value: 'STORE',
              label: t('Coming soon: store pages only'),
              note: s.woocommerceActive ? t('The site stays open. Shop, product, cart and checkout pages show a coming-soon notice inside the normal header and footer.') : t('Requires WooCommerce.'),
              disabled: !s.woocommerceActive,
            },
          ]}
        />
      </Field>
      {draft.visibility === 'COMING_SOON' && (
        <>
          <Field layout="row" label={t('Coming-soon title')}>
            <Input value={draft.comingSoonTitle} placeholder={t('Something good is on its way.')} onChange={(e) => set('comingSoonTitle', e.target.value)} />
          </Field>
          <Field layout="row" label={t('Coming-soon message')} help={t('Leave the title and message empty to use the translated defaults.')}>
            <Textarea rows={3} value={draft.comingSoonText} placeholder={t("We're putting the finishing touches on our website. Please check back soon.")} onChange={(e) => set('comingSoonText', e.target.value)} />
          </Field>
        </>
      )}
      {draft.visibility === 'STORE' && (
        <>
          <Field layout="row" label={t('Store notice title')}>
            <Input value={draft.storeNoticeTitle} placeholder={s.storeNoticeTitleDefault} onChange={(e) => set('storeNoticeTitle', e.target.value)} />
          </Field>
          <Field layout="row" label={t('Store notice message')} help={t('Leave the title and message empty to use the translated defaults. The wording follows the site type (shop or donations).')}>
            <Textarea rows={3} value={draft.storeNoticeText} placeholder={s.storeNoticeTextDefault} onChange={(e) => set('storeNoticeText', e.target.value)} />
          </Field>
        </>
      )}
      {draft.visibility !== 'LIVE' && (
        <Field layout="row" label={t('Public contact email')} error={errors.contactEmail} help={t('Optional. Only this address is shown; the administrator email stays private.')}>
          <Input type="email" value={draft.contactEmail} onChange={(e) => set('contactEmail', e.target.value)} />
        </Field>
      )}
    </Section>
  );
}

export function AppearanceCard({ s, draft, set, errors, t }: CardProps) {
  return (
    <Section title={t('Appearance')}>
      <Field layout="row" group label={t('Site type')} help={t('Sets the wording in My account, the cart and the mobile menu.')}>
        <Choices
          name="siteType"
          value={draft.siteType}
          onChange={(v) => set('siteType', v)}
          options={[
            { value: 'SHOP', label: t('Shop: Orders, Return to shop') },
            { value: 'DONATION', label: t('Donation: Donations, Donate button, return to the donation page') },
          ]}
        />
      </Field>
      <Field layout="row" label={t('Background pattern')}>
        <SelectField value={draft.pattern} onValueChange={(v) => set('pattern', v as FlxThemePattern)}>
          <SelectOption value="DOTS">{t('Dots')}</SelectOption>
          <SelectOption value="LEAVES">{t('Leaves')}</SelectOption>
          <SelectOption value="NONE">{t('None')}</SelectOption>
        </SelectField>
      </Field>
      <Field
        layout="row"
        label={t('Table header background')}
        error={errors.tableHead}
        help={t('Header cells of tables in pages, Wiki and WooCommerce. Pick a tone slightly darker than the page background. Leave empty to use the style colour.')}
      >
        <ColorField value={draft.tableHead} fallback="#F1F2F4" onValueChange={(v) => set('tableHead', v.toUpperCase())} />
      </Field>
      <Field layout="row" label={t('News introduction')}>
        <Input value={draft.newsIntro} placeholder={t('Latest news, updates and articles.')} onChange={(e) => set('newsIntro', e.target.value)} />
      </Field>
      <Field layout="row" group label={t('Dark mode')} help={t('Either way, browser extensions (Dark Reader, Noir etc.) are stopped from darkening the site again.')}>
        <Choices
          name="darkMode"
          value={draft.darkMode}
          onChange={(v) => set('darkMode', v)}
          options={[
            { value: 'AUTO', label: t('Automatic: the site is dark when the device is in dark mode') },
            { value: 'OFF', label: t('Off: the site is always light') },
          ]}
        />
      </Field>
      <Field layout="row" group label={t('Scroll animations')} help={t('Visitors whose device asks to reduce motion do not see animations.')}>
        <Check checked={draft.animations} onChange={(v) => set('animations', v)}>
          {t('Headings, cards and images fade in gently as the page is scrolled')}
        </Check>
      </Field>
      <Field layout="row" group label={t('List pages')} help={t('News, category, tag, search and archive pages. With infinite scroll the page links stay in the background (for Google and visitors without JavaScript).')}>
        <Choices
          name="pagination"
          value={draft.pagination}
          onChange={(v) => set('pagination', v)}
          options={[
            { value: 'INFINITE', label: t('Infinite scroll: the next posts load by themselves as you scroll down') },
            { value: 'NUMBERED', label: t('Page numbers (1 2 3 … Next)') },
          ]}
        />
      </Field>
      {s.activeCardAvailable && (
        <>
          <Field layout="row" group label={t('Home page: active project card')} help={t("The project's image, title and summary come from the project itself.")}>
            <Check checked={draft.activeCard} onChange={(v) => set('activeCard', v)}>
              {t('Show the latest ongoing project with a donate button under the slider')}
            </Check>
          </Field>
          {s.campaigns.length > 0 && (
            <Field layout="row" label={t('Donation progress')}>
              <SelectField value={draft.activeCampaign} onValueChange={(v) => set('activeCampaign', Number(v))}>
                <SelectOption value={0}>{t('Automatic (first open donation type with a goal)')}</SelectOption>
                {s.campaigns.map((c) => (
                  <SelectOption key={c.databaseId} value={c.databaseId}>
                    {c.title}
                  </SelectOption>
                ))}
              </SelectField>
            </Field>
          )}
        </>
      )}
    </Section>
  );
}

export function SignInCard({ s, draft, set, t, image, canPick, onPick, onRemove }: CardProps & { image: string | null; canPick: boolean; onPick: () => void; onRemove: () => void }) {
  return (
    <Section id="flx-auth" title={t('Sign-in window')} lead={t('The window that opens from “Log in” and My account in the header, without leaving the page.')}>
      <Field layout="row" group label={t('Layout')}>
        <Choices
          name="authStyle"
          value={draft.authStyle}
          onChange={(v) => set('authStyle', v)}
          options={[
            { value: 'CARD', label: t('Card: heading, Google button and the form in one column') },
            { value: 'SPLIT', label: t('Picture panel: a photo with a short text on the left, the form on the right'), note: t('On phones the picture becomes a short strip above the form.') },
          ]}
        />
      </Field>
      {draft.authStyle === 'CARD' && (
        <Field layout="row" group label={t('Logo')}>
          <Check checked={draft.authLogo} onChange={(v) => set('authLogo', v)}>
            {t('Show the header logo at the top of the window')}
          </Check>
        </Field>
      )}
      <Field layout="row" label={t('Heading')}>
        <Input value={draft.authTitle} placeholder={s.authTitleDefault} onChange={(e) => set('authTitle', e.target.value)} />
      </Field>
      <Field layout="row" label={t('Text under the heading')} help={t('Optional. Flux Lang can hold these texts per language.')}>
        <Input value={draft.authText} onChange={(e) => set('authText', e.target.value)} />
      </Field>
      {draft.authStyle === 'SPLIT' && (
        <>
          <Field layout="row" group label={t('Picture')} help={t('Use a large, sharp photo (at least 1200 px wide); it is cropped to fill the panel.')}>
            {image ? <img className="flxt-auth-img" src={image} alt="" /> : <p className="flxt-none">{t('No picture: the panel shows the site colour.')}</p>}
            <div className="flxt-row">
              <Button type="button" variant="outline" disabled={!canPick} onClick={onPick}>
                <ImagePlus aria-hidden="true" />
                {draft.authImage ? t('Change picture') : t('Choose picture')}
              </Button>
              {draft.authImage > 0 && (
                <Button type="button" variant="ghost" onClick={onRemove}>
                  {t('Remove')}
                </Button>
              )}
            </div>
          </Field>
          <Field layout="row" label={t('Label on the picture')}>
            <Input value={draft.authBadge} onChange={(e) => set('authBadge', e.target.value)} />
          </Field>
          <Field layout="row" label={t('Title on the picture')}>
            <Input value={draft.authPanelTitle} onChange={(e) => set('authPanelTitle', e.target.value)} />
          </Field>
          <Field layout="row" label={t('Text on the picture')} help={t('Empty fields are not shown.')}>
            <Textarea rows={2} value={draft.authPanelText} onChange={(e) => set('authPanelText', e.target.value)} />
          </Field>
        </>
      )}
    </Section>
  );
}

export function CookieCard({ s, draft, set, t, pages }: CardProps & { pages: NonNullable<FlxThemeSettingsQuery['pages']>['nodes'] }) {
  return (
    <Section title={t('Cookie banner')}>
      <Field layout="row" group label={t('Status')}>
        <Check checked={draft.cookieEnabled} onChange={(v) => set('cookieEnabled', v)}>
          {t('Show the cookie banner on the first visit')}
        </Check>
      </Field>
      <Field layout="row" label={t('Title')}>
        <Input value={draft.cookieTitle} onChange={(e) => set('cookieTitle', e.target.value)} />
      </Field>
      <Field layout="row" label={t('Text')}>
        <Textarea rows={3} value={draft.cookieText} onChange={(e) => set('cookieText', e.target.value)} />
      </Field>
      <Field layout="row" group label={t('Buttons')} help={t('Accept · Reject · Policy link texts.')}>
        <div className="flxt-three">
          <Input aria-label={t('Accept button')} value={draft.cookieAccept} onChange={(e) => set('cookieAccept', e.target.value)} />
          <Input aria-label={t('Reject button')} value={draft.cookieReject} onChange={(e) => set('cookieReject', e.target.value)} />
          <Input aria-label={t('Policy link')} value={draft.cookieMore} onChange={(e) => set('cookieMore', e.target.value)} />
        </div>
      </Field>
      <Field layout="row" label={t('Cookie policy page')}>
        <SelectField value={draft.cookiePage} onValueChange={(v) => set('cookiePage', Number(v))}>
          <SelectOption value={0}>{t('Automatic (%s)', '/cerez-politikasi/')}</SelectOption>
          {draft.cookiePage > 0 && !pages.some((p) => p.databaseId === draft.cookiePage) && <SelectOption value={draft.cookiePage}>{'#' + draft.cookiePage}</SelectOption>}
          {pages.map((p) => (
            <SelectOption key={p.databaseId} value={p.databaseId}>
              {p.title || '#' + p.databaseId}
            </SelectOption>
          ))}
        </SelectField>
      </Field>
      <Field layout="row" group label={t('Layout')}>
        <Choices
          name="cookiePosition"
          value={draft.cookiePosition}
          onChange={(v) => set('cookiePosition', v)}
          options={[
            { value: 'CARD', label: t('Card at the bottom left') },
            { value: 'BAR', label: t('Full-width bar at the bottom') },
          ]}
        />
      </Field>
      <Field layout="row" group label={t('Reset consents')}>
        <Check checked={draft.cookieReset} note={t('(when the policy changes; the current version is %s)', s.cookieRevision)} onChange={(v) => set('cookieReset', v)}>
          {t('Show the banner to everyone again after saving')}
        </Check>
      </Field>
    </Section>
  );
}

export function AnalyticsCard({ s, draft, set, errors, t }: CardProps) {
  return (
    <Section
      title={t('Google Analytics and consent code')}
      lead={t('The items below load only after the visitor says “%s” (Google Consent Mode v2 default: denied). With the banner off they load directly.', draft.cookieAccept)}
    >
      <Field layout="row" label={t('GA4 measurement ID')} error={errors.ga4Id} help={t('Google Analytics › Admin › Data streams › Measurement ID.')}>
        <Input className="flxt-code" placeholder="G-XXXXXXXXXX" value={draft.ga4Id} onChange={(e) => set('ga4Id', e.target.value)} />
      </Field>
      <Field layout="row" group label={t('Loading')}>
        <Choices
          name="gaMode"
          value={draft.gaMode}
          onChange={(v) => set('gaMode', v)}
          options={[
            { value: 'CONSENT', label: t('Google tag in the head of every page, cookie-free until consent (Google Consent Mode v2, recommended; Google’s tag test sees it)') },
            { value: 'AFTER', label: t('Load the tag only after “Accept” (Google’s tag test cannot find it)') },
          ]}
        />
      </Field>
      <Field layout="row" label={t('Extra code')} error={errors.consentScripts} help={t('Added to the page after consent.')}>
        <Textarea
          rows={6}
          className="flxt-code"
          spellCheck={false}
          disabled={!s.canEditScripts}
          placeholder="<script>...</script> (Meta Pixel, Hotjar, GTM …)"
          value={draft.consentScripts ?? ''}
          onChange={(e) => set('consentScripts', e.target.value)}
        />
      </Field>
    </Section>
  );
}

export function BankCard({ s, draft, set, errors, t }: CardProps) {
  return (
    <Section
      title={t('Bank account (transfer/EFT)')}
      lead={
        <>
          {t('Fallback account: the IBAN is read from WooCommerce › Settings › Payments › Transfer (donation) first, then from Direct bank transfer; if both are empty this account is used (donation page, checkout page, Call Center).')}
          {s.bankInUse && <strong> {t('In use now: %s', s.bankInUse)}</strong>}
        </>
      }
    >
      <Field layout="row" label={t('Account holder')}>
        <Input value={draft.bankHolder} onChange={(e) => set('bankHolder', e.target.value)} />
      </Field>
      <Field layout="row" label={t('TRY IBAN')} error={errors.bankIban}>
        <Input className="flxt-code" value={iban(draft.bankIban)} onChange={(e) => set('bankIban', e.target.value)} />
      </Field>
    </Section>
  );
}

interface PayLogosProps {
  logos: LogoDraft;
  builtin: Logo[];
  /** The list "Back to automatic" returns to. */
  automatic: Logo[];
  onChange: (next: LogoDraft) => void;
  /** Opens the media library; not there in the app. */
  onUpload?: () => void;
  t: Translate;
}

export function PayLogosCard({ logos, builtin, automatic, onChange, onUpload, t }: PayLogosProps) {
  const own = (list: Logo[]) => onChange({ automatic: false, list });
  const moveLeft = (i: number) => {
    const list = [...logos.list];
    list.splice(i - 1, 0, ...list.splice(i, 1));
    own(list);
  };
  return (
    <Section
      id="flx-odeme-logolari"
      title={t('Payment logos')}
      lead={t('Logos that virtual POS providers (iyzico, EsnekPOS, etc.) want on the site. Shown in the footer; add them anywhere else with the [flx_odeme_logolari] shortcode.')}
    >
      <div className="flxt-logos" aria-live="polite">
        {logos.list.length === 0 && <span className="flxt-logos-empty">{t('No logos: the footer shows no payment logos.')}</span>}
        {logos.list.map((l, i) => (
          <span key={l.key} className={'flxt-logo' + (l.chip ? ' is-chip' : '')}>
            <img src={l.url} alt={l.label} title={l.label} />
            {i > 0 && (
              <Button type="button" variant="ghost" size="icon-xs" aria-label={t('Move left') + ': ' + l.label} onClick={() => moveLeft(i)}>
                <ChevronLeft aria-hidden="true" />
              </Button>
            )}
            <Button type="button" variant="ghost" size="icon-xs" aria-label={t('Remove') + ': ' + l.label} onClick={() => own(logos.list.filter((x) => x.key !== l.key))}>
              <X aria-hidden="true" />
            </Button>
          </span>
        ))}
      </div>
      <div className="flxt-row">
        {onUpload && (
          <Button type="button" variant="outline" onClick={onUpload}>
            <ImagePlus aria-hidden="true" />
            {t('Upload logo')}
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="outline">
              {t('Add a built-in logo…')}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" aria-label={t('Built-in logo')}>
            {builtin.map((b) => (
              <DropdownMenuItem key={b.key} disabled={logos.list.some((x) => x.key === b.key)} onSelect={() => own([...logos.list, b])}>
                {b.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <Check checked={logos.automatic} onChange={(on) => onChange(on ? { automatic: true, list: automatic } : { ...logos, automatic: false })}>
          {t('Back to automatic')}
        </Check>
      </div>
      <p className="flxt-none">
        {logos.automatic
          ? t('Automatic now: the iyzico band and the logos of enabled virtual POS plugins. Once you add or remove a logo, the list is your own choice.')
          : t('Hand-picked list. "Back to automatic" returns to the iyzico band and the logos of enabled virtual POS plugins.')}{' '}
        {t('SVG or transparent PNG is best; colored logos are shown in a white box on a dark footer.')}
      </p>
    </Section>
  );
}

export function MigrateCard({ sources, busy, onMigrate, t }: { sources: FlxThemeMigrationSourcesQuery['flxThemeMigrationSources']; busy: boolean; onMigrate: (stylesheet: string) => void; t: Translate }) {
  if (!sources.length) return null;
  return (
    <Section
      title={t('Migrate from the previous theme')}
      lead={t("Copies the previous theme's settings (logo, menus, additional CSS) and the templates, parts and styles you saved in the Site Editor to this theme. The previous theme is left untouched; records with the same name in this theme are not overwritten.")}
    >
      <div className="flxt-row">
        {sources.map((m) => (
          <Button key={m.stylesheet} type="button" variant="outline" disabled={busy} onClick={() => onMigrate(m.stylesheet)}>
            {m.lastRun ? t('Migrate from %1$s again (last: %2$s)', m.stylesheet, m.lastRun.label) : t('Migrate from %s', m.stylesheet)}
          </Button>
        ))}
      </div>
    </Section>
  );
}
