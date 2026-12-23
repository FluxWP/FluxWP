// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Button } from './reui';
import { DataTable, type DataTableProps } from './DataTable';

type Row = { id: string; name: string };
type Props = DataTableProps<Row, 'NAME' | 'CITY'>;
const defaults: Props = {
  id: 'people', label: 'Kişiler', locale: 'tr_TR',
  rows: [{ id: '7', name: 'Zeynep' }, { id: '8', name: 'Ahmet' }],
  rowId: (r) => r.id,
  columns: [
    { id: 'name', label: 'Ad', sortKey: 'NAME', render: (row, visible) => row.name + (visible.has('phone') ? '' : '*') },
    { id: 'city', label: 'Şehir', sortKey: 'CITY', render: () => 'İzmir' },
    { id: 'phone', label: 'Telefon', minPreset: 'detailed', render: () => '—' },
  ],
};

let root: Root;
let host: HTMLElement;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  host = document.body.appendChild(document.createElement('section'));
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  localStorage.clear();
  vi.unstubAllGlobals();
});

const render = (props: Partial<Props> = {}) => act(async () => root.render(<DataTable {...defaults} {...props} />));
const find = (selector: string) => host.querySelector<HTMLInputElement>(selector)!;
const click = (el: HTMLElement) => act(async () => el.click());
const choose = async (selector: string, label: string) => {
  await act(async () => {
    find(selector).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
  });
  const option = [...host.querySelectorAll<HTMLElement>('[role=option]')].find(el => el.textContent === label)!;
  await act(async () => {
    option.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  });
};
const button = (text: string) => [...host.querySelectorAll('button')].find((el) => el.textContent === text)!;
const toggle = (label: string) => [...host.querySelectorAll('label')].find((el) => el.textContent === label)?.querySelector('input');

it('matches table tools to the default action size and leaves sort labels unsized', async () => {
  await render({
    header: <Button disabled>Update all</Button>,
    columns: defaults.columns.map(col => ({ ...col, group: 'Details' })),
    columnFilters: { count: 0, clear: vi.fn() },
    sort: { key: 'NAME', direction: 'ASC', onChange: vi.fn() },
  });
  const size = button('Update all').dataset.size;
  expect(size).toBe('default');
  expect(find('.flx-data__view').dataset.size).toBe(size);
  expect(find('.flx-data__columns').dataset.size).toBe(size);
  expect(find('.flx-data__rowtoggle').dataset.size).toBe('icon');
  expect(find('.flx-data__sort').hasAttribute('data-size')).toBe(false);
});

it('keeps the overview opt-in per table and resets it without storing counters', async () => {
  const summary = [{ label: 'Toplam', value: 728 }];
  await render({ summary });
  expect(find('.flx-data__summary')).toBeNull();
  await click(button('Görünüm'));
  await click(toggle('Genel bakış')!);
  expect(find('.flx-data__summary').textContent).toContain('728');
  expect(localStorage.getItem('flx-data-v1:people')).not.toContain('728');
  await render({ id: 'events', summary });
  expect(find('.flx-data__summary')).toBeNull();
  await render({ summary });
  expect(find('.flx-data__summary').textContent).toContain('728');
  await click(button('Görünüm'));
  await click(button('Sıfırla'));
  expect(find('.flx-data__summary')).toBeNull();
});

it('delegates server ordering, paging and mixed selection without sorting or slicing again', async () => {
  const onChange = vi.fn();
  const onSort = vi.fn();
  const onPage = vi.fn();
  await render({
    sort: { key: 'NAME', direction: 'ASC', onChange: onSort },
    selection: { selected: new Set(['7', '1']), label: (r) => r.name, onChange },
    pagination: { total: 12, per: 2, page: 4, onPage },
  });
  expect(host.querySelectorAll('tbody tr')).toHaveLength(2);
  expect(find('tbody td[data-column="name"]').textContent).toBe('Zeynep*');
  expect(find('[aria-sort]').getAttribute('aria-sort')).toBe('ascending');
  await click(button('Şehir'));
  expect(onSort).toHaveBeenCalledWith('CITY');
  await choose('.flx-data__mobile-sort [role=combobox]', 'Şehir');
  expect(onSort).toHaveBeenCalledTimes(2);
  expect(onSort).toHaveBeenLastCalledWith('CITY');
  expect(find('thead input').indeterminate).toBe(true);
  await click(find('thead input'));
  expect(onChange).toHaveBeenCalledWith(new Set(['1', '7', '8']));
  await click(button('Görünüm'));
  await click(button('Sade'));
  expect(onChange).toHaveBeenLastCalledWith(new Set());
  await click(button('Tamam'));
  await click(find('[aria-label="Sonraki sayfa"]'));
  expect(onPage).toHaveBeenCalledWith(5);
});

it('persists the page size selected with the keyboard without changing the view preset', async () => {
  const onPer = vi.fn();
  await render({ pagination: { total: 73, per: 25, page: 1, onPage: vi.fn(), onPer } });
  await choose('.flxa-pages__per [role=combobox]', '50');
  expect(onPer.mock.calls).toEqual([[50]]);
  expect(localStorage.getItem('flxa-per-people')).toBe('50');
  expect(localStorage.getItem('flx-data-v1:people')).toBeNull();
});

it('restores visual choices by id, locks identity, and resets without storing row data', async () => {
  await render();
  await click(button('Görünüm'));
  expect(toggle('Ad')?.disabled).toBe(true);
  await click(button('Detaylı'));
  expect(find('tbody td').textContent).toBe('Zeynep');
  await click(toggle('Şehir')!);
  await click(toggle('Kompakt satırlar')!);
  await click(button('Tamam'));
  expect(localStorage.getItem('flx-data-v1:people')).not.toContain('Zeynep');
  await render({ id: 'another' });
  expect(find('[data-column="phone"]')).toBeNull();
  await render();
  expect(find('.flx-data').dataset.compact).toBe('true');
  expect(find('[data-column="city"]')).toBeNull();
  expect(find('[data-column="phone"]')).toBeTruthy();
  await click(button('Görünüm'));
  await click(button('Sıfırla'));
  expect(find('[data-column="phone"]')).toBeNull();
  expect(find('[data-column="city"]')).toBeTruthy();
  expect(localStorage.getItem('flx-data-v1:people')).toBeNull();
});

it('respects the feature allowlist, protects active filters and tolerates invalid storage', async () => {
  localStorage.setItem('flx-data-v1:people', '{invalid');
  const toolbar = vi.fn(() => null);
  await render({
    locale: 'en', defaultPreset: 'simple', toolbar, features: ['filters'], filtersActive: true,
    selection: { selected: new Set(['7']), label: (r) => r.name, onChange: vi.fn(), actions: 'Restricted' },
  });
  expect(toolbar).toHaveBeenLastCalledWith({ search: false, filters: true });
  await click(button('View'));
  await click(button('Detailed'));
  expect(toggle('Filters')?.disabled).toBe(true);
  expect(toggle('Selection')).toBeUndefined();
  expect(host.textContent).not.toContain('Restricted');
  expect(find('tbody input')).toBeNull();
});

const keyDown = (el: HTMLElement, key: string) => act(async () => {
  el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
});
const order = () => [...host.querySelectorAll<HTMLElement>('tbody tr:first-child [data-column]')].map(cell => cell.dataset.column);

it('persists keyboard widths and menu order independently of visibility and locked columns', async () => {
  const selection = { selected: new Set<string>(), onChange: vi.fn(), label: (row: Row) => row.name };
  await render({ defaultPreset: 'detailed', selection });
  const handle = find('[aria-label="Sütun genişliği · Telefon"]');
  const initial = Number(handle.getAttribute('aria-valuenow'));
  await keyDown(handle, 'ArrowRight');
  expect(find('th[data-sized]').dataset.sized).toBe(String(initial + 10));
  await keyDown(find('thead [aria-label="Sütun işlemleri · Telefon"]'), 'Enter');
  await click(find('[role=menuitem]'));
  expect(order()).toEqual(['name', 'phone', 'city']);
  expect(find('tbody td:first-child input')).toBeTruthy();
  // The closing menu gives focus back on a timer; opening the next popover before that closes it again.
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
  await click(button('Görünüm'));
  await click(toggle('Telefon')!);
  expect(order()).toEqual(['name', 'city']);
  await click(button('Sade'));
  await click(button('Detaylı'));
  await click(button('Tamam'));
  await render({ id: 'another' });
  await render({ selection });
  expect(order()).toEqual(['name', 'phone', 'city']);
  expect(find('thead th:nth-child(3)').dataset.sized).toBe(String(initial + 10));
  await click(button('Görünüm'));
  await click(toggle('Sütun genişliği')!);
  await click(toggle('Sütun taşıma')!);
  expect(find('thead .flx-column-menu')).toBeNull();
  expect(find('.flx-column-resize')).toBeNull();
  expect(order()).toEqual(['name', 'phone', 'city']);
  await click(button('Sıfırla'));
  expect(find('th[data-sized]')).toBeNull();
  expect(order()).toEqual(['name', 'city']);
});

it('ignores invalid or host-disabled layout settings and reconciles the stored order with new columns', async () => {
  localStorage.setItem('flx-data-v1:people', JSON.stringify({
    preset: 'detailed', order: ['old', 'phone', 'phone', 'name', null], widths: { phone: 100000, name: 'bad' },
  }));
  await render({ features: [] });
  expect(order()).toEqual(['name', 'city', 'phone']);
  expect(find('th[data-sized]')).toBeNull();
  expect(find('.flx-column-resize')).toBeNull();
  expect(find('.flx-column-menu')).toBeNull();
  await render();
  expect(order()).toEqual(['name', 'phone', 'city']);
  expect(find('th[data-sized]').dataset.sized).toBe('1200');
  await keyDown(find('[aria-label="Sütun genişliği · Telefon"]'), 'Enter');
  expect(find('th[data-sized]')).toBeNull();
});

it('keeps column filters usable after the last matching row disappears', async () => {
  const clear = vi.fn();
  const columns = defaults.columns.map(col => ({ ...col, filter: <input aria-label={col.label} /> }));
  const props = { columns, columnFilters: { count: 1, clear } };
  await render(props);
  await click(find('.flx-data__rowtoggle'));
  const input = find('.flx-data__filter-row input');
  expect(input).toBeTruthy();
  await render({ ...props, rows: [], status: <p role="status">Empty</p> });
  expect(find('.flx-data__filter-row input')).toBe(input);
  expect(find('tbody [role=status]').textContent).toBe('Empty');
  await click(find('.flx-data__filter-row button'));
  expect(clear).toHaveBeenCalledOnce();
});

it('shows the page size and disabled navigation for a single filtered result', async () => {
  const onPage = vi.fn();
  const onPer = vi.fn();
  await render({ rows: defaults.rows.slice(0, 1), pagination: { total: 1, per: 10, page: 1, onPage, onPer } });
  expect(find('.flxa-pages [aria-current=page]').textContent).toBe('1');
  expect(find('.flxa-pages .prev').disabled).toBe(true);
  expect(find('.flxa-pages .next').disabled).toBe(true);
  await choose('.flxa-pages__per [role=combobox]', '20');
  expect(onPer).toHaveBeenCalledWith(20);
  expect(onPage).not.toHaveBeenCalled();
});

it('enables the appropriate page actions at both ends of a list', async () => {
  const pagination = { total: 63, per: 10, page: 1, onPage: vi.fn() };
  await render({ pagination });
  await click(find('.flxa-pages .next'));
  expect(pagination.onPage).toHaveBeenCalledWith(2);
  await render({ pagination: { ...pagination, page: 7 } });
  expect(find('.flxa-pages .next').disabled).toBe(true);
  await click(find('.flxa-pages .prev'));
  expect(pagination.onPage).toHaveBeenLastCalledWith(6);
});

it('opens the record from anywhere in the row, but not from its own controls', async () => {
  const open = vi.fn();
  await render({
    onRowClick: open,
    selection: { selected: new Set(), onChange: vi.fn(), label: (row) => row.name },
    columns: [...defaults.columns, { id: 'actions', label: 'İşlem', render: () => <button type="button">Sil</button> }],
  } as Partial<Props>);
  const row = find('tbody tr');
  expect(row.dataset.link).toBe('true');
  await click(row.querySelectorAll('td')[1]!);
  expect(open).toHaveBeenCalledTimes(1);
  expect(open.mock.calls[0]![0]).toEqual(defaults.rows[0]);
  await click(row.querySelector('button')!);
  await click(row.querySelector('input')!);
  expect(open).toHaveBeenCalledTimes(1);
});

it('puts the view button on the title line when there is no search or filter', async () => {
  const columnFilters = { count: 0, clear: vi.fn() };
  await render({ header: <h2>Son yanıtlar</h2>, columnFilters });
  const header = find('.flx-data__header');
  expect(header.querySelector('.flx-data__view')).toBeTruthy();
  expect(header.querySelector('.flx-data__rowtoggle')).toBeTruthy();
  expect(find('.flx-data__tools')).toBeNull();
  // Sorting on a phone keeps its own line.
  await render({ header: <h2>Son yanıtlar</h2>, sort: { key: 'NAME', direction: 'ASC', onChange: vi.fn() } });
  expect(find('.flx-data__tools .flx-data__mobile-sort')).toBeTruthy();
  expect(find('.flx-data__tools .flx-data__view')).toBeNull();
  // A search keeps the button beside it.
  await render({ header: <h2>Son yanıtlar</h2>, toolbar: () => <input type="search" /> });
  expect(find('.flx-data__header .flx-data__view')).toBeNull();
  expect(find('.flx-data__tools .flx-data__view')).toBeTruthy();
});
