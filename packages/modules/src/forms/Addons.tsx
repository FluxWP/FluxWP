// Forms › Add-ons: the add-ons that ship with Flux Forms (flxFormsAddons). Flux Forms keeps them on and
// downloads nothing; an add-on PHP cannot run says which functions it misses.
import { useFlxQuery } from '@fluxwp/graphql/react';
import { FlxFormsAddons } from '@fluxwp/graphql/operations';
import { Loading } from '@fluxwp/ui';
import { EmptyBox, Note, Section, StatusBadge } from '../parts';
import { FormsError, toneOf, useForms } from './common';

export function AddonsPage() {
  const { t } = useForms();
  const q = useFlxQuery(FlxFormsAddons, {});
  const list = q.data?.flxFormsAddons;
  if (q.isError) return <FormsError error={q.error} retry={() => void q.refetch()} />;
  if (!list) return <Loading />;
  return (
    <>
      <p className="flxpt-muted">{t('These add-ons ship with Flux Forms and are always on. Nothing is downloaded.')}</p>
      {!list.length ? <EmptyBox title={t('No add-ons.')} /> : null}
      <div className="flxfrm-pair">
        {list.map((a) => {
          const blocked = a.disabledFunctions.length > 0 || a.missingFunctions.length > 0;
          const [tone, state] = !a.available ? ['error', t('Files missing')] : blocked ? ['warning', t('Paused')] : a.enabled ? ['ok', t('On')] : ['', t('Off')];
          return (
            <Section key={a.key} title={a.title} actions={<StatusBadge tone={toneOf(tone)}>{state}</StatusBadge>}>
              <p className="flxpt-muted">{a.description}</p>
              {blocked ? (
                <Note kind="bad">
                  <p>
                    <strong>{t('Needs a PHP server change')}</strong> {t('(currently enabled and paused)')}
                  </p>
                  {a.disabledFunctions.length ? (
                    <p>
                      {t('disabled in php.ini:')} <code>{a.disabledFunctions.join(', ')}</code>
                    </p>
                  ) : null}
                  {a.missingFunctions.length ? (
                    <p>
                      {t('not provided by PHP or its required extension:')} <code>{a.missingFunctions.join(', ')}</code>
                    </p>
                  ) : null}
                  <p>{t('Ask your hosting provider to enable it, then refresh this page.')}</p>
                </Note>
              ) : null}
              {!a.available ? <Note kind="bad">{t('The files of this add-on are missing. Reinstall Flux Forms.')}</Note> : null}
            </Section>
          );
        })}
      </div>
    </>
  );
}
