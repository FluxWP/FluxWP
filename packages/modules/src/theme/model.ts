// What the Theme Settings form edits.
import type { FlxThemeSettingsQuery } from '@fluxwp/graphql/types';

export type Settings = FlxThemeSettingsQuery['flxThemeSettings'];
export type Logo = FlxThemeSettingsQuery['flxThemePayLogos']['current'][number];

/** The fields the screen edits (everything else in the settings object is context). */
export const EDITABLE = [
  'visibility',
  'comingSoonTitle',
  'comingSoonText',
  'storeNoticeTitle',
  'storeNoticeText',
  'contactEmail',
  'siteType',
  'pattern',
  'tableHead',
  'newsIntro',
  'darkMode',
  'animations',
  'pagination',
  'activeCard',
  'activeCampaign',
  'cookieEnabled',
  'cookieTitle',
  'cookieText',
  'cookieAccept',
  'cookieReject',
  'cookieMore',
  'cookiePage',
  'cookiePosition',
  'ga4Id',
  'gaMode',
  'consentScripts',
  'bankHolder',
  'bankIban',
  'authStyle',
  'authLogo',
  'authTitle',
  'authText',
  'authImage',
  'authBadge',
  'authPanelTitle',
  'authPanelText',
] as const;
export type EditKey = (typeof EDITABLE)[number];
export type Draft = Pick<Settings, EditKey> & { cookieReset: boolean };

export interface LogoDraft {
  automatic: boolean;
  list: Logo[];
}

export const draftOf = (s: Settings): Draft => ({ ...(Object.fromEntries(EDITABLE.map((k) => [k, s[k]])) as Pick<Settings, EditKey>), cookieReset: false });

/** IBAN in groups of four. */
export const iban = (v: string) => v.replace(/\s+/g, '').replace(/(.{4})/g, '$1 ').trim();

