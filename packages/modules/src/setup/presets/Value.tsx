// A value of the preview: text, on / off, a colour, a palette, a picture or a structured value.
import { useState } from 'react';
import type { FlxSetupPresetPreviewQuery } from '@fluxwp/graphql/types';
import { Badge, Button } from '@fluxwp/ui/reui';
import type { Translate } from '../i18n';

export type PreviewRow = FlxSetupPresetPreviewQuery['flxSetupPresetPreview']['groups'][number]['rows'][number];
export type PreviewValue = PreviewRow['new'];

export function Swatch({ color, name }: { color: string; name?: string }) {
  return <span className="flxkp-swatch" style={{ backgroundColor: color }} title={name ? name + ' · ' + color : color} aria-hidden="true" />;
}

const isLong = (v: PreviewValue) => v.text.length > 180 || v.text.split('\n').length > 3;

export function Value({ value: v, t }: { value: PreviewValue; t: Translate }) {
  const [open, setOpen] = useState(false);
  if (v.kind === 'EMPTY') return <span className="flxkp-empty">{t('Empty')}</span>;
  if (v.kind === 'BOOL') return <Badge variant="outline">{v.text}</Badge>;
  if (v.kind === 'COLOR')
    return (
      <span className="flxkp-color">
        <Swatch color={v.text} />
        <code>{v.text}</code>
      </span>
    );
  if (v.kind === 'IMAGE')
    return (
      <span className="flxkp-image">
        <img src={v.image} alt="" loading="lazy" />
        <span>{v.text}</span>
      </span>
    );
  const long = isLong(v);
  return (
    <div className="flxkp-value">
      {v.kind === 'COLORS' && (
        <span className="flxkp-palette" role="img" aria-label={v.colors.map((c) => c.name + ' ' + c.value).join(', ')}>
          {v.colors.map((c, i) => (
            <Swatch key={c.name + i} color={c.value} name={c.name} />
          ))}
        </span>
      )}
      {v.image && <img className="flxkp-cover" src={v.image} alt="" loading="lazy" />}
      {v.text && (v.kind === 'COLORS' ? open : true) && <div className={'flxkp-text' + (v.kind === 'TEXT' ? '' : ' is-code') + (long && !open ? ' is-cut' : '')}>{v.text}</div>}
      {(long || (v.kind === 'COLORS' && v.text)) && (
        <Button type="button" variant="link" size="xs" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? t('Show less') : t('Show all')}
        </Button>
      )}
      {open && v.truncated && <small className="flxkp-muted">{t('The rest is too long to show here.')}</small>}
    </div>
  );
}
