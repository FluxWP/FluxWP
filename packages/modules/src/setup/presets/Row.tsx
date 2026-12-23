// One change of the preview: what it is, the value now and after applying, and whether it is taken along.
import { useState } from 'react';
import type { FlxSetupPresetStatus } from '@fluxwp/graphql/types';
import { Check } from '@fluxwp/ui';
import { Badge, Button, type BadgeProps } from '@fluxwp/ui/reui';
import { ArrowRight, ChevronDown, TriangleAlert } from 'lucide-react';
import type { Translate } from '../i18n';
import { Value, type PreviewRow } from './Value';

/** Kept values: written only when someone asks for each of them. */
export const isProtected = (r: PreviewRow) => r.status === 'MANUAL' || r.status === 'KEEP';

export const BADGE: Record<FlxSetupPresetStatus, NonNullable<BadgeProps['variant']>> = { ADD: 'success-light', CHANGE: 'primary-light', MANUAL: 'warning-light', KEEP: 'outline', SAME: 'outline' };
export const statusLabel = (s: FlxSetupPresetStatus, t: Translate): string =>
  s === 'ADD' ? t('Will be added') : s === 'CHANGE' ? t('Will change') : s === 'MANUAL' ? t('Changed manually, skipped') : s === 'KEEP' ? t('Filled, kept') : t('Same');

export interface RowProps {
  isOn: (r: PreviewRow) => boolean;
  setRows: (list: readonly PreviewRow[], on: boolean) => void;
  /** Decided elsewhere on the screen (a page that stays as it is). */
  locked: (r: PreviewRow) => boolean;
  busy: boolean;
  t: Translate;
}

export function Row({ row: r, isOn, setRows, locked, busy, t }: RowProps & { row: PreviewRow }) {
  const [open, setOpen] = useState(false);
  // A new section has nothing to compare with.
  const fresh = !!r.parent && r.status === 'ADD' && r.old.kind === 'EMPTY';
  return (
    <div className="flxkp-item" data-status={r.status} data-part={r.parent ? '' : undefined} data-off={r.status !== 'SAME' && !isOn(r) ? '' : undefined}>
      <div className="flxkp-item__pick">
        {!isProtected(r) && r.status !== 'SAME' && <Check checked={isOn(r)} disabled={busy} aria-label={t('Select %s', r.what)} onChange={(v) => setRows([r], v)} />}
      </div>
      <div className="flxkp-item__what">
        <Button type="button" variant="ghost" size={null} aria-expanded={open} onClick={() => setOpen(!open)}>
          <strong>{r.what}</strong>
          <ChevronDown className={open ? 'flxkp-up' : ''} aria-hidden="true" />
        </Button>
        {r.detail && <span className="flxkp-muted">{r.detail}</span>}
        {r.note && (
          <span className="flxkp-note">
            <TriangleAlert size={14} aria-hidden="true" />
            {r.note}
          </span>
        )}
        {open && <code className="flxkp-target">{r.target}</code>}
      </div>
      <div className="flxkp-item__values" data-new={fresh ? '' : undefined}>
        {!fresh && (
          <>
            <div>
              <span className="flxkp-label">{t('Now')}</span>
              <Value value={r.old} t={t} />
            </div>
            <ArrowRight size={16} aria-hidden="true" />
          </>
        )}
        <div>
          <span className="flxkp-label">{t('New')}</span>
          <Value value={r.new} t={t} />
        </div>
      </div>
      <div className="flxkp-item__status">
        <Badge variant={BADGE[r.status]}>{statusLabel(r.status, t)}</Badge>
        {isProtected(r) && !locked(r) && (
          <Check checked={isOn(r)} disabled={busy} onChange={(v) => setRows([r], v)}>
            {t('Apply anyway')}
          </Check>
        )}
      </div>
    </div>
  );
}
