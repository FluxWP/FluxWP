// Wizard steps before the look: introduction with the consents, the first choice and one step per package group.
import { useState, type ReactNode } from 'react';
import { Check } from '@fluxwp/ui';
import { Alert, AlertDescription, Badge, Button } from '@fluxwp/ui/reui';
import { ArrowRight, Check as Tick, TriangleAlert } from 'lucide-react';
import { useSetup } from '../shared';
import { cardOn, coreCards, groupPackages, iconOf, toggleCard, type WizardCard, type WizardData, type WizardPackage } from './model';

/** Step heading; it takes the focus when the step opens. */
export function Head({ kicker, title, lead, children }: { kicker?: string; title: string; lead: string; children?: ReactNode }) {
  return (
    <div className="flxkw-head">
      <div>
        {kicker && <p className="flxkw-kicker">{kicker}</p>}
        <h1 tabIndex={-1}>{title}</h1>
        <p className="flxkw-lead">{lead}</p>
      </div>
      {children}
    </div>
  );
}

/** Image from the update server; when it does not open, the icon of the package (or of FluxWP Panel) takes its place. */
export function Picture({ src, icon, fallback, art }: { src: string; icon: string; fallback: string; art?: boolean }) {
  const [broken, setBroken] = useState(false);
  return (
    <span className={'flxkw-shot' + (src && !broken ? (art ? ' is-art' : '') : ' is-icon')}>
      {src && !broken ? <img src={src} alt="" loading="lazy" onError={() => setBroken(true)} /> : <Icon src={icon} fallback={fallback} />}
    </span>
  );
}

export function Icon({ src, fallback }: { src: string; fallback: string }) {
  const [broken, setBroken] = useState(false);
  return <img className="flxkw-icon" src={broken || !src ? fallback : src} alt="" onError={() => setBroken(true)} />;
}

/** A sentence with links in the place of %1$s, %2$s… */
function Sentence({ text, parts }: { text: string; parts: ReactNode[] }) {
  return (
    <>
      {text.split(/(%\d\$s)/).map((x, i) => {
        const m = /^%(\d)\$s$/.exec(x);
        return <span key={i}>{m ? parts[Number(m[1]) - 1] : x}</span>;
      })}
    </>
  );
}

interface IntroProps {
  d: WizardData;
  usage: boolean;
  setUsage: (on: boolean) => void;
  onStart: () => Promise<void>;
  onSkip: () => void;
}

export function Intro({ d, usage, setUsage, onStart, onSkip }: IntroProps) {
  const { t } = useSetup();
  const [terms, setTerms] = useState(d.termsAccepted);
  const [busy, setBusy] = useState(false);
  const legal = (url: string, label: string) =>
    url ? (
      <a key={label} href={url} target="_blank" rel="noopener">
        {label}
      </a>
    ) : (
      label
    );
  const mosaic = [...d.packages.slice(0, 15).map((p) => p.slug), ...(d.hasTheme ? ['fluxwp'] : [])];
  return (
    <div className="flxkw-intro">
      <div>
        <Head kicker="FluxWP Panel" title={t('Welcome to FluxWP')} lead={t("Let's set up your site in three steps. Pick the plugins, choose the look, and FluxWP Panel installs the rest.")} />
        {d.offline && (
          <Alert variant="warning" role="status">
            <TriangleAlert />
            <AlertDescription>
              {t('Could not reach the update server; the package list is empty. Check the server under FluxWP Panel › Settings. The theme and preset can still be applied.')}
              {d.connectionError && ' (' + d.connectionError + ')'}
            </AlertDescription>
          </Alert>
        )}
        <dl className="flxkw-facts">
          {d.packages.length > 0 && (
            <div>
              <dt>{t('%d plugins', d.packages.length)}</dt>
              <dd>{t('Donations, forms, WhatsApp, e-mail, SEO and backups work from one admin.')}</dd>
            </div>
          )}
          <div>
            <dt>{t('Updates')}</dt>
            <dd>{t("New versions appear on WordPress's Updates screen.")}</dd>
          </div>
          <div>
            <dt>{t('Change later')}</dt>
            <dd>{t('You can change the preset and colour later under Appearance › Theme settings.')}</dd>
          </div>
        </dl>
        <div className="flxkw-consent">
          <Check checked={terms} onChange={setTerms}>
            <Sentence
              text={t('I accept the %1$s and %2$s; I have read the %3$s.', '%1$s', '%2$s', '%3$s')}
              parts={[legal(d.legal.terms, t('Terms of Use')), legal(d.legal.privacy, t('Privacy Policy')), legal(d.legal.kvkk, t('KVKK Privacy Notice'))]}
            />
          </Check>
          <Check
            checked={usage}
            onChange={setUsage}
            note={t(
              'Optional. WordPress and PHP version, language and time zone, plus anonymous version and error data for FluxWP plugins. The site address and country are always recorded for updates (IPs are not stored). Updates work when this is off; change it under FluxWP Panel › Settings.',
            )}
          >
            {t('Help us improve FluxWP (send usage data)')}
          </Check>
        </div>
        <div className="flxkw-acts">
          <Button
            type="button"
            size="lg"
            disabled={!terms || busy}
            title={terms ? undefined : t('Accept the terms to continue.')}
            onClick={() => {
              setBusy(true);
              void onStart();
            }}
          >
            {t('Get started')}
            <ArrowRight />
          </Button>
          <Button type="button" size="lg" variant="outline" disabled={busy} onClick={onSkip}>
            {t("I'll set it up myself")}
          </Button>
          <small>{terms ? t('About 3 minutes') : t('Accept the terms to continue.')}</small>
        </div>
      </div>
      {mosaic.length > 1 && (
        <div className="flxkw-mosaic" aria-hidden="true">
          {mosaic.map((s) => (
            <span key={s}>
              <Icon src={iconOf(d, s)} fallback={d.setupIcon} />
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function Card({ on, big, badge, picture, icon, name, desc, onClick }: { on: boolean; big?: boolean; badge: string; picture: ReactNode; icon: ReactNode; name: string; desc: string; onClick: () => void }) {
  return (
    <Button type="button" variant={null} size={null} className={'flxkw-card' + (big ? ' is-big' : '')} aria-pressed={on} onClick={onClick}>
      {picture}
      {badge && (
        <Badge variant="secondary" className="flxkw-card__badge">
          {badge}
        </Badge>
      )}
      <span className="flxkw-card__tick" aria-hidden="true">
        <Tick />
      </span>
      <span className="flxkw-card__body">
        {icon}
        <span>
          <strong>{name}</strong>
          <span>{desc}</span>
        </span>
      </span>
    </Button>
  );
}

interface PickProps {
  d: WizardData;
  picked: ReadonlySet<string>;
  onPick: (picked: Set<string>) => void;
}

export function Base({ d, picked, onPick, onNone }: PickProps & { onNone: (picked: Set<string>) => void }) {
  const { t } = useSetup();
  const cards = coreCards(d);
  const packages = (c: WizardCard) => d.packages.filter((p) => c.slugs.includes(p.slug));
  return (
    <div className="flxkw-step is-centered">
      <Head kicker={t('Essentials')} title={t('What should we start with?')} lead={t('The admin theme and the kind of site: a store or a nonprofit. Pick one kind; you can install the other later.')} />
      <div className="flxkw-grid is-big">
        {cards.map((c) => {
          const main = packages(c)[0];
          const icon = iconOf(d, main?.slug ?? '');
          return (
            <Card
              key={c.key}
              big
              on={cardOn(d, picked, c)}
              badge={packages(c).every((p) => p.active) ? t('Installed') : t('Recommended')}
              picture={<Picture src={c.art || (main?.thumb ?? '')} icon={icon} fallback={d.setupIcon} art={/\.svg(\?|$)/.test(c.art)} />}
              icon={<Icon src={icon} fallback={d.setupIcon} />}
              name={c.name}
              desc={c.desc}
              onClick={() => onPick(toggleCard(d, picked, c))}
            />
          );
        })}
      </div>
      <Button
        type="button"
        variant="ghost"
        onClick={() => {
          const rest = new Set(picked);
          cards.forEach((c) => c.slugs.forEach((s) => rest.delete(s)));
          onNone(rest);
        }}
      >
        {t('Continue without these')}
      </Button>
    </div>
  );
}

export function Group({ d, group, place, picked, onPick }: PickProps & { group: WizardData['groups'][number]; place: [number, number] }) {
  const { t } = useSetup();
  const items = groupPackages(d, group.key);
  const all = items.every((p) => picked.has(p.slug));
  const set = (list: readonly WizardPackage[], on: boolean) => {
    const next = new Set(picked);
    for (const p of list) next[on ? 'add' : 'delete'](p.slug);
    onPick(next);
  };
  return (
    <div className="flxkw-step">
      <Head kicker={t('Plugins · %1$s of %2$s', ...place)} title={group.name} lead={group.lead}>
        <Button type="button" variant="outline" onClick={() => set(items, !all)}>
          {all ? t('Clear selection') : t('Select all')}
        </Button>
      </Head>
      <div className="flxkw-grid">
        {items.map((p) => (
          <Card
            key={p.slug}
            on={picked.has(p.slug)}
            badge={p.active ? t('Installed') : ''}
            picture={<Picture src={p.thumb} icon={iconOf(d, p.slug)} fallback={d.setupIcon} />}
            icon={<Icon src={iconOf(d, p.slug)} fallback={d.setupIcon} />}
            name={p.name}
            desc={p.desc}
            onClick={() => set([p], !picked.has(p.slug))}
          />
        ))}
      </div>
    </div>
  );
}
