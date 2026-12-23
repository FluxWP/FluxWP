// @vitest-environment happy-dom
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { DatePicker, Select } from './index';
import { Dialog, DialogContent, DialogTitle } from './reui';

let root: Root;
let screen: HTMLElement;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  screen = document.body.appendChild(document.createElement('section'));
  screen.className = 'flx-reui';
  root = createRoot(screen);
});
afterEach(async () => {
  await act(async () => root.unmount());
  screen.remove();
  vi.unstubAllGlobals();
});

const find = (selector: string) => document.querySelector<HTMLElement>(selector)!;
const press = (key: string) => act(async () => {
  document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
});
/** A mouse click as the page sees it: the window listens to the pointer, the parts to the mouse. */
const click = (el: HTMLElement) => act(async () => {
  el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 }));
  el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
  el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, button: 0 }));
  el.click();
});

function Form() {
  const [open, setOpen] = useState(true);
  const [day, setDay] = useState('2026-12-10');
  const [city, setCity] = useState('a');
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle>Event</DialogTitle>
        <DatePicker value={day} onChange={setDay} locale="en" quick={false} aria-label="Day" />
        <Select value={city} onChange={setCity} search aria-label="City" options={['a', 'b', 'c'].map((v) => ({ value: v, label: 'City ' + v }))} />
        <output>{day + ' ' + city}</output>
      </DialogContent>
    </Dialog>
  );
}

it('gives the calendar of a field in a window clicks, focus and its own Esc', async () => {
  await act(async () => root.render(<Form />));
  await click(find('.flx-dt'));
  const layer = find('[data-flx-layer]');
  expect(layer.closest('[data-slot=dialog-content]')).toBeNull();
  expect(layer.style.pointerEvents).toBe('auto');
  expect((document.activeElement as HTMLElement).dataset.day).toBe('2026-12-10');
  await press('ArrowRight');
  expect((document.activeElement as HTMLElement).dataset.day).toBe('2026-12-11');
  await click(find('[data-day="2026-12-17"]'));
  await click(find('.flx-cal__acts > :last-child'));
  expect(find('output').textContent).toBe('2026-12-17 a');
  expect(find('[data-flx-layer]')).toBeNull();

  await click(find('.flx-dt'));
  await press('Escape');
  expect(find('[data-flx-layer]')).toBeNull();
  expect(find('[data-slot=dialog-content]')).not.toBeNull();
  expect(document.activeElement).toBe(find('.flx-dt'));
  await press('Escape');
  expect(find('[data-slot=dialog-content]')).toBeNull();
});

it('gives the list of a select in a window clicks, typing and its own Esc', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  await act(async () => root.render(<Form />));
  await click(find('select'));
  expect(document.activeElement).toBe(find('.flx-sel-search input'));
  await press('Escape');
  expect(find('.flx-sel-pop')).toBeNull();
  expect(find('[data-slot=dialog-content]')).not.toBeNull();
  await click(find('select'));
  await click(find('.flx-sel-opt[data-i="2"]'));
  expect(find('output').textContent).toBe('2026-12-10 c');
  expect(find('[data-slot=dialog-content]')).not.toBeNull();
});
