// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { confirmDialog } from './confirm';
import { Dialog, DialogContent, DialogTitle } from './reui';

it('a question above a Dialog keeps Esc and clicks for itself, then gives them back', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const root = createRoot(document.body.appendChild(document.createElement('div')));
  const onOpenChange = vi.fn();
  await act(async () =>
    root.render(
      <Dialog open onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogTitle>Record</DialogTitle>
        </DialogContent>
      </Dialog>,
    ),
  );
  let answer = (_: boolean) => {};
  const question = document.createElement('dialog');
  window.flxDialog = {
    confirm: () => {
      question.setAttribute('open', '');
      document.body.append(question);
      return new Promise((done) => (answer = done));
    },
  };
  const esc = () => act(async () => void document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));

  const asked = confirmDialog('Close without saving?');
  await act(async () => new Promise((done) => setTimeout(done, 10)));
  expect(question.style.pointerEvents).toBe('auto');
  await esc();
  expect(onOpenChange).not.toHaveBeenCalled();

  answer(false);
  expect(await asked).toBe(false);
  question.remove();
  await esc();
  expect(onOpenChange).toHaveBeenCalledWith(false);

  await act(async () => root.unmount());
  delete window.flxDialog;
  vi.unstubAllGlobals();
});
