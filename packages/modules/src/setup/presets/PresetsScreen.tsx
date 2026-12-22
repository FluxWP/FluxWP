// Presets: install a ready-made site setup, see what it changes before it does, undo it. Appearance › Presets and
// FluxWP Panel › Presets open it as a screen; the FluxWP theme shows the same panels as a tab of its settings.
import { useState } from 'react';
import { Screen, type Section } from '@fluxwp/ui';
import { useToasts } from '@fluxwp/ui/reui';
import { useHost } from '../../host';
import { SetupProvider, useSetup } from '../shared';
import { PresetHistory } from './History';
import { PresetList } from './List';
import { PresetPreview } from './Preview';
import { ProfileForm } from './Profile';
import { parsePresetsHash, previewHash, tabHash, useScreenAddress, type PresetsRoute, type PresetsTab } from './route';
import { PresetsProvider } from './shared';
import { PresetTools } from './Tools';
import './presets.css';

export function usePresetSections(): readonly Section<PresetsTab>[] {
  const { t } = useSetup();
  return [
    { id: 'presets', label: t('Presets') },
    { id: 'profile', label: t('Organisation profile') },
    { id: 'history', label: t('History') },
    { id: 'tools', label: t('Export / import') },
  ];
}

/** What presets are, under the heading of the preset list. */
export function usePresetsLead(): string {
  const { t } = useSetup();
  return t(
    'A preset sets up the site in one step: organisation profile, plugin settings, colours, header/footer, templates, pages and menus. Changes you make in the admin are never overwritten; updates are applied below one by one with your approval.',
  );
}

/** The open tab or preview, without a heading. */
export function PresetsBody({ route, go }: { route: PresetsRoute; go: (hash: string) => void }) {
  const { toast, toasts } = useToasts();
  return (
    <PresetsProvider value={{ go, toast }}>
      {route.preview ? (
        <PresetPreview key={previewHash({ ...route.preview, mode: 'APPLY', same: false })} of={route.preview} />
      ) : route.tab === 'profile' ? (
        <ProfileForm />
      ) : route.tab === 'history' ? (
        <PresetHistory />
      ) : route.tab === 'tools' ? (
        <PresetTools />
      ) : (
        <PresetList />
      )}
      {toasts}
    </PresetsProvider>
  );
}

export function PresetsScreen() {
  return (
    <SetupProvider>
      <Presets />
    </SetupProvider>
  );
}

const OWN = ['page'];

function Presets() {
  const host = useHost();
  const { t } = useSetup();
  const lead = usePresetsLead();
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const [address, go] = useScreenAddress(root, { own: OWN });
  const route = parsePresetsHash(address.hash) ?? { tab: 'presets', preview: null };
  return (
    <div ref={setRoot}>
      <Screen
        className="flxk-app flxkp-app flx-reui"
        width="wide"
        icon={host.appIcon}
        title={t('Presets')}
        subtitle={route.tab === 'presets' && !route.preview ? lead : ''}
        sections={{
          label: t('Presets'),
          items: usePresetSections(),
          current: route.tab,
          onChange: (id) => go(tabHash(id)),
          onReselect: (id) => route.preview && go(tabHash(id)),
        }}
      >
        <PresetsBody route={route} go={go} />
      </Screen>
    </div>
  );
}
