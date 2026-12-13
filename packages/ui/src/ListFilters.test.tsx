// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ListFilters } from './ListFilters';

let root: Root;
let host: HTMLElement;
const find = (selector: string) => host.querySelector<HTMLElement>(selector)!;
const click = (selector: string) => act(async () => find(selector).click());

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  host = document.body.appendChild(document.createElement('section'));
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  sessionStorage.clear();
  host.remove();
  vi.unstubAllGlobals();
});

it('keeps the filter count visible while collapsed, remembers expansion per list and returns focus on Escape', async () => {
  const onClear = vi.fn();
  const render = () => act(async () => root.render(
    <ListFilters id="contacts" locale="tr_TR" active={2} onClear={onClear} options={<input type="checkbox" />}>
      <input type="text" />
    </ListFilters>
  ));
  await render();
  const button = '.flx-filters__toggle';
  const panel = '.flx-filters__panel';
  expect(find(button).getAttribute('aria-label')).toBe('Filtreler (2)');
  expect(find(button).getAttribute('aria-controls')).toBe(find(panel).id);
  expect(find(panel).hidden).toBe(true);
  expect(find('input')).toBeNull();
  await click(button);
  expect(find(button).getAttribute('aria-expanded')).toBe('true');
  await click('.flx-filters__clear');
  expect(onClear).toHaveBeenCalledOnce();
  await act(async () => root.render(null));
  await render();
  expect(find(panel).hidden).toBe(false);
  await act(async () => {
    find('input[type="checkbox"]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  });
  expect(find(panel).hidden).toBe(true);
  expect(document.activeElement).toBe(find(button));
});

it('supports search without a filter panel or a page navigation', async () => {
  const onSubmit = vi.fn(), onClear = vi.fn();
  await act(async () => root.render(
    <ListFilters id="users" locale="en" search={{ label: 'Search', value: 'Ada', onChange: vi.fn(), onSubmit, onClear }} />
  ));
  expect(find('.flx-filters__toggle')).toBeNull();
  const event = new Event('submit', { bubbles: true, cancelable: true });
  find('form').dispatchEvent(event);
  expect(event.defaultPrevented).toBe(true);
  expect(onSubmit).toHaveBeenCalledOnce();
  await click('.flx-filters__clear-search');
  expect(onClear).toHaveBeenCalledOnce();
  expect(document.activeElement).toBe(find('input'));
});
