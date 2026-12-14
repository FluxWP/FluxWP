// Optional wp-admin bridge. Only the active .flx-screen can resolve routes, and both
// menu pages must be registered for the same module. Older hosts keep local routing.
export interface SectionRouter {
  /** Translate the module's child URL to its menu URL. Return null to leave the link alone. */
  resolve: (url: URL, initial?: boolean) => string | null;
  /** Apply a committed route, including sidebar actions and Back/Forward. */
  show: (hash: string, start: string, scroll: boolean) => void;
}

export interface SectionNavigator {
  go: (href: string) => boolean;
  bindSections: (el: HTMLElement, router: SectionRouter) => () => void;
}

export function sectionNavigator(): SectionNavigator | undefined {
  const screens = (window as { FlxScreens?: SectionNavigator }).FlxScreens;
  return typeof screens?.bindSections === 'function' ? screens : undefined;
}
