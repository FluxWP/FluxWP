import { useTranslation } from 'react-i18next';
import { Button } from '@fluxwp/ui/reui';
import { brand, platform } from '@fluxwp/core';

/** Publisher policies belong to the generic FluxWP app, not a user's connected website. */
export function LegalLinks() {
  const { t, i18n } = useTranslation();
  if (brand.slug !== 'flux') return null;
  const base = 'https://fluxwp.com/' + (i18n.language === 'en' ? '' : i18n.language + '/');
  return (
    <nav className="legal-links" aria-label={t('legal.title')}>
      <Button type="button" variant="link" size={null} onClick={() => void platform().openExternal(base + 'privacy/')}>{t('legal.privacy')}</Button>
      <Button type="button" variant="link" size={null} onClick={() => void platform().openExternal(base + 'terms/')}>{t('legal.terms')}</Button>
    </nav>
  );
}
