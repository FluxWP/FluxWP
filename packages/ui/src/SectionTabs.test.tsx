// @vitest-environment happy-dom
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SectionStyleContext, SectionTabs, type SectionStyle } from './SectionTabs';
import { Screen } from './Screen';

let host: HTMLElement;
let root: Root;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

const items = [{ id: 'people', label: 'People' }, { id: 'private', label: 'Private', hidden: true }, { id: 'events', label: 'Events' }];
it('keeps the heading and action slot mounted while the complete description follows the active panel', async () => {
  const render = (current: string, subtitle: string) => (
    <Screen title={current} subtitle={subtitle} notice={<div role="status">Saved</div>} actions={<div id="slot" />}
      sections={{ label: 'CRM', items, current, onChange: vi.fn() }} />
  );
  await act(async () => root.render(render('people', 'People summary')));
  const header = host.querySelector('header');
  const slot = host.querySelector('#slot');
  const strip = host.querySelector('[role=tablist]');
  const long = 'Events with details '.repeat(40);
  await act(async () => root.render(render('events', long)));
  expect(host.querySelector('header')).toBe(header);
  expect(host.querySelector('#slot')).toBe(slot);
  expect(host.querySelector('[role=tablist]')).toBe(strip);
  expect(header?.textContent).toBe('events');
  const active = host.querySelector('[role=tabpanel]:not([hidden])');
  expect(active?.querySelector('p')?.textContent).toBe(long);
  expect(active?.querySelector('[role=status]')?.textContent).toBe('Saved');
  expect(host.textContent).not.toContain('People summary');
});

it('preserves the selected panel, local form state and accessible references across styles', async () => {
  function Preview({ style }: { style: SectionStyle }) {
    const [current, setCurrent] = useState('people');
    return (
      <SectionStyleContext.Provider value={style}>
        <SectionTabs label="CRM" items={items} current={current} onChange={setCurrent}>
          <input aria-label={current} />
        </SectionTabs>
      </SectionStyleContext.Provider>
    );
  }
  await act(async () => root.render(<Preview style="line" />));
  const control = host.querySelector('input')!;
  control.value = 'Draft';
  for (const style of ['line', 'segmented', 'tiles'] as const) {
    await act(async () => root.render(<Preview style={style} />));
    expect(host.querySelector('[data-style]')?.getAttribute('data-style')).toBe(style);
    expect(host.querySelector('input')).toBe(control);
    expect(control.value).toBe('Draft');
    expect(host.querySelectorAll('[role=tab]')).toHaveLength(2);
    for (const tab of host.querySelectorAll('[role=tab]')) {
      const panel = document.getElementById(tab.getAttribute('aria-controls')!)!;
      expect(panel.getAttribute('aria-labelledby')).toBe(tab.id);
      expect(panel.hidden).toBe(tab.getAttribute('aria-selected') !== 'true');
    }
  }
  const next = host.querySelectorAll<HTMLButtonElement>('[role=tab]')[1]!;
  await act(async () => next.focus());
  expect(host.querySelector('input')).toBe(control);
  await act(async () => { next.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
  expect(host.querySelector('input')?.getAttribute('aria-label')).toBe('events');
});

it('returns from a child to the current section once, only on activation', async () => {
  const go = vi.fn();
  const back = vi.fn();
  await act(async () => root.render(<SectionTabs label="CRM" items={items} current="people" onChange={go} onReselect={back}>Record</SectionTabs>));
  const tab = host.querySelector<HTMLElement>('[aria-selected="true"]')!;
  await act(async () => {
    tab.dispatchEvent(new MouseEvent('mousedown', { button: 2, bubbles: true }));
    tab.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  });
  expect(back.mock.calls).toEqual([['people']]);
  expect(go).not.toHaveBeenCalled();
});
