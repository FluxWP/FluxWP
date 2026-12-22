// @vitest-environment happy-dom
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ColorField, Field, Input, Progress, SaveBar, Segmented, SelectField, SelectOption, Stat, useToasts, type Toast } from './reui';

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
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const render = (node: React.ReactNode) => act(async () => root.render(node));
const named = (id: string | null | undefined) => (id ?? '').split(' ').map((x) => document.getElementById(x)?.textContent).join(' ');

it('wires label, help and error to one control', async () => {
  await render(
    <Field label="Site name" help="Shown in the header" error="Too short" required>
      <Input defaultValue="a" />
    </Field>,
  );
  const input = screen.querySelector('input')!;
  expect(screen.querySelector('label')?.getAttribute('for')).toBe(input.id);
  expect(named(input.getAttribute('aria-describedby'))).toBe('Too short Shown in the header');
  expect(input.getAttribute('aria-invalid')).toBe('true');
  expect(input.getAttribute('aria-required')).toBe('true');
});

it('keeps the id of the control and labels a ReUI select', async () => {
  await render(
    <Field label="Mode">
      <SelectField id="mode" value="a" onValueChange={() => undefined}>
        <SelectOption value="a">A</SelectOption>
      </SelectField>
    </Field>,
  );
  expect(screen.querySelector('label')?.getAttribute('for')).toBe('mode');
  expect(screen.querySelector('#mode')?.getAttribute('role')).toBe('combobox');
  expect(screen.querySelector('#mode')?.hasAttribute('aria-describedby')).toBe(false);
});

it('names a group of controls', async () => {
  await render(
    <Field label="Size" help="In pixels" group>
      <Input aria-label="Width" />
      <Input aria-label="Height" />
    </Field>,
  );
  const group = screen.querySelector('[role="group"]')!;
  expect(named(group.getAttribute('aria-labelledby'))).toBe('Size');
  expect(named(group.getAttribute('aria-describedby'))).toBe('In pixels');
  expect(screen.querySelector('label')).toBeNull();
});

it('changes a segmented choice and names an icon-only option', async () => {
  const change = vi.fn();
  function View() {
    const [view, setView] = useState<'list' | 'grid'>('list');
    return (
      <Segmented
        aria-label="View"
        value={view}
        onValueChange={(v) => (setView(v), change(v))}
        options={[{ value: 'list', label: 'List' }, { value: 'grid', icon: <svg />, title: 'Grid' }]}
      />
    );
  }
  await render(<View />);
  const [list, grid] = [...screen.querySelectorAll('input')] as [HTMLInputElement, HTMLInputElement];
  expect(screen.querySelector('[role="radiogroup"]')?.getAttribute('aria-label')).toBe('View');
  expect([list.checked, grid.checked, grid.getAttribute('aria-label')]).toEqual([true, false, 'Grid']);
  expect(list.name).toBe(grid.name);
  await act(async () => grid.click());
  expect(change).toHaveBeenCalledWith('grid');
  expect(grid.checked).toBe(true);
});

it('shows the default colour while the value is empty and can go back to it', async () => {
  const change = vi.fn();
  await render(<ColorField value="" fallback="#ABC" resetLabel="Reset" aria-label="Accent" onValueChange={change} />);
  const swatch = () => screen.querySelector<HTMLInputElement>('input[type="color"]')!;
  expect(swatch().value).toBe('#aabbcc');
  expect(screen.querySelector('button')).toBeNull();
  await render(<ColorField value="#112233" fallback="#ABC" resetLabel="Reset" aria-label="Accent" onValueChange={change} />);
  expect(swatch().value).toBe('#112233');
  await act(async () => screen.querySelector('button')!.click());
  expect(change).toHaveBeenCalledWith('');
});

it('offers save and undo only while there is something to save', async () => {
  const reset = vi.fn();
  const bar = (dirty: boolean, busy = false) => <SaveBar label="Save" busyLabel="Saving…" dirty={dirty} busy={busy} dirtyLabel="Unsaved changes" resetLabel="Undo" onReset={reset} />;
  await render(bar(false));
  expect(screen.querySelectorAll('button')).toHaveLength(1);
  expect(screen.querySelector('button')?.type).toBe('submit');
  await render(bar(true));
  expect(screen.querySelector('[role="status"]')?.textContent).toBe('Unsaved changes');
  await act(async () => screen.querySelectorAll('button')[1]!.click());
  expect(reset).toHaveBeenCalledOnce();
  await render(bar(true, true));
  expect(screen.querySelector('button')?.textContent).toBe('Saving…');
  expect(screen.querySelector('button')?.disabled).toBe(true);
});

it('tells how far work is, or only that it goes on', async () => {
  await render(<Progress value={3} max={4} aria-label="Copy" />);
  const bar = screen.querySelector('[role="progressbar"]')!;
  expect([bar.getAttribute('aria-valuenow'), bar.getAttribute('aria-valuemax')]).toEqual(['3', '4']);
  expect(bar.querySelector('span')?.style.width).toBe('75%');
  await render(<Progress aria-label="Copy" />);
  expect(screen.querySelector('[role="progressbar"]')?.hasAttribute('aria-valuenow')).toBe(false);
});

it('makes a number a button only when it does something', async () => {
  const open = vi.fn();
  await render(<><Stat label="Total" value={0} /><Stat label="Failed" value={2} active onClick={open} /></>);
  expect(screen.querySelectorAll('button')).toHaveLength(1);
  expect(screen.querySelector('button')?.getAttribute('aria-pressed')).toBe('true');
  await act(async () => screen.querySelector('button')!.click());
  expect(open).toHaveBeenCalledOnce();
});

it('shows a message, keeps it while the pointer is on it and runs its action', async () => {
  vi.useFakeTimers();
  let say: Toast = () => undefined;
  function View() {
    const { toast, toasts } = useToasts();
    say = toast;
    return toasts;
  }
  await render(<View />);
  const undo = vi.fn();
  await act(async () => say('Saved'));
  await act(async () => say('Could not save', 'error'));
  expect(screen.querySelector('[role="alert"]')?.textContent).toContain('Could not save');
  await act(async () => vi.advanceTimersByTime(4100));
  expect(screen.textContent).not.toContain('Saved');
  const error = screen.querySelector('[role="alert"]')!;
  await act(async () => error.dispatchEvent(new PointerEvent('pointerover', { bubbles: true })));
  await act(async () => vi.advanceTimersByTime(20_000));
  expect(screen.textContent).toContain('Could not save');
  await act(async () => error.dispatchEvent(new PointerEvent('pointerout', { bubbles: true, relatedTarget: screen })));
  await act(async () => vi.advanceTimersByTime(8100));
  expect(screen.querySelector('.cn-toast')).toBeNull();
  await act(async () => say('Deleted', { action: { label: 'Undo', onClick: undo } }));
  await act(async () => [...screen.querySelectorAll('button')].find((b) => b.textContent === 'Undo')!.click());
  expect(undo).toHaveBeenCalledOnce();
  expect(screen.querySelector('.cn-toast')).toBeNull();
});
