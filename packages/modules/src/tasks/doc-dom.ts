// The document editor (plugins/flx-tasks/assets/js) builds its DOM by hand: h('button.flxg-btn.is-sm').
// Here its controls get the classes of the ReUI parts, so a button there is the same button as in the React screens.
import { buttonVariants } from '@fluxwp/ui/reui';

type H = (tag: string, ...rest: unknown[]) => HTMLElement;
type Look = NonNullable<Parameters<typeof buttonVariants>[0]>;

/** Rows of a menu or a list: the whole row is the button, its size comes from its content. */
const ROWS = ['flxg-menu-item', 'flxg-pick-item', 'flxg-tree-add', 'flxg-slash-close', 'flxg-doc-cm-more', 'flxg-doc-cm-replybtn'];

function look(el: Element): Look | null {
  const has = (c: string) => el.classList.contains(c);
  if (has('flxg-icon-btn')) return { variant: 'ghost', size: has('is-xs') ? 'icon-xs' : 'icon-sm' };
  if (has('flxg-btn')) return { variant: has('is-primary') ? 'default' : has('is-danger') ? 'destructive' : has('is-ghost') ? 'ghost' : 'outline', size: has('is-sm') ? 'sm' : 'default' };
  if (has('flxg-link-btn')) return { variant: 'link', size: null };
  if (has('flxg-caret') && el.tagName === 'BUTTON') return { variant: 'ghost', size: 'icon-xs' };
  return ROWS.some(has) ? { variant: 'ghost', size: null } : null;
}

const FIELD: Record<string, [slot: string, cls: string]> = {
  INPUT: ['input', 'cn-input w-full min-w-0 outline-none'],
  TEXTAREA: ['textarea', 'cn-textarea flex field-sizing-content w-full outline-none'],
  SELECT: ['native-select', 'cn-native-select outline-none'],
};

function dress(el: HTMLElement): HTMLElement {
  const button = look(el);
  if (button) {
    el.classList.add(...buttonVariants(button).split(/\s+/).filter(Boolean));
    el.dataset.slot = 'button';
    return el;
  }
  const field = el.classList.contains('flxg-input') ? FIELD[el.tagName] : undefined;
  if (field) {
    el.classList.add(...field[1].split(' '));
    el.dataset.slot = field[0];
    if (el.classList.contains('is-sm')) el.dataset.size = 'sm';
  } else if (el.classList.contains('flxg-radio')) el.classList.add('chk');
  return el;
}

export const reuiH = (h: H): H => (tag, ...rest) => dress(h(tag, ...rest));
