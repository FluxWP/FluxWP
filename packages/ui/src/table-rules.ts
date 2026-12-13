export type Operator = 'is' | 'not' | 'any' | 'none' | 'empty' | 'filled' | 'contains' | 'min' | 'max';
export type FilterField = {
  id: string;
  label: string;
  type: 'option' | 'text' | 'number';
  options?: readonly { value: string; label: string }[];
};
export type Rule = { field: string; op: Operator; values: string[]; negate?: boolean };
export type RuleGroup = { join: 'and' | 'or'; items: (Rule | RuleGroup)[]; negate?: boolean };
export type TableField<Row> = FilterField & { read: (row: Row) => string | number | null | undefined };
export const emptyGroup = (): RuleGroup => ({ join: 'and', items: [] });
export const operators = (field: FilterField): Operator[] => {
  const ops: Operator[] = field.type === 'option' ? ['is', 'not', 'any', 'none']
    : field.type === 'number' ? ['min', 'max', 'is', 'not'] : ['contains', 'is', 'not'];
  return [...ops, 'empty', 'filled'];
};
export const valueFree = (op: Operator) => op === 'empty' || op === 'filled';
export const newRule = (field: FilterField): Rule => ({ field: field.id, op: operators(field)[0]!, values: [] });
export const complete = (r: Rule) => valueFree(r.op) || r.values.some(v => v.trim() !== '');
export const ruleCount = (node: Rule | RuleGroup): number => 'items' in node
  ? node.items.reduce((n, item) => n + ruleCount(item), 0) : Number(complete(node));

export function textKey(s: string, locale: string) {
  return s.toLocaleLowerCase(locale.replace('_', '-')).normalize('NFD').replace(/\p{M}/gu, '').replace(/ı/g, 'i');
}

/** Compile once per filter change. Incomplete rows are ignored, also inside OR and negated groups.
 * Use on complete collections only. Server-paged lists should translate the tree on the server. */
export function tablePredicate<Row>(fields: readonly TableField<Row>[], group: RuleGroup, locale: string) {
  type Test = (row: Row) => boolean;
  function compile(node: RuleGroup | Rule): Test | null {
    let test: Test;
    if ('items' in node) {
      const tests = node.items.map(compile).filter((fn): fn is Test => !!fn);
      if (!tests.length) return null;
      test = node.join === 'and' ? row => tests.every(fn => fn(row)) : row => tests.some(fn => fn(row));
    } else {
      const field = fields.find(f => f.id === node.field);
      if (!field || !complete(node) || !operators(field).includes(node.op)) return null;
      const key = (s: string) => field.type === 'text' ? textKey(s.trim(), locale) : s;
      const options = new Set(node.values.map(key));
      const value = key(node.values[0] ?? '');
      test = row => {
        const actual = key(String(field.read(row) ?? ''));
        switch (node.op) {
          case 'empty': return !actual;
          case 'filled': return !!actual;
          case 'contains': return actual.includes(value);
          case 'min': return !!actual && Number(actual) >= Number(value);
          case 'max': return !!actual && Number(actual) <= Number(value);
          case 'none': return !options.has(actual);
          case 'any': return options.has(actual);
          case 'not': return actual !== value;
          case 'is': return actual === value;
        }
      };
    }
    return node.negate ? row => !test(row) : test;
  }
  return compile(group) ?? (() => true);
}
