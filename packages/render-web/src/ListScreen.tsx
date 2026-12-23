// List: rows under 1100px, table + master-detail at ≥1100 when the manifest has columns.
// Virtualized with @tanstack/react-virtual. Selection, right-click and bulk run the runtime actions.
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import type { ListScreen as ListScreenModel, Manifest } from '@fluxwp/manifest';
import { useListController, useRenderer, type RowView } from '@fluxwp/runtime';
import type { Route } from '@fluxwp/runtime';
import { Avatar, Check } from '@fluxwp/ui';
import { Alert, AlertDescription, Button, DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuTrigger, Input } from '@fluxwp/ui/reui';
import { ActionButton, ActionItems, HeadActions } from './actions';
import { Blank, Waiting } from './blank';
import { ManifestScreen } from './ManifestScreen';
import { Choice } from './ui';
import { TABLE_MIN, useMinWidth } from './width';

export function ListScreen({ manifest, screen, params }: { manifest: Manifest; screen: ListScreenModel; params: Record<string, string> }) {
  const c = useListController(manifest, screen, params);
  const { t } = useRenderer();
  const wide = useMinWidth(TABLE_MIN);
  const table = wide && (screen.columns?.length ?? 0) > 0;
  const [selected, setSelected] = useState<string[]>([]);
  const [detail, setDetail] = useState<Extract<Route, { kind: 'manifest' }> | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; row: RowView; from: HTMLElement } | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const rows = c.rows;
  const virt = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => (table ? 44 : 68),
    overscan: 8,
  });

  const last = virt.getVirtualItems().at(-1)?.index ?? 0;
  const loadMore = c.loadMore;
  useEffect(() => {
    if (rows.length > 0 && last >= rows.length - 4) void loadMore();
  }, [last, rows.length, loadMore]);

  const open = (row: RowView) => {
    const route = c.routeFor(row);
    if (wide && route?.kind === 'manifest' && !(route.module === manifest.id && route.screen === (screen as { id?: string }).id)) {
      setDetail(route);
      return;
    }
    c.onPress?.(row);
  };

  const toggle = (key: string) => setSelected((cur) => (cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]));
  const openMenu = (e: MouseEvent<HTMLElement>, row: RowView) => {
    e.preventDefault();
    const from = e.currentTarget.matches('button') ? e.currentTarget : (e.currentTarget.querySelector<HTMLElement>('button') ?? e.currentTarget);
    // The menu key and Shift+F10 come without a place: under the row then.
    const box = from.getBoundingClientRect();
    setMenu({ x: e.clientX || box.left + 12, y: e.clientY || box.bottom, row, from });
  };
  const selectedRows = rows.filter((r) => selected.includes(r.key));

  return (
    <div className={'fx-screen flx-reui' + (detail ? ' split' : '')}>
      <div className="fx-list">
        <header className="fx-head">
          <h1>{c.title}</h1>
          <HeadActions actions={c.headerActions} running={c.running} shown={2} more={t('desktop.more')} onRun={(id) => void c.runAction(id)} />
        </header>
        {(c.search || c.filters.length > 0) && (
          <div className="fx-tools">
            {c.search && <Input type="search" className="fx-search" value={c.search.value} placeholder={c.search.placeholder || t('list.search')} aria-label={c.search.placeholder || t('list.search')} onChange={(e) => c.search?.set(e.target.value)} />}
            {c.filters.map((f) =>
              f.type === 'toggle' ? (
                <Check key={f.param} checked={!!f.value} onChange={(on) => c.setFilter(f.param, on || null)}>{f.label}</Check>
              ) : (
                <Choice key={f.param} className="fx-filter" aria-label={f.label} value={f.value == null ? '' : String(f.value)} onChange={(v) => c.setFilter(f.param, v || null)} options={f.options} empty={f.label} />
              ),
            )}
          </div>
        )}
        {c.stale && <Alert role="status" className="fx-note"><AlertDescription>{t('desktop.offline')}</AlertDescription></Alert>}
        {c.error && !rows.length && <Alert variant="destructive" className="fx-note"><AlertDescription>{t('states.errorTitle')}</AlertDescription></Alert>}
        {selected.length > 0 && c.bulkActions.length > 0 && (
          <div className="fx-bulk">
            <span>{t('desktop.selected', { count: selected.length })}</span>
            {c.bulkActions.map((a) => <ActionButton key={a.id} action={a} onRun={(id) => void Promise.all(selectedRows.map((row) => c.runAction(id, row)))} />)}
            <Button type="button" variant="ghost" onClick={() => setSelected([])}>{t('desktop.clear')}</Button>
          </div>
        )}
        <div className="fx-scroller" ref={scroller}>
          {c.loading && !rows.length && <Waiting />}
          {!c.loading && !rows.length && !c.error && (
            <Blank title={c.empty.searching ? t('list.noResults') : c.empty.title || t('list.empty')} body={c.empty.searching ? undefined : c.empty.body} />
          )}
          {!rows.length ? null : table ? (
            <div className="fx-table" role="table" aria-label={c.title} aria-rowcount={rows.length + 1}>
              <div className="fx-tr head" role="row">
                <span className="fx-td check" role="columnheader" />
                {c.cells(rows[0]!).map((cell) => (
                  <span key={cell.label} role="columnheader" className={'fx-td ' + cell.align} style={cell.width ? { flex: cell.width } : undefined}>{cell.label}</span>
                ))}
              </div>
              <div style={{ height: virt.getTotalSize(), position: 'relative' }}>
              {virt.getVirtualItems().map((v) => {
                const row = rows[v.index];
                if (!row) return null;
                const cells = c.cells(row);
                const opened = c.routeFor(row);
                const on = !!(detail && opened?.kind === 'manifest' && detail.params.id === opened.params.id);
                return (
                  <div
                    key={row.key}
                    role="row"
                    aria-rowindex={v.index + 2}
                    className={'fx-tr' + (on ? ' on' : '') + (row.unread ? ' unread' : '')}
                    style={{ transform: `translateY(${v.start}px)` }}
                    onClick={(e) => {
                      // An empty place of the row opens it too; the box and the button do their own work.
                      if (!(e.target as Element).closest('button, a, label, input')) open(row);
                    }}
                    onContextMenu={(e) => openMenu(e, row)}
                  >
                    <span className="fx-td check" role="cell"><Check checked={selected.includes(row.key)} aria-label={row.title} onChange={() => toggle(row.key)} /></span>
                    {cells.map((cell, n) => (
                      <span key={cell.label} role="cell" className={'fx-td ' + cell.align} style={cell.width ? { flex: cell.width } : undefined}>
                        {n === 0 ? <Button type="button" variant="ghost" size={null} className="fx-open" aria-current={on || undefined} onClick={() => open(row)}>{cell.text || row.title}</Button> : cell.text}
                      </span>
                    ))}
                  </div>
                );
              })}
              </div>
            </div>
          ) : (
            <div style={{ height: virt.getTotalSize(), position: 'relative' }}>
              {virt.getVirtualItems().map((v) => {
                const row = rows[v.index];
                if (!row) return null;
                return (
                  <Button
                    key={row.key}
                    type="button"
                    variant="ghost"
                    size={null}
                    className={'fx-row-item' + (row.unread ? ' unread' : '')}
                    style={{ transform: `translateY(${v.start}px)` }}
                    onClick={() => open(row)}
                    onContextMenu={(e) => openMenu(e, row)}
                  >
                    <Avatar src={row.avatar?.image} name={row.avatar?.text || row.title} size={36} />
                    <span className="fx-grow">
                      <strong>{row.title}</strong>
                      {row.subtitle && <small>{row.subtitle}</small>}
                    </span>
                    <span className="fx-meta">{row.meta}</span>
                  </Button>
                );
              })}
            </div>
          )}
        </div>
        {c.fab && (
          <Button type="button" size="xl" className="fx-fab" onClick={() => void c.runAction(c.fab!.id)}>{c.fab.label}</Button>
        )}
      </div>
      {detail && (
        <aside className="fx-master">
          <ManifestScreen module={detail.module} screen={detail.screen} params={detail.params} />
        </aside>
      )}
      {menu && (
        <DropdownMenu open onOpenChange={(on) => !on && setMenu(null)}>
          <DropdownMenuTrigger asChild><span className="fx-point" style={{ left: menu.x, top: menu.y }} /></DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            sideOffset={0}
            aria-label={t('desktop.rowActions')}
            onCloseAutoFocus={(e) => {
              e.preventDefault();
              menu.from.focus({ preventScroll: true });
            }}
          >
            {c.rowActions(menu.row).length === 0 && <DropdownMenuLabel>{t('palette.empty')}</DropdownMenuLabel>}
            <ActionItems actions={c.rowActions(menu.row)} onRun={(id) => void c.runAction(id, menu.row)} />
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}
