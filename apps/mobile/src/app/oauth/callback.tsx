// Deep link landing (fluxwp://oauth/callback): resolves a pending sign-in when the system delivered the
// redirect to the app instead of the auth session (e.g. Android task restarts).
import { useEffect, useRef } from 'react';
import { router } from 'expo-router';
import * as Linking from 'expo-linking';
import { completeAuthRedirect } from '@/platform';
import { Spinner } from '@/ui/primitives';

export default function OAuthCallback() {
  const url = Linking.useLinkingURL();
  const handled = useRef(false);
  useEffect(() => {
    if (!url || handled.current) return;
    handled.current = true;
    completeAuthRedirect(url);
    // Return to the form while it exchanges the code. It owns success and error navigation.
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [url]);
  return <Spinner />;
}
