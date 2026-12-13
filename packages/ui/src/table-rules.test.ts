import { describe, expect, it } from 'vitest';
import { emptyGroup, ruleCount, tablePredicate, type TableField, type RuleGroup } from './table-rules';
import { tableText } from './table-text';

type Row = { name: string; version?: string; count: number };
const fields: TableField<Row>[] = [
  { id: 'version', type: 'option', label: 'Version', read: r => r.version },
  { id: 'name', type: 'text', label: 'Name', read: r => r.name },
  { id: 'count', type: 'number', label: 'Count', read: r => r.count },
];
const rows: Row[] = [
  { name: 'İstanbul', version: 'a', count: 0 }, { name: 'İzmir', version: 'b', count: 2 }, { name: 'Şile', count: 1 },
];
const filter = (group: RuleGroup) => rows.filter(tablePredicate(fields, group, 'tr_TR')).map(r => r.name);

describe('table rules', () => {
  it('ignores unfinished conditions in OR and negated groups', () => {
    const group: RuleGroup = { join: 'or', items: [
      { ...emptyGroup(), negate: true }, { field: 'version', op: 'any', values: [] },
      { field: 'count', op: 'max', values: ['0'] },
    ] };
    expect(ruleCount(group)).toBe(1);
    expect(filter(group)).toEqual(['İstanbul']);
    expect(filter(emptyGroup())).toHaveLength(3);
  });
  it('applies negated nested groups, empty values and multi-select exclusions', () => {
    const group: RuleGroup = { join: 'and', items: [
      { field: 'version', op: 'none', values: ['x', 'a'] },
      { join: 'or', negate: true, items: [
        { field: 'count', op: 'min', values: ['3'] },
        { field: 'version', op: 'empty', values: [] },
      ] },
    ] };
    expect(ruleCount(group)).toBe(3);
    expect(filter(group)).toEqual(['İzmir']);
  });
  it('searches across Turkish letter forms and ignores removed fields', () => {
    expect(filter({ join: 'and', items: [
      { field: 'name', op: 'contains', values: ['SILE'] }, { field: 'obsolete', op: 'is', values: ['a'] },
    ] })).toEqual(['Şile']);
  });
  it('ships all table labels in each WordPress locale', () => {
    for (const locale of ['ar','de_DE','en_US','es_ES','fr_FR','ja','pt_BR','ru_RU','tr_TR','zh_CN']) {
      const strings = tableText(locale);
      expect(Object.keys(strings)).toEqual(Object.keys(tableText('en')));
      if (locale !== 'en_US') expect(strings).not.toBe(tableText('en'));
    }
  });
});
