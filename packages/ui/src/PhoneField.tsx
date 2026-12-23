import type { Ref } from 'react';
import { Button } from './reui/button';
import { Input } from './reui/input';

/**
 * The shared flx-brand phone widget (flx_phone_field): country picker with flags and dial code, live validation,
 * E.164 in the hidden input. phone.js (enqueued by PHP: flx_phone_enqueue()) turns it on; without it the visible
 * input is a plain phone field. Read the number with readPhone().
 */
export function PhoneField({ ref, value = '', label, country, id, placeholder }: { ref?: Ref<HTMLDivElement>; value?: string | undefined; label: string; country: string; id?: string | undefined; placeholder?: string | undefined }) {
  return (
    <div ref={ref} className="flx-ph" data-flx-phone="" data-placeholder={placeholder ? '' : undefined}>
      <Button type="button" variant="ghost" size={null} className="flx-ph__cc" aria-haspopup="listbox" aria-expanded="false" aria-label={country}>
        <span className="flx-ph__flag" aria-hidden="true" />
        <span className="flx-ph__dial" />
        <svg className="flx-ph__chev" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M3 4.5l3 3 3-3" />
        </svg>
      </Button>
      <span className="flx-ph__box">
        <Input type="tel" className="flx-ph__num" id={id} placeholder={placeholder} defaultValue={value} inputMode="tel" autoComplete="tel-national" aria-label={label} maxLength={32} />
        <span className="flx-ph__state" aria-hidden="true" />
      </span>
      <input type="hidden" className="flx-ph__val" defaultValue={value} />
    </div>
  );
}

/** The number in the widget (E.164 when phone.js is on, else what was typed) and whether it was marked invalid. */
export function readPhone(el: HTMLElement | null): { value: string; bad: boolean } {
  if (!el) return { value: '', bad: false };
  const w = (el as HTMLElement & { flxPhone?: { sync?: () => string; valid?: boolean | null } }).flxPhone;
  const num = el.querySelector<HTMLInputElement>('.flx-ph__num')?.value.trim() ?? '';
  if (!w || !num || !el.hasAttribute('data-flx-phone-on')) return { value: num, bad: false };
  const v = w.sync?.() || el.querySelector<HTMLInputElement>('.flx-ph__val')?.value.trim() || num;
  return { value: v, bad: w.valid === false };
}
