// A dirty editor needs the browser's native prompt even for a link handled by the
// wp-admin navigator. Ask it to let the browser navigate normally in this case.
export function guardNavigation(shouldWarn: () => boolean = () => true) {
  const guard = (event: Event) => {
    if (!shouldWarn()) return;
    event.preventDefault();
    if (event.type === 'beforeunload') (event as BeforeUnloadEvent).returnValue = '';
  };
  window.addEventListener('beforeunload', guard);
  window.addEventListener('flx-screens:before', guard);
  return () => {
    window.removeEventListener('beforeunload', guard);
    window.removeEventListener('flx-screens:before', guard);
  };
}
