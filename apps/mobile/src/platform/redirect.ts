import { OAuthError, type OAuthRedirect } from '@fluxwp/core';

type Pending = {
  redirectUri: string;
  resolve: (url: URL) => void;
  reject: (error: Error) => void;
};

// Expo can deliver the same return URL through both Linking and the browser session.
export function authRedirects(dismiss: () => void) {
  let pending: Pending | undefined;

  function complete(url: string, attempt = pending) {
    if (!attempt || attempt !== pending) return false;
    try {
      const actual = new URL(url);
      const expected = new URL(attempt.redirectUri);
      if (actual.protocol !== expected.protocol || actual.host !== expected.host || actual.pathname !== expected.pathname || actual.username || actual.password) return false;
      attempt.resolve(actual);
      return true;
    } catch {
      return false;
    }
  }

  function prepare(redirectUri: string): OAuthRedirect {
    pending?.reject(new OAuthError('cancelled'));
    let attempt!: Pending;
    const result = new Promise<URL>((resolve, reject) => {
      attempt = { redirectUri, resolve, reject };
      pending = attempt;
    });
    const cancel = (code = 'cancelled') => {
      if (pending !== attempt) return;
      attempt.reject(new OAuthError(code));
      dismiss();
    };
    const timer = setTimeout(() => cancel('timeout'), 5 * 60_000);
    const cleanup = () => {
      clearTimeout(timer);
      if (pending === attempt) pending = undefined;
    };
    void result.then(cleanup, cleanup);
    return { redirectUri, wait: () => result, cancel };
  }

  function launch(open: (uri: string) => Promise<{ type: string; url?: string }>): boolean {
    const attempt = pending;
    if (!attempt) return false;
    // The caller waits on the redirect, not on the browser closing after a deep link.
    void open(attempt.redirectUri).then((r) => {
      if (r.type !== 'success') attempt.reject(new OAuthError('cancelled'));
      else if (!r.url || !complete(r.url, attempt)) attempt.reject(new OAuthError('invalid_redirect'));
    }).catch(attempt.reject);
    return true;
  }

  return { prepare, launch, complete };
}
