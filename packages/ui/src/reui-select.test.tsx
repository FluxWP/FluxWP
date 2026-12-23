// @vitest-environment happy-dom
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger, SelectField,
  SelectGroup, SelectLabel, SelectOption, Sheet, SheetContent, SheetDescription, SheetTitle,
} from './reui';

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

const key = (target: HTMLElement, value: string) => act(async () => {
  target.dispatchEvent(new KeyboardEvent('keydown', { key: value, bubbles: true, cancelable: true }));
});
const find = (selector: string) => screen.querySelector<HTMLElement>(selector)!;

it('retains empty and numeric filter values, form submission and the owning screen inside a sheet', async () => {
  const submit = vi.fn();
  const change = vi.fn();
  function Filter() {
    const [value, set] = useState('');
    return (
      <form onSubmit={submit}>
        <SelectField aria-label="Segment" name="segment" value={value} required onValueChange={v => { change(v); set(v); }}>
          <SelectOption value="">Tümü</SelectOption>
          <SelectGroup>
            <SelectLabel>Bölge</SelectLabel>
            <SelectOption value={7}>İzmir</SelectOption>
          </SelectGroup>
        </SelectField>
      </form>
    );
  }
  await act(async () => root.render(
    <Sheet defaultOpen>
      <SheetContent>
        <SheetTitle>Kişiler</SheetTitle>
        <SheetDescription>Filtrele</SheetDescription>
        <Filter />
      </SheetContent>
    </Sheet>,
  ));
  const trigger = find('[role=combobox]');
  const form = screen.querySelector('form')!;
  expect(trigger.textContent).toBe('Tümü');
  expect(trigger.getAttribute('aria-label')).toBe('Segment');
  expect(new FormData(form).get('segment')).toBe('');
  expect(change).not.toHaveBeenCalled();
  await key(trigger, 'Enter');
  expect(find('[role=listbox]')).toBeTruthy();
  await key(find('[role=group] [role=option]'), 'Enter');
  expect(change).toHaveBeenCalledExactlyOnceWith('7');
  expect(trigger.textContent).toBe('İzmir');
  expect(new FormData(form).get('segment')).toBe('7');
  await key(trigger, 'ArrowDown');
  await key(find('[role=option]'), 'Enter');
  expect(change).toHaveBeenLastCalledWith('');
  expect(trigger.textContent).toBe('Tümü');
  expect(new FormData(form).get('segment')).toBe('');
  expect(find('[role=dialog]')).toBeTruthy();
  expect(submit).not.toHaveBeenCalled();
});

it('keeps dropdown commands within the active screen and supports keyboard selection', async () => {
  const onSelect = vi.fn();
  await act(async () => root.render(
    <DropdownMenu>
      <DropdownMenuTrigger>Sütun</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem disabled>Sola taşı</DropdownMenuItem>
        <DropdownMenuItem onSelect={onSelect}>Sağa taşı</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>,
  ));
  await key(find('button'), 'Enter');
  expect(find('[role=menu]')).toBeTruthy();
  expect(find('[role=menuitem]').getAttribute('aria-disabled')).toBe('true');
  await key(find('[role=menuitem]:last-child'), 'Enter');
  expect(onSelect).toHaveBeenCalledTimes(1);
  expect(find('[role=menu]')).toBeNull();
});

it('does not pick the item that slides under the pointer while the menu opens', async () => {
  const onSelect = vi.fn();
  await act(async () => root.render(
    <DropdownMenu>
      <DropdownMenuTrigger>İşlemler</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem onSelect={onSelect}>Sil</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>,
  ));
  const send = (el: Element, type: string, y: number) => act(async () => {
    const Ev = type === 'click' ? MouseEvent : PointerEvent;
    el.dispatchEvent(new Ev(type, { bubbles: true, cancelable: true, button: 0, clientX: 50, clientY: y }));
    await new Promise((r) => setTimeout(r, 5));
  });
  // Mouse: released where it was pressed, the sheet covers the button.
  await send(find('button'), 'pointerdown', 50);
  await send(find('[role=menuitem]'), 'pointerup', 50);
  expect(onSelect).not.toHaveBeenCalled();
  expect(find('[role=menu]')).toBeTruthy();
  // Touch: the finger's release stays with the button, its click goes to what is on top now.
  await send(find('[role=menuitem]'), 'click', 50);
  expect(onSelect).not.toHaveBeenCalled();
  expect(find('[role=menu]')).toBeTruthy();
  // A press of its own on the same spot, and press-drag-release, still choose.
  for (const type of ['pointerdown', 'pointerup', 'click']) await send(find('[role=menuitem]'), type, 50);
  expect(onSelect).toHaveBeenCalledTimes(1);
  await send(find('button'), 'pointerdown', 50);
  await send(find('[role=menuitem]'), 'pointerup', 120);
  expect(onSelect).toHaveBeenCalledTimes(2);
});

it('opens a submenu beside the menu, and inside it on a phone', async () => {
  const onSelect = vi.fn();
  const menu = (
    <DropdownMenu>
      <DropdownMenuTrigger>Dosya</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>Taşı</DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuItem onSelect={onSelect}>Arşiv</DropdownMenuItem>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
  );
  const item = (text: string) => [...document.querySelectorAll<HTMLElement>('[role=menuitem]')].find((el) => el.textContent === text)!;
  await act(async () => root.render(menu));
  await key(find('button'), 'Enter');
  await key(item('Taşı'), 'ArrowRight');
  expect(document.querySelectorAll('[role=menu]')).toHaveLength(2);
  await key(item('Arşiv'), 'Enter');
  expect(onSelect).toHaveBeenCalledTimes(1);
  expect(find('[role=menu]')).toBeNull();

  const wide = window.matchMedia;
  window.matchMedia = ((query: string) => ({ matches: query.includes('782px'), addEventListener() {}, removeEventListener() {} })) as unknown as typeof wide;
  try {
    await act(async () => root.render(<div key="phone">{menu}</div>));
    await key(find('button'), 'Enter');
    await key(item('Taşı'), 'Enter');
    expect(document.querySelectorAll('[role=menu]')).toHaveLength(1);
    expect(item('Taşı').getAttribute('aria-expanded')).toBe('true');
    await key(item('Arşiv'), 'Enter');
    expect(onSelect).toHaveBeenCalledTimes(2);
  } finally {
    window.matchMedia = wide;
  }
});
