// Templates (page-templates.php, ecards.php): the cards, moving a template between sites and the ready-made e-cards.
// The editor is in TemplateEditor.tsx.
import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Award, Copy, Download, Eye, EyeOff, Plus, Trash2, Upload } from 'lucide-react';
import { ListPages, Loading, listPerPage } from '@fluxwp/ui';
import { Button, Card, DropdownMenuItem, Input } from '@fluxwp/ui/reui';
import { useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxCertificateEcardsImport, FlxCertificateTemplateDelete, FlxCertificateTemplateDuplicate, FlxCertificateTemplateImport, FlxCertificateTemplateSetStatus, FlxCertificateTemplates } from '@fluxwp/graphql/operations';
import type { FlxCertificateTemplatesQuery } from '@fluxwp/graphql/types';
import { useHost } from '../host';
import { EmptyBox, RowMenu, Section } from '../parts';
import type { Translate } from './i18n';
import { HeadActions, Link, LoadError, PER_PAGE, State, afterOf, ask, errText, useGo, useHead, type Notice } from './shared';
import { uploadFile } from './upload';

type Tn = (single: string, plural: string, n: number) => string;
type Row = FlxCertificateTemplatesQuery['flxCertificateTemplates']['nodes'][number];
type Ecards = NonNullable<FlxCertificateTemplatesQuery['flxCertificateEcards']>;
type Props = { t: Translate; tn: Tn; onNotice: (n: Notice | null) => void };

/** Runs a change, reports it and reloads what shows templates (the list, new certificate, filters). */
function useRun(t: Translate, onNotice: Props['onNotice']) {
  const qc = useQueryClient();
  const { scope } = useGraphQL();
  const [busy, setBusy] = useState(false);
  const run = async (change: () => Promise<{ errors?: ReadonlyArray<{ message: string }>; done?: () => void } | null | undefined>) => {
    setBusy(true);
    onNotice(null);
    try {
      const res = await change();
      if (!res || res.errors?.length) {
        onNotice({ kind: 'bad', text: errText(res?.errors) || t('Something went wrong.') });
        return;
      }
      void qc.invalidateQueries({ queryKey: [scope, 'gql'] });
      res.done?.();
    } catch (e) {
      onNotice({ kind: 'bad', text: e instanceof Error ? e.message : t('Something went wrong.') });
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}

export function Templates({ t, tn, onNotice }: Props) {
  const [per, setPer] = useState(() => listPerPage('flxs-templates', 20));
  const [page, setPage] = useState(1);
  const list = useFlxQuery(FlxCertificateTemplates, { first: per, after: afterOf((page - 1) * per) }, { placeholderData: (old) => old });
  const rows = list.data?.flxCertificateTemplates.nodes ?? [];
  const total = list.data?.flxCertificateTemplates.totalCount ?? 0;
  const ecards = list.data?.flxCertificateEcards;
  useHead(t('Templates'), t('A template is a background (a PDF or a picture) and the fields printed on it. Upload the PDF you made in Canva or elsewhere and drag the name, the date and the other fields into place.'));
  if (list.isLoading) return <Loading />;
  if (!list.data) return <LoadError t={t} error={list.error ?? new Error(t('Something went wrong.'))} onRetry={() => void list.refetch()} />;
  return (
    <>
      <HeadActions>
        <Link variant="default" to="templates/new">
          <Plus aria-hidden="true" />
          {t('New template')}
        </Link>
      </HeadActions>
      {list.isError ? <LoadError t={t} error={list.error} onRetry={() => void list.refetch()} /> : null}
      {rows.length ? (
        <div className="flxs-tplgrid" aria-busy={list.isFetching}>
          {rows.map((row) => (
            <TemplateCard key={row.databaseId} t={t} tn={tn} row={row} onNotice={onNotice} />
          ))}
        </div>
      ) : (
        <Section>
          <div className="flxs-none">
            <EmptyBox icon={Award} title={t('There is no template yet. Certificates are made from a template.')} />
            <Link variant="default" to="templates/new">
              {t('Create the first template')}
            </Link>
          </div>
        </Section>
      )}
      {total > PER_PAGE[0]! ? (
        <ListPages
          id="flxs-templates"
          total={total}
          per={per}
          page={page}
          options={PER_PAGE}
          onPage={setPage}
          onPer={(n) => {
            setPer(n);
            setPage(1);
          }}
        />
      ) : null}
      {ecards ? <EcardsBox t={t} ecards={ecards} onNotice={onNotice} /> : null}
      <ImportBox t={t} onNotice={onNotice} />
    </>
  );
}

function TemplateCard({ t, tn, row, onNotice }: Props & { row: Row }) {
  const go = useGo();
  const { busy, run } = useRun(t, onNotice);
  const duplicate = useFlxMutation(FlxCertificateTemplateDuplicate);
  const setStatus = useFlxMutation(FlxCertificateTemplateSetStatus);
  const remove = useFlxMutation(FlxCertificateTemplateDelete);
  const id = row.databaseId;
  const active = row.status === 'ACTIVE';
  const copy = () =>
    run(async () => {
      const res = (await duplicate.mutateAsync({ input: { id } })).flxCertificateTemplateDuplicate;
      const made = res?.template?.databaseId;
      return res && { errors: res.errors, done: () => made && go('templates/' + made, { kind: 'ok', text: t('Copied as an inactive template. Change it and make it active.') }) };
    });
  const toggle = () =>
    run(async () => {
      const res = (await setStatus.mutateAsync({ input: { id, status: active ? 'INACTIVE' : 'ACTIVE' } })).flxCertificateTemplateSetStatus;
      return res && { errors: res.errors, done: () => onNotice({ kind: 'ok', text: active ? t('“%s” is inactive now.', row.name) : t('“%s” is active now.', row.name) }) };
    });
  const del = async () => {
    if (!(await ask(t('Delete the template “%s”?', row.name), true))) return;
    await run(async () => {
      const res = (await remove.mutateAsync({ input: { id } })).flxCertificateTemplateDelete;
      return res && { errors: res.errors, done: () => onNotice({ kind: 'ok', text: t('Template deleted.') }) };
    });
  };
  return (
    <Card role="article" className={'flxs-tplcard' + (active ? '' : ' is-off')}>
      <Link to={'templates/' + id} className="flxs-tplcard__img" label={t('Edit') + ': ' + row.name}>
        {row.thumbUrl ? (
          <img src={row.thumbUrl} alt="" loading="lazy" />
        ) : (
          <span className="flxs-tplcard__none">
            <Award size={36} aria-hidden="true" />
            <small>{t('The preview is made when you save it')}</small>
          </span>
        )}
      </Link>
      <div className="flxs-tplcard__body">
        <div className="flxpt-row is-tight">
          <strong>{row.name}</strong>
          <State of={active ? 'active' : 'inactive'}>{active ? t('Active') : t('Inactive')}</State>
          {row.donor.selectable ? <State of="info">{t('On donation page')}</State> : null}
        </div>
        <small>
          {tn('%s field', '%s fields', row.fieldCount)} · {tn('%s certificate', '%s certificates', row.certificates)}
        </small>
        <div className="flxpt-row">
          <Link variant="outline" size="sm" to={'templates/' + id}>
            {t('Edit')}
          </Link>
          <Button variant="outline" size="sm" type="button" disabled={busy} onClick={() => void toggle()}>
            {active ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
            {active ? t('Make inactive') : t('Make active')}
          </Button>
          <RowMenu label={t('Actions')} name={row.name} disabled={busy}>
            <DropdownMenuItem onSelect={() => void copy()}>
              <Copy aria-hidden="true" />
              {t('Duplicate')}
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <a href={row.exportUrl} download>
                <Download aria-hidden="true" />
                {t('Export')}
              </a>
            </DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onSelect={() => void del()}>
              <Trash2 aria-hidden="true" />
              {t('Delete')}
            </DropdownMenuItem>
          </RowMenu>
        </div>
      </div>
    </Card>
  );
}

function EcardsBox({ t, ecards, onNotice }: { t: Translate; ecards: Ecards; onNotice: Props['onNotice'] }) {
  const { busy, run } = useRun(t, onNotice);
  const add = useFlxMutation(FlxCertificateEcardsImport);
  const start = async () => {
    if (!(await ask(t('Add the missing e-card designs as inactive templates?')))) return;
    await run(async () => {
      const res = (await add.mutateAsync({ input: {} })).flxCertificateEcardsImport;
      const text = res?.added ? t('%d e-card designs were added as inactive templates. Designs you activate can be picked on the donation page.', res.added) : t('All e-card designs are already added.');
      return res && { errors: res.errors, done: () => onNotice({ kind: 'ok', text }) };
    });
  };
  return (
    <Section title={t('Ready-made e-cards')} description={t('(%1$d/%2$d added)', ecards.added, ecards.total)}>
      <div className="flxpt-row">
        {ecards.added < ecards.total ? (
          <Button variant="outline" type="button" disabled={busy} onClick={() => void start()}>
            <Plus aria-hidden="true" />
            {busy ? t('Importing…') : t('Import')}
          </Button>
        ) : null}
        <Button asChild variant="outline">
          <a href={ecards.zipUrl} download>
            <Download aria-hidden="true" />
            {t('Download images as zip')}
          </a>
        </Button>
      </div>
    </Section>
  );
}

function ImportBox({ t, onNotice }: { t: Translate; onNotice: Props['onNotice'] }) {
  const host = useHost();
  const go = useGo();
  const { busy, run } = useRun(t, onNotice);
  const add = useFlxMutation(FlxCertificateTemplateImport);
  const input = useRef<HTMLInputElement>(null);
  const start = async () => {
    const file = input.current?.files?.[0];
    if (!file) {
      onNotice({ kind: 'bad', text: t('Choose a file.') });
      return;
    }
    await run(async () => {
      const uploadId = await uploadFile(host.client, 'template', file, file.name);
      const res = (await add.mutateAsync({ input: { uploadId } })).flxCertificateTemplateImport;
      const made = res?.template?.databaseId;
      return res && { errors: res.errors, done: () => made && go('templates/' + made, { kind: 'ok', text: t('Template imported as an inactive one. Check it and make it active.') }) };
    });
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void start();
      }}
    >
      <Section title={t('Import template')} description={t('(the “Export” file of another site, with its background)')}>
        <div className="flxpt-row flxs-import">
          <Input ref={input} type="file" accept=".json,application/json" aria-label={t('Template file')} />
          <Button variant="outline" type="submit" disabled={busy}>
            <Upload aria-hidden="true" />
            {busy ? t('Importing…') : t('Import')}
          </Button>
        </div>
      </Section>
    </form>
  );
}
