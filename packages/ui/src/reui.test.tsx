// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  Button, NativeSelect, NativeSelectOption, Sheet, SheetContent, SheetDescription,
  SheetTitle, SheetTrigger, Table, TableBody, TableCell, TableRow,
} from './reui';

let root: Root;
let screen: HTMLElement;
const lang = document.documentElement.lang;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  document.documentElement.lang = 'tr-TR';
  screen = document.body.appendChild(document.createElement('section'));
  screen.className = 'flx-reui';
  root = createRoot(screen);
});

afterEach(async () => {
  await act(async () => root.unmount());
  screen.remove();
  document.documentElement.lang = lang;
  vi.unstubAllGlobals();
});

it('opens the detail sheet in the active screen and closes it without submitting the form', async () => {
  const submit = vi.fn();
  await act(async () => root.render(
    <form onSubmit={submit}>
      <Sheet>
        <SheetTrigger asChild><Button type="button">Ayrıntılar</Button></SheetTrigger>
        <SheetContent>
          <SheetTitle>Bağış</SheetTitle>
          <SheetDescription>İşlemler</SheetDescription>
        </SheetContent>
      </Sheet>
    </form>,
  ));
  await act(async () => screen.querySelector('button')!.click());
  const sheet = screen.querySelector<HTMLElement>('[role="dialog"]');
  expect(sheet?.parentElement).toBe(screen);
  expect(sheet?.dataset.side).toBe('right');
  const close = sheet!.querySelector('button')!;
  expect(close.textContent).toContain('Kapat');
  await act(async () => close.click());
  expect(screen.querySelector('[role="dialog"]')).toBeNull();
  expect(submit).not.toHaveBeenCalled();
});

it('keeps native links and filter values when using ReUI inside a WordPress table', async () => {
  await act(async () => root.render(
    <Table><TableBody><TableRow><TableCell>
      <Button asChild><a href="admin.php?page=flxb-donations">Bağışlar</a></Button>
      <NativeSelect className="status" name="status" defaultValue="pending">
        <NativeSelectOption value="">Tümü</NativeSelectOption>
        <NativeSelectOption value="pending">Bekliyor</NativeSelectOption>
      </NativeSelect>
    </TableCell></TableRow></TableBody></Table>,
  ));
  expect(screen.querySelector('td a[data-slot="button"]')?.getAttribute('href')).toBe('admin.php?page=flxb-donations');
  expect(screen.querySelector<HTMLSelectElement>('td select.status')?.value).toBe('pending');
});
