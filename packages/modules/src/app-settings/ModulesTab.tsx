// Application › Modules: which package screens the app shows natively; a module that is off opens as an admin page.
import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxAppAdminModules, FlxAppAdminModulesSave } from '@fluxwp/graphql/operations';
import type { FlxAppAdminModulesQuery } from '@fluxwp/graphql/types';
import { Check, Loading, type DataTableColumn } from '@fluxwp/ui';
import { Badge } from '@fluxwp/ui/reui';
import { FormSave, Lead, List, LoadError, payloadError, useScreen } from './common';

type Mod = FlxAppAdminModulesQuery['flxAppAdminModules'][number];

export function ModulesTab() {
  const { t, tn, told, fail } = useScreen();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxAppAdminModules, {});
  const [on, setOn] = useState<Set<string> | null>(null);
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (q.data && !dirty) setOn(new Set(q.data.flxAppAdminModules.filter((m) => m.on).map((m) => m.id)));
  }, [q.data, dirty]);

  const save = useFlxMutation(FlxAppAdminModulesSave, {
    onSuccess: (r) => {
      const p = r.flxAppAdminModulesSave;
      const err = payloadError(p?.errors);
      if (!p?.modules || err) return fail(err ? new Error(err) : null);
      qc.setQueryData(flxQueryKey(scope, FlxAppAdminModules, {}), { flxAppAdminModules: p.modules });
      setDirty(false);
      told(t('Saved.'));
    },
    onError: fail,
  });

  if (q.isLoading || (!on && !q.isError)) return <Loading />;
  if (q.isError || !q.data || !on) return <LoadError error={q.error} />;
  const mods = q.data.flxAppAdminModules;
  const kinds: Record<string, string> = { manifest: t('Manifest'), native: t('Native screen'), web: t('Web view') };

  const toggle = (id: string, v: boolean) => {
    setOn((o) => {
      const n = new Set(o);
      if (v) n.add(id);
      else n.delete(id);
      return n;
    });
    setDirty(true);
  };
  const columns: DataTableColumn<Mod>[] = [
    {
      id: 'module',
      label: t('Module'),
      minPreset: 'simple',
      className: 'flxas-col-main',
      render: (m) => (
        <span className="flxas-name">
          <Check switch checked={on.has(m.id)} onChange={(v) => toggle(m.id, v)} note={<span className="flxpp-mono">{m.id}</span>}>
            <strong>{m.title}</strong>
          </Check>
          {m.errors.length > 0 && <Badge variant="destructive-light">{t('Manifest error: %s', m.errors.slice(0, 6).join(', '))}</Badge>}
        </span>
      ),
    },
    {
      id: 'kind',
      label: t('In the app'),
      minPreset: 'simple',
      render: (m) => {
        const kind = on.has(m.id) ? m.kind : 'web';
        return (
          <span className="flxpp-row">
            <Badge variant="secondary">{kinds[kind] ?? kind}</Badge>
            {kind === 'manifest' && m.screens > 0 && <span className="flxpp-note">{tn('%d screen', '%d screens', m.screens, m.screens)}</span>}
          </span>
        );
      },
    },
    { id: 'menu', label: t('Menu'), render: (m) => (m.menu ? <span className="flxpp-code">{m.menu}</span> : <span className="flxpp-note">{t('Separate item')}</span>) },
    { id: 'cap', label: t('Capability'), render: (m) => (m.cap ? <span className="flxpp-code">{m.cap}</span> : '—') },
    { id: 'version', label: t('Version'), render: (m) => m.version || '—' },
  ];

  return (
    <form
      className="flxpp-stack"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate({ input: { on: [...on] } });
      }}
    >
      <Lead>
        {t("Plugin screens in the app. Manifest modules are drawn from the same definition on desktop and mobile; native modules open with the app's own screen. A disabled module's menu opens as an admin page in the app. Who sees what follows capabilities and the role menu.")}
      </Lead>
      <List<Mod> id="flxas-modules" title={t('Modules')} rows={mods} rowId={(m) => m.id} columns={columns} empty={t('No modules registered.')} />
      {mods.length > 0 && <FormSave busy={save.isPending} dirty={dirty} />}
    </form>
  );
}
