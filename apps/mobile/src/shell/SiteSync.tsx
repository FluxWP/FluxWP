// Keeps menus, tabs and screen definitions in step with the site. `/sync` carries digests of /me, /config and
// /manifest; a digest other than the cached one (new menu item, plugin settings, plugin update) reloads that part
// at once instead of after the 5 minute cache. Each digest is asked for once, so a site whose digest never settles
// cannot start a request loop.
import { useEffect, useRef } from 'react';
import { qk, useManifest, useMe, useScope, useSiteConfig, useSync } from '@fluxwp/runtime';

export function SiteSync() {
  const { client } = useScope();
  const me = useMe().data;
  const config = useSiteConfig().data?.hash;
  const manifest = useManifest().data?.hash;
  const hashes = useSync(!!me).data?.hashes;
  const asked = useRef<Record<string, string>>({});

  useEffect(() => {
    if (!hashes) return;
    const cached: Record<string, string | undefined> = { me: me?.hashes?.me, config, manifest };
    for (const part of ['me', 'config', 'manifest'] as const) {
      const now = hashes[part];
      if (!now || !cached[part] || now === cached[part] || asked.current[part] === now) continue;
      asked.current[part] = now;
      void client.invalidateQueries({ queryKey: qk[part]() });
    }
  }, [client, hashes, me?.hashes?.me, config, manifest]);

  return null;
}
