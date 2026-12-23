// Application › Menu: the app menu is the role menu of Flux Admin; this lists the items hidden on some platform.
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxAppAdminMenu } from '@fluxwp/graphql/operations';
import type { FlxAppAdminMenuQuery } from '@fluxwp/graphql/types';
import { Loading, type DataTableColumn } from '@fluxwp/ui';
import { Badge, Button } from '@fluxwp/ui/reui';
import { Callout, Section } from '../panelParts';
import { Lead, List, LoadError, useScreen } from './common';

type Row = FlxAppAdminMenuQuery['flxAppAdminMenu']['rows'][number];

export function MenuTab() {
  const { t } = useScreen();
  const q = useFlxQuery(FlxAppAdminMenu, {});
  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <LoadError error={q.error} />;
  const m = q.data.flxAppAdminMenu;
  const columns: DataTableColumn<Row>[] = [
    { id: 'menu', label: t('Menu'), minPreset: 'simple', render: (r) => <strong>{r.menu}</strong> },
    { id: 'role', label: t('Role'), minPreset: 'simple', render: (r) => r.role },
    ...m.platforms.map(
      (p): DataTableColumn<Row> => ({
        id: p.key,
        label: p.label,
        minPreset: 'simple',
        render: (r) => {
          const visible = r.platforms.find((x) => x.key === p.key)?.visible ?? true;
          return <Badge variant={visible ? 'success-light' : 'secondary'}>{visible ? t('Visible') : t('Hidden')}</Badge>;
        },
      }),
    ),
  ];
  return (
    <>
      <Section title={t('Menu')}>
        <Lead>
          {t("The app's side menu is the same as the panel menu for the user's role (order, groups, names, hidden items). Whether each item shows on web, mobile or desktop is chosen in the menu editor. An item with Web off shows only in the app.")}
        </Lead>
        {!m.available || !m.editorUrl ? (
          <Callout>{t('Platform selection needs Flux Admin 1.3.0 or later.')}</Callout>
        ) : (
          <div className="flxpp-row">
            <Button asChild>
              <a href={m.editorUrl}>{t('Open menu editor')}</a>
            </Button>
          </div>
        )}
      </Section>
      {m.available && m.editorUrl && <List<Row> id="flxas-menu" title={t('Items hidden by platform')} rows={m.rows} rowId={(r) => String(m.rows.indexOf(r))} columns={columns} empty={t('None: every item shows everywhere.')} />}
    </>
  );
}
