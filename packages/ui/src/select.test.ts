import { describe, expect, it } from 'vitest';
import { foldText, selectRows, type SelectOption } from './Select';

const opts: SelectOption[] = [
  { value: '0|', label: 'Tüm türler' },
  { value: '1|', label: 'Tüm seçenekler', group: 'Küçükbaş Kurban' },
  { value: '1|adak', label: 'Adak', group: 'Küçükbaş Kurban' },
  { value: '2|', label: 'Tüm seçenekler', group: 'Büyükbaş Kurban' },
  { value: '1|sifa', label: 'Şifa', group: 'Küçükbaş Kurban' },
];

describe('foldText', () => {
  it('ignores case and Turkish diacritics', () => {
    expect(foldText('Küçükbaş ŞİFA ılık')).toBe('kucukbas sifa ilik');
  });
});

describe('selectRows', () => {
  it('collects a group in one place with its header', () => {
    const rows = selectRows(opts, '');
    expect(rows.map((r) => (r.kind === 'group' ? '#' + r.label : r.o.value))).toEqual(['0|', '#Küçükbaş Kurban', '1|', '1|adak', '1|sifa', '#Büyükbaş Kurban', '2|']);
    expect(rows.filter((r) => r.kind === 'opt').map((r) => (r.kind === 'opt' ? r.i : -1))).toEqual([0, 1, 2, 3, 4]);
  });
  it('matches option and group words without diacritics', () => {
    const rows = selectRows(opts, 'kucukbas sifa');
    expect(rows.map((r) => (r.kind === 'group' ? '#' + r.label : r.o.value))).toEqual(['#Küçükbaş Kurban', '1|sifa']);
  });
  it('shows a whole group when the group name matches', () => {
    expect(selectRows(opts, 'büyükbaş').filter((r) => r.kind === 'opt')).toHaveLength(1);
    expect(selectRows(opts, 'küçükbaş').filter((r) => r.kind === 'opt')).toHaveLength(3);
  });
  it('returns nothing for no match', () => {
    expect(selectRows(opts, 'zzz')).toEqual([]);
  });
});
