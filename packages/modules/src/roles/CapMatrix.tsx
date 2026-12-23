// The permission table: every permission (rows, in groups) × every role (columns). Hundreds of rows with a switch per
// role: a row is drawn again only when one of its own switches changes, and the search waits for the typing.
import { memo, useDeferredValue, useMemo, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { Check, Empty } from '@fluxwp/ui';
import { Badge, Button, Card, Input, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fluxwp/ui/reui';
import type { Translate } from './i18n';

export interface Cap {
  key: string;
  label: string;
  /** Always on for every role. */
  locked: boolean;
  broad: boolean;
  pending: boolean;
}
export interface CapGroup {
  key: string;
  label: string;
  plugin: string;
  /** The package is not installed. */
  off: boolean;
  caps: Cap[];
}
export interface CapRole {
  key: string;
  label: string;
  isAdministrator: boolean;
  userCount: number;
}
type Toggle = (role: string, keys: readonly string[], on: boolean) => void;

interface Props {
  t: Translate;
  people: (n: number) => string;
  cols: CapRole[];
  groups: CapGroup[];
  granted: Record<string, ReadonlySet<string>>;
  onToggle: Toggle;
}

export function CapMatrix({ t, people, cols, groups, granted, onToggle }: Props) {
  const [typed, setTyped] = useState('');
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const needle = useDeferredValue(typed).toLowerCase().trim();
  const shown = useMemo(
    () => (needle ? groups.map((g) => ({ ...g, caps: g.caps.filter((c) => (c.key + ' ' + c.label).toLowerCase().includes(needle)) })).filter((g) => g.caps.length > 0) : groups),
    [groups, needle],
  );
  const flip = (key: string) =>
    setClosed((old) => {
      const next = new Set(old);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  return (
    <Card className="flxr-matrix">
      <div className="flxr-matrix__search">
        <Search aria-hidden="true" />
        <Input type="search" placeholder={t('Search permissions…')} aria-label={t('Search permissions…')} value={typed} onChange={(e) => setTyped(e.currentTarget.value)} />
      </div>
      <div className="flxr-matrix__scroll" tabIndex={0} role="group" aria-label={t('Roles')}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">{t('Permission')}</TableHead>
              {cols.map((r) => (
                <TableHead key={r.key} scope="col" className="flxr-matrix__role">
                  {r.label}
                  <span className="flxpp-note">{people(r.userCount)}</span>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          {shown.map((g) => {
            const open = !!needle || !closed.has(g.key);
            const free = g.caps.filter((c) => !c.locked).map((c) => c.key);
            return (
              <TableBody key={g.key}>
                <TableRow className="flxr-matrix__group">
                  <TableHead scope="rowgroup">
                    <Button type="button" variant="ghost" size={null} aria-expanded={open} disabled={!!needle} onClick={() => flip(g.key)}>
                      <ChevronDown aria-hidden="true" />
                      {g.label}
                    </Button>{' '}
                    {g.off && g.plugin && <Badge variant="outline">{t('%s is not installed', g.plugin)}</Badge>}
                  </TableHead>
                  {cols.map((r) => {
                    const on = r.isAdministrator ? free.length : free.filter((k) => granted[r.key]?.has(k)).length;
                    return (
                      <TableCell key={r.key} className="flxr-matrix__role">
                        {free.length > 0 && (
                          <Check
                            checked={on === free.length}
                            indeterminate={on > 0 && on < free.length}
                            disabled={r.isAdministrator}
                            aria-label={r.label + ': ' + g.label}
                            onChange={(v) => onToggle(r.key, free, v)}
                          />
                        )}
                      </TableCell>
                    );
                  })}
                </TableRow>
                {open && g.caps.map((c) => <CapRow key={c.key} t={t} cap={c} plugin={g.plugin} cols={cols} on={cols.map((r) => (r.isAdministrator || granted[r.key]?.has(c.key) ? '1' : '0')).join('')} onToggle={onToggle} />)}
              </TableBody>
            );
          })}
        </Table>
        {!shown.length && <Empty title={t('No permission matches.')} />}
      </div>
    </Card>
  );
}

/** `on`: one character per column, so an unchanged row is skipped. */
const CapRow = memo(function CapRow({ t, cap, plugin, cols, on, onToggle }: { t: Translate; cap: Cap; plugin: string; cols: CapRole[]; on: string; onToggle: Toggle }) {
  return (
    <TableRow>
      <TableHead scope="row">
        <span className="flxpp-row">
          {cap.label}
          {cap.pending && (
            <Badge variant="warning-light" title={t('The setting is saved; it takes effect once the plugin is updated to a version that enforces this permission.')}>
              {t('Waiting for %s update', plugin)}
            </Badge>
          )}
          {cap.broad && <Badge variant="destructive-light">{t('broad access')}</Badge>}
        </span>
        <span className="flxpp-note flxpp-mono">{cap.key}</span>
      </TableHead>
      {cols.map((r, i) => (
        <TableCell key={r.key} className="flxr-matrix__role">
          <Check switch checked={on[i] === '1'} disabled={r.isAdministrator || cap.locked} aria-label={r.label + ': ' + cap.label} onChange={(v) => onToggle(r.key, [cap.key], v)} />
        </TableCell>
      ))}
    </TableRow>
  );
});
