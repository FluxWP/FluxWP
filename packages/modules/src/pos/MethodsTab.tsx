import { useState, type DragEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxPosMethods, FlxPosMethodsUpdate } from '@fluxwp/graphql/operations';
import type { FlxPosMethodsQuery } from '@fluxwp/graphql/types';
import { Check, Loading, usePageHead } from '@fluxwp/ui';
import { Button, Field, SaveBar, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { ArrowDown, ArrowUp, CreditCard, GripVertical, Settings } from 'lucide-react';
import { EmptyBox, Note, Section, StatusBadge, useLeaveGuard, type Tone } from '../parts';
import { CheckoutPreview } from './CheckoutPreview';
import { Failed, msg } from './components';
import type { Method, TabProps } from './types';

const CAPS: Record<string, Tone> = { yes: 'ok', flux: 'ok', page: 'accent' };

export function MethodsTab({ t, say }: TabProps) {
  usePageHead(undefined, t('Drag or use the arrows to change the checkout order.'));
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxPosMethods, {});
  const [order, setOrder] = useState<string[] | null>(null);
  const [on, setOn] = useState<Record<string, boolean>>({});
  const [card, setCard] = useState<string | null>(null);
  const [drag, setDrag] = useState<string | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  const save = useFlxMutation(FlxPosMethodsUpdate, {
    onSuccess: (r) => {
      const p = r.flxPosMethodsUpdate;
      if (!p) return say({ kind: 'bad', text: t('The action could not be completed.') });
      if (p.errors.length) return say({ kind: 'bad', text: p.errors.map((e) => e.message).join(' ') });
      qc.setQueryData<FlxPosMethodsQuery>(flxQueryKey(scope, FlxPosMethods, {}), { flxPosMethods: p.methods });
      setOrder(null);
      setOn({});
      setCard(null);
      say({ kind: 'ok', text: t('Saved. The checkout shows the methods in this order.') });
    },
    onError: (e) => say({ kind: 'bad', text: msg(e, t) }),
  });
  const dirty = order !== null || Object.keys(on).length > 0 || card !== null;
  useLeaveGuard(dirty);

  if (q.isLoading) return <Loading />;
  if (q.isError || !q.data) return <Failed t={t} error={q.error} />;
  const d = q.data.flxPosMethods;
  const byId = new Map(d.methods.map((m) => [m.id, m]));
  const ids = (order ?? d.methods.map((m) => m.id)).filter((id) => byId.has(id));
  const list = ids.map((id) => byId.get(id) as Method);
  const enabled = (m: Method) => on[m.id] ?? m.enabled;

  const move = (id: string, to: number) => {
    const next = ids.filter((x) => x !== id);
    next.splice(Math.max(0, Math.min(to, next.length)), 0, id);
    setOrder(next);
  };
  const onDrop = (e: DragEvent, target: string) => {
    e.preventDefault();
    if (drag && drag !== target) move(drag, ids.indexOf(target));
    setDrag(null);
  };
  const submit = () =>
    save.mutate({
      input: {
        order: ids,
        switches: Object.entries(on).map(([id, enabled]) => ({ id, enabled })),
        ...(card !== null ? { cardMethod: card } : {}),
      },
    });

  const cardIds = new Set([
    'flxpos_card',
    ...d.cardChoices.map((choice) => choice.value).filter((value) => !['auto', 'all', 'flxpos'].includes(value)),
  ]);
  const hidden = (method: Method) => {
    if (card === 'all') return false;
    if (!card || card === 'auto') return method.hidden;
    const selectedId = card === 'flxpos' ? 'flxpos_card' : card;
    return (cardIds.has(method.id) || method.hidden) && method.id !== selectedId;
  };
  const preview = list.filter((m) => enabled(m) && !hidden(m));
  const chosen = preview.find((m) => m.id === pick) ?? preview[0];

  return (
    <div className="flxpos-grid">
      <Section title={t('Payment methods')}>
        {d.blockCheckout && <Note>{t('The checkout page uses the WooCommerce checkout block.')}</Note>}
        {list.length === 0 && <EmptyBox icon={CreditCard} title={t('No payment methods found.')} />}
        <ul className="flxpos-methods">
          {list.map((m, i) => (
            <li
              key={m.id}
              className={'flxpos-method' + (drag === m.id ? ' is-drag' : '') + (enabled(m) ? '' : ' is-off')}
              draggable
              onDragStart={(e) => {
                setDrag(m.id);
                e.dataTransfer.setData('text/plain', m.id);
                e.dataTransfer.effectAllowed = 'move';
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => onDrop(e, m.id)}
              onDragEnd={() => setDrag(null)}
            >
              <GripVertical size={17} className="flxpos-grip" aria-hidden="true" />
              <div className="flxpt-cell">
                <span className="flxpt-row">
                  <strong>{m.title || m.methodTitle}</strong>
                  {m.title && m.methodTitle && m.title !== m.methodTitle && <small>{m.methodTitle}</small>}
                  {m.flux && <StatusBadge tone="accent">FluxWP</StatusBadge>}
                  {m.offline && <StatusBadge>{t('offline')}</StatusBadge>}
                  {hidden(m) && enabled(m) && (
                    <StatusBadge tone="warn" title={t('Another card method is shown at checkout (one-card rule).')}>
                      {t('hidden by the card rule')}
                    </StatusBadge>
                  )}
                </span>
                {m.caps.length > 0 && (
                  <span className="flxpos-caps">
                    {m.caps.map((c) => (
                      <StatusBadge key={c.key} tone={CAPS[c.state.toLowerCase()]} title={[c.help, c.note].filter(Boolean).join(' · ')}>
                        {c.state.toLowerCase() === 'no' ? <s>{c.label}</s> : c.label}
                      </StatusBadge>
                    ))}
                  </span>
                )}
              </div>
              <div className="flxpt-row is-tight">
                <Button type="button" variant="ghost" size="icon-sm" disabled={i === 0} aria-label={t('Move up')} title={t('Move up')} onClick={() => move(m.id, i - 1)}>
                  <ArrowUp aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={i === list.length - 1}
                  aria-label={t('Move down')}
                  title={t('Move down')}
                  onClick={() => move(m.id, i + 1)}
                >
                  <ArrowDown aria-hidden="true" />
                </Button>
                {m.settingsUrl && (
                  <Button asChild variant="ghost" size="icon-sm">
                    <a href={m.settingsUrl} aria-label={t('Settings')} title={t('Settings')}>
                      <Settings aria-hidden="true" />
                    </a>
                  </Button>
                )}
                <Check switch checked={enabled(m)} onChange={(v) => setOn({ ...on, [m.id]: v })} aria-label={m.title || m.methodTitle} />
              </div>
            </li>
          ))}
        </ul>
        {d.cardChoices.length > 1 && (
          <Field
            label={t('Card payments at checkout')}
            help={
              d.cardMethodOwner === 'donate'
                ? t('Flux Donate rule: only one card method is shown so donors do not see two card forms.')
                : t('Only one card method is shown so customers do not see two card forms.')
            }
          >
            <SelectField value={card ?? d.cardMethod} onValueChange={setCard}>
              {d.cardChoices.map((o) => (
                <SelectOption key={o.value} value={o.value}>
                  {o.label}
                </SelectOption>
              ))}
            </SelectField>
          </Field>
        )}
        <SaveBar
          label={t('Save')}
          busyLabel={t('Saving…')}
          busy={save.isPending}
          dirty={dirty}
          dirtyLabel={t('Unsaved changes')}
          onSave={submit}
          resetLabel={t('Undo')}
          onReset={() => {
            setOrder(null);
            setOn({});
            setCard(null);
          }}
        />
      </Section>
      <CheckoutPreview t={t} methods={preview} selected={chosen?.id} onSelect={setPick} checkoutUrl={d.checkoutUrl} />
    </div>
  );
}
