// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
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
const button = (text: string) => [...host.querySelectorAll('button')].find((el) => el.textContent === text)!;
const toggle = (label: string) => [...host.querySelectorAll('label')].find((el) => el.textContent === label)?.querySelector('input');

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
  const select = find('.flx-data__mobile-sort select');
  await act(async () => {
    select.value = 'CITY';
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
  expect(onSort).toHaveBeenCalledTimes(2);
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
