// Flux AI › Settings: providers and API keys (write-only), models, cache and thinking, spending limit, shared chat,
// image and video, web, visuals and logs. Saved through flxAiSettingsUpdate.
import { useQueryClient } from '@tanstack/react-query';
import { Fragment, useEffect, useMemo, useState, type FormEvent } from 'react';
import { FlxAiModelTest, FlxAiRenderTest, FlxAiSettingsScreen, FlxAiSettingsUpdate } from '@fluxwp/graphql/operations';
import type { FlxAiCacheMode, FlxAiChatMode, FlxAiEffort, FlxAiLimitAction, FlxAiSettingsScreenQuery } from '@fluxwp/graphql/types';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { Check, Loading } from '@fluxwp/ui';
import { Alert, AlertDescription, Button, Field, Input, SaveBar, SelectField, SelectOption, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, Textarea } from '@fluxwp/ui/reui';
import { Failed, NoticeBar, Section, errText, useAi, useLeaveGuard, type Notice } from './common';
import { ModelInput } from './ModelInput';

type Data = FlxAiSettingsScreenQuery;
type Form = Omit<Data['flxAiSettings'], '__typename' | 'sourceModels'> & { sourceModels: Record<string, string> };

function toForm(s: Data['flxAiSettings']): Form {
  const sourceModels: Record<string, string> = {};
  for (const m of s.sourceModels) sourceModels[m.source] = m.model;
  const { sourceModels: _drop, ...rest } = s as Data['flxAiSettings'] & { __typename?: string };
  void _drop;
  return { ...rest, sourceModels } as Form;
}

/** Placeholder of an empty key field (the shape of the key). */
const KEY_PLACEHOLDER: Record<string, string> = { key_openrouter: 'sk-or-…', key_anthropic: 'sk-ant-…', key_openai: 'sk-…', key_gemini: 'AIza…', key_evolink: 'sk-…' };

/** Where to get the main provider keys (the catalog leaves these empty). */
function KEY_HELP(name: string, t: (s: string) => string): string {
  if (name === 'key_openrouter') return t('openrouter.ai › Keys. Hundreds of models with one key; actual cost is reported with every request.');
  if (name === 'key_anthropic') return t('console.anthropic.com › API Keys. Claude models are listed with the "claude:" prefix.');
  return '';
}

export function Settings() {
  const { t, num } = useAi();
  const { scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxAiSettingsScreen, {});
  const [form, setForm] = useState<Form | null>(null);
  const [keys, setKeys] = useState<Record<string, string>>({});
  const [clear, setClear] = useState<Record<string, boolean>>({});
  const [renderPass, setRenderPass] = useState('');
  const [utilitiesKey, setUtilitiesKey] = useState('');
  const [notice, setNotice] = useState<Notice | null>(null);
  const [test, setTest] = useState<{ kind: 'ok' | 'err'; text: string; image?: string; render?: boolean } | null>(null);

  useEffect(() => {
    if (q.data && !form) setForm(toForm(q.data.flxAiSettings));
  }, [q.data, form]);

  const save = useFlxMutation(FlxAiSettingsUpdate, {
    onSuccess: (r) => {
      const p = r.flxAiSettingsUpdate;
      if (!p || p.errors.length) return setNotice({ kind: 'error', text: p?.errors.map((e) => e.message).join(' ') || t('The action could not be completed.') });
      if (q.data && p.settings) qc.setQueryData(flxQueryKey(scope, FlxAiSettingsScreen, {}), { ...q.data, flxAiSettings: p.settings, flxAiSecrets: p.secrets });
      if (p.settings) setForm(toForm(p.settings));
      setKeys({});
      setClear({});
      setRenderPass('');
      setUtilitiesKey('');
      setNotice({ kind: 'success', text: t('Settings saved.') });
    },
    onError: (e) => setNotice({ kind: 'error', text: errText(e, t('The action could not be completed.')) }),
  });
  const modelTest = useFlxMutation(FlxAiModelTest, {
    onSuccess: (r) => {
      const p = r.flxAiModelTest;
      setTest(p?.errors.length ? { kind: 'err', text: p.errors.map((e) => e.message).join(' ') } : { kind: 'ok', text: t('%s (%s ms)', p?.result?.text ?? '', num(p?.result?.ms ?? 0)) });
    },
    onError: (e) => setTest({ kind: 'err', text: errText(e, t('The action could not be completed.')) }),
  });
  const renderTest = useFlxMutation(FlxAiRenderTest, {
    onSuccess: (r) => {
      const p = r.flxAiRenderTest;
      setTest(p?.errors.length ? { kind: 'err', text: p.errors.map((e) => e.message).join(' '), render: true } : { kind: 'ok', text: t('Rendered via %s in %s ms.', p?.result?.via ?? '', num(p?.result?.ms ?? 0)), image: p?.result?.image, render: true });
    },
    onError: (e) => setTest({ kind: 'err', text: errText(e, t('The action could not be completed.')), render: true }),
  });

  const saved = useMemo(() => (q.data ? JSON.stringify(toForm(q.data.flxAiSettings)) : ''), [q.data]);
  const dirty = !!form && (JSON.stringify(form) !== saved || !!renderPass || !!utilitiesKey || Object.values(keys).some(Boolean) || Object.values(clear).some(Boolean));
  useLeaveGuard(dirty);

  if (q.isLoading || !form) return q.isError ? <Failed error={q.error} /> : <Loading />;
  const data = q.data!;
  const o = data.flxAiSettingsOptions;
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => (f ? { ...f, [k]: v } : f));
  const secret = (name: string) => data.flxAiSecrets.find((s) => s.name === name);

  type NumberKey = { [K in keyof Form]: Form[K] extends number ? K : never }[keyof Form];
  type SwitchKey = { [K in keyof Form]: Form[K] extends boolean ? K : never }[keyof Form];

  // Plain calls, not components: a component made anew on every render loses the focus after each typed character.
  const number = (k: NumberKey, label: string, limits: { min: number; max?: number; step?: number }, help?: string, unit?: string) => {
    if (!unit)
      return (
        <Field key={k} layout="row" label={label} help={help}>
          <Input className="flxai-short" type="number" {...limits} value={form[k]} onChange={(e) => set(k, Number(e.target.value))} />
        </Field>
      );
    return (
      <Field key={k} layout="row" group label={label} help={help}>
        <span className="flxai-unit">
          <span aria-hidden="true">{unit}</span>
          <Input aria-label={label} className="flxai-short" type="number" {...limits} value={form[k]} onChange={(e) => set(k, Number(e.target.value))} />
        </span>
      </Field>
    );
  };
  const check = (k: SwitchKey, label: string, text: string) => (
    <Field key={k} layout="row" group label={label}>
      <Check checked={form[k]} onChange={(v) => set(k, v)}>
        {text}
      </Check>
    </Field>
  );
  const model = (value: string, onChange: (v: string) => void, label: string, placeholder?: string, help?: string) => (
    <Field layout="row" label={label} help={help}>
      <ModelInput value={value} onValueChange={onChange} placeholder={placeholder} />
    </Field>
  );
  /** A saved key is never sent to the browser: the field shows that one is saved, and an empty field keeps it. */
  const keyRow = (name: string) => {
    const s = secret(name);
    if (!s) return null;
    const label = t('%s API key', s.label);
    return (
      <Field key={name} layout="row" group label={label} help={s.fromConfig ? t('Set in wp-config.php; remove it there.') : s.help || KEY_HELP(name, t) || undefined}>
        <Input
          type="password"
          autoComplete="new-password"
          aria-label={label}
          value={keys[name] ?? ''}
          placeholder={s.configured ? s.hint : (KEY_PLACEHOLDER[name] ?? '')}
          disabled={s.fromConfig || clear[name]}
          onChange={(e) => setKeys((k) => ({ ...k, [name]: e.target.value }))}
        />
        {s.configured && !s.fromConfig && (
          <Check checked={!!clear[name]} onChange={(v) => setClear((c) => ({ ...c, [name]: v }))}>
            {t('Remove')}
          </Check>
        )}
      </Field>
    );
  };
  const result = (render: boolean) =>
    test &&
    !!test.render === render && (
      <Alert variant={test.kind === 'ok' ? 'success' : 'destructive'} role="status">
        <AlertDescription>
          {test.text}
          {test.image && <img className="flxai-test-img" src={test.image} alt="" />}
        </AlertDescription>
      </Alert>
    );

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const secrets = data.flxAiSecrets
      .map((s) => ({ name: s.name, value: keys[s.name] ?? '', clear: !!clear[s.name] }))
      .concat(renderPass ? [{ name: 'key_render', value: renderPass, clear: false }] : [])
      .concat(utilitiesKey ? [{ name: 'key_utilities', value: utilitiesKey, clear: false }] : [])
      .filter((s, i, a) => (s.value || s.clear) && a.findIndex((x: { name: string }) => x.name === s.name) === i);
    const { sourceModels, ...rest } = form;
    save.mutate({
      input: {
        ...rest,
        sourceModels: Object.entries(sourceModels).map(([source, model]) => ({ source, model })),
        secrets,
      },
    });
  };

  const group = (g: string) => data.flxAiSecrets.filter((s) => s.group === g.toUpperCase());

  const lines = (text: string) => <p className="flxai-note">{text}</p>;

  return (
    <form className="flxai-stack" noValidate onSubmit={submit}>
      <NoticeBar notice={notice} onClose={() => setNotice(null)} t={t} />
      {o.cloud && (
        <Section title={t('Flux Cloud AI credits')}>
          {lines(t("This site is connected to a FluxWP account. Without your own key, AI runs on the account's monthly AI credits (1 credit = $0.001 of model cost)."))}
          {!o.cloud.on ? (
            <Alert variant="warning" role="status">
              <AlertDescription>{t('Flux Cloud does not offer AI credits right now; enter your own key below.')}</AlertDescription>
            </Alert>
          ) : (
            <>
              <Alert variant={o.cloud.left === 0 ? 'destructive' : 'success'} role="status">
                <AlertDescription>
                  <span>
                    {o.cloud.monthly < 0
                      ? t('Unlimited credits. This site used %s this month.', num(o.cloud.siteUsed))
                      : t('%s of %s monthly credits used, %s left. This site used %s.', num(o.cloud.used), num(o.cloud.monthly), num(o.cloud.left), num(o.cloud.siteUsed))}
                    {o.cloud.bonus > 0 && ' ' + t('Bought credits left: %s.', num(o.cloud.bonus))}
                    {o.cloud.resets > 0 && ' ' + t('Renews on %s.', new Date(o.cloud.resets * 1000).toLocaleDateString())}{' '}
                    {o.cloud.buyUrl && (
                      <a href={o.cloud.buyUrl} target="_blank" rel="noopener noreferrer">
                        {t('Buy credits or change plan')}
                      </a>
                    )}
                  </span>
                </AlertDescription>
              </Alert>
              {o.cloud.basic && lines(t('Your plan includes basic models only (such as Haiku and Gemini Flash).'))}
            </>
          )}
          <Field layout="row" label={t('Use the account credits')} help={o.cloud.active ? t('The default model runs on the account credits now.') : t('The default model runs on your own key now.')}>
            <SelectField value={form.cloudAi} onValueChange={(v) => set('cloudAi', v)}>
              <SelectOption value="auto">{t('When this site has no key of its own (recommended)')}</SelectOption>
              <SelectOption value="always">{t('Always, even when a key is entered')}</SelectOption>
              <SelectOption value="off">{t('Never, only my own keys')}</SelectOption>
            </SelectField>
          </Field>
        </Section>
      )}

      <Section title={t('Providers')}>
        {group('provider').map((s) => keyRow(s.name))}
        <Field layout="row" label={t('Anthropic workspace ID')} help={t('Only needed when the key is not tied to a workspace (if the error asks for "anthropic-workspace-id").')}>
          <Input value={form.anthropicWorkspace} placeholder="wrkspc_…" onChange={(e) => set('anthropicWorkspace', e.target.value)} />
        </Field>
      </Section>

      <Section title={t('Models')}>
        <Field layout="row" group label={t('Default model')} help={t('Used when a plugin does not specify its own model.') + (o.defaultModel ? ' ' + t('Empty uses %s.', o.defaultModel) : '')}>
          <div className="flxai-withbtn">
            <ModelInput aria-label={t('Default model')} value={form.model} onValueChange={(v) => set('model', v)} placeholder={o.defaultModel} />
            <Button type="button" variant="outline" disabled={modelTest.isPending} onClick={() => modelTest.mutate({ input: { model: form.model } })}>
              {t('Test')}
            </Button>
          </div>
        </Field>
        {result(false)}
        {model(form.chatModel, (v) => set('chatModel', v), t('Chat model'), t('Default'), t('Choose a model that supports tools.'))}
        {model(form.titleModel, (v) => set('titleModel', v), t('Chat title model'), t('Chat model'), t('A cheap model is enough for automatic chat titles.'))}
        <h3 className="flxai-subhead">{t('Per-plugin model')}</h3>
        {lines(t("Used when the plugin's request names no model; empty means the default."))}
        {data.flxAiSettings.sourceModels.map((m) => (
          <Fragment key={m.source}>{model(form.sourceModels[m.source] ?? '', (v) => set('sourceModels', { ...form.sourceModels, [m.source]: v }), m.label, t('Default'))}</Fragment>
        ))}
      </Section>

      <Section title={t('Cache and thinking')}>
        <Field layout="row" label={t('Claude prompt cache')} help={t('When the same instructions and tools are sent again most of the input cost drops (read 0.1x; write 5 min 1.25x, 1 hour 2x). Plugins can override per request. OpenRouter caching is automatic at the provider.')}>
          <SelectField value={form.cache} onValueChange={(v) => set('cache', v as FlxAiCacheMode)}>
            <SelectOption value="OFF">{t('Off')}</SelectOption>
            <SelectOption value="FIVE_MINUTES">{t('On, 5 minutes')}</SelectOption>
            <SelectOption value="ONE_HOUR">{t('On, 1 hour')}</SelectOption>
          </SelectField>
        </Field>
        <Field layout="row" label={t('Claude effort')}>
          <SelectField value={form.effort} onValueChange={(v) => set('effort', v as FlxAiEffort)}>
            <SelectOption value="LOW">{t('Low: fast and cheap')}</SelectOption>
            <SelectOption value="MEDIUM">{t('Medium')}</SelectOption>
            <SelectOption value="HIGH">{t('High: thinks deeper')}</SelectOption>
          </SelectField>
        </Field>
        {check('thinking', t('Thinking steps'), t("Show the model's thinking summary in chat"))}
      </Section>

      <Section title={t('Spending limit')}>
        {number('limitDay', t('Daily (resets every day at 00:00)'), { min: 0, step: 0.01 }, t('0 = unlimited'), '$')}
        {number('limitWeek', t('Weekly (resets on Monday)'), { min: 0, step: 0.01 }, t('0 = unlimited'), '$')}
        {number('limitMonth', t('Monthly (resets on the 1st)'), { min: 0, step: 0.01 }, t('0 = unlimited'), '$')}
        <Field layout="row" group label={t('When the limit is reached')}>
          {(
            [
              ['BLOCK', t('Stop requests (plugins switch to their fallback behaviour)')],
              ['WARN', t('Warn only')],
            ] as [FlxAiLimitAction, string][]
          ).map(([v, label]) => (
            <Check key={v} radio name="flxai-limit-action" checked={form.limitAction === v} onChange={() => set('limitAction', v)}>
              {label}
            </Check>
          ))}
        </Field>
        {number('limitWarnPct', t('Warning threshold'), { min: 10, max: 99 }, undefined, '%')}
        {check('limitNotify', t('Notifications'), t('Email the admin at the threshold and when reached'))}
      </Section>

      <Section title={t('Shared chat')}>
        <Field layout="row" group label={t('Who can use it')} help={t('Everyone only uses tools their own capabilities allow. Individual users can also be given the "flxai_chat" capability.')}>
          <div className="flxai-checks">
            {o.roles.map((r) => (
              <Check key={r.id} checked={form.chatRoles.includes(r.id)} onChange={(v) => set('chatRoles', v ? [...form.chatRoles, r.id] : form.chatRoles.filter((x) => x !== r.id))}>
                {r.label}
              </Check>
            ))}
          </div>
        </Field>
        <Field layout="row" group label={t('Where to show')}>
          <div className="flxai-checks">
            <Check checked={form.chatAdmin} onChange={(v) => set('chatAdmin', v)}>
              {t('Admin panel')}
            </Check>
            <Check checked={form.chatFront} onChange={(v) => set('chatFront', v)}>
              {t('Site (for logged-in permitted users)')}
            </Check>
          </div>
        </Field>
        <Field layout="row" label={t('Default layout')} help={t('Users can switch from the panel; the choice stays in their browser.')}>
          <SelectField value={form.chatMode} onValueChange={(v) => set('chatMode', v as FlxAiChatMode)}>
            <SelectOption value="BUBBLE">{t('Floating window')}</SelectOption>
            <SelectOption value="DOCK">{t('Docked right (pushes the page)')}</SelectOption>
            <SelectOption value="PAGE">{t('Full screen')}</SelectOption>
          </SelectField>
        </Field>
        {number('chatMaxRounds', t('Max steps per turn'), { min: 2, max: 30 })}
        {number('chatHistory', t('Max messages sent to the model'), { min: 6, max: 200 })}
        <Field layout="row" label={t('Extra instructions')}>
          <Textarea rows={5} value={form.chatInstructions} placeholder={t('E.g. Use a formal tone; always create new pages as drafts.')} onChange={(e) => set('chatInstructions', e.target.value)} />
        </Field>
        {check('chatWidgets', t('Visuals'), t('Let the model draw tables, cards, diagrams and charts as visuals'))}
      </Section>

      <Section title={t('Image and video generation')}>
        {lines(t('Plugins that generate images and video (Flux Studio etc.) use these keys. In automatic mode the first provider with a key for the model is used; a request that may have been charged is never resent to another provider. The spending limit and Logs apply here too.'))}
        {group('media').map((s) => keyRow(s.name))}
        {(
          [
            ['mediaImageModel', 'IMAGE', t('Default image model')],
            ['mediaVideoModel', 'VIDEO', t('Default video model')],
          ] as const
        ).map(([k, kind, label]) => (
          <Field key={k} layout="row" label={label}>
            <SelectField value={form[k]} onValueChange={(v) => set(k, v)}>
              {o.mediaModels
                .filter((m) => m.kind === kind)
                .map((m) => (
                  <SelectOption key={m.id} value={m.id}>
                    {m.label}
                  </SelectOption>
                ))}
            </SelectField>
          </Field>
        ))}
        {check('imageToolOn', t('Image tool'), t('Chat and agents may generate images with the default image model (flxai_image_generate; each image is charged and counted in the spending limit)'))}
        <Field layout="row" group label={t('Model › provider')}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('Model')}</TableHead>
                <TableHead>{t('Order')}</TableHead>
                <TableHead>{t('Automatic')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {o.mediaModels.map((m) => (
                <TableRow key={m.id}>
                  <TableCell>{m.label + (m.kind === 'VIDEO' ? ' · ' + t('video') : '')}</TableCell>
                  <TableCell>{m.routes.map((r) => o.mediaProviders.find((p) => p.id === r)?.label ?? r).join(' → ')}</TableCell>
                  <TableCell>{m.auto ? (o.mediaProviders.find((p) => p.id === m.auto)?.label ?? m.auto) : <span className="flxai-note">{t('No key')}</span>}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Field>
        {number('mediaDays', t('Job records'), { min: 7, max: 1825 }, t('days kept (generated files are not deleted)'))}
      </Section>

      <Section title={t('Web')}>
        {lines(t('Chat, scheduled tasks and agents can search the web and read public pages. Page content is treated as data, never as instructions. Local and private network addresses cannot be read.'))}
        {check('webOn', t('Web search'), t('Allow the flxai_web_search tool'))}
        {check('webFetchOn', t('Read web pages'), t('Allow the flxai_web_fetch tool (no key needed)'))}
        {check('shellOn', t('Virtual shell'), t('Allow the flxai_sh tool: shell-like commands (ls, grep, sed, jq, curl…) on the workspace files. No real processes; the workspace rules apply.'))}
        {group('web').map((s) => keyRow(s.name))}
        <Field layout="row" label={t('Search provider')}>
          <SelectField value={form.webProvider} onValueChange={(v) => set('webProvider', v)}>
            <SelectOption value="auto">{t('Automatic (the first provider with a key)')}</SelectOption>
            {o.webProviders.map((p) => (
              <SelectOption key={p.id} value={p.id}>
                {p.label}
              </SelectOption>
            ))}
          </SelectField>
        </Field>
        {number('webSearchMonth', t('Monthly search limit'), { min: 0 }, t('0 = unlimited. Used this month: %s.', num(o.webMonthCount)))}
        {number('webSearchCost', t('Cost per 1,000 searches'), { min: 0, step: 0.01 }, t('Above 0 each search is logged and counted in the spending limit.'), '$')}
      </Section>

      <Section title={t('Visuals')}>
        {lines(t('Visuals (tables, cards, diagrams, charts) become images for WhatsApp, PDFs and e-mails. Flux Utilities is tried first (no browser needed, works on shared hosting), then Gotenberg; with neither the server tries a local renderer.'))}
        <Field layout="row" label={t('Flux Utilities address')} help={t('The same service as the QR scan; it turns HTML into PNG and PDF.')}>
          <Input type="url" value={form.utilitiesUrl} placeholder="https://" onChange={(e) => set('utilitiesUrl', e.target.value)} />
        </Field>
        <Field layout="row" group label={t('Flux Utilities key')}>
          <div className="flxai-withbtn">
            <Input type="password" autoComplete="new-password" aria-label={t('Flux Utilities key')} value={utilitiesKey} placeholder={secret('key_utilities')?.configured ? secret('key_utilities')?.hint : ''} onChange={(e) => setUtilitiesKey(e.target.value)} />
            <Button
              type="button"
              variant="outline"
              disabled={renderTest.isPending}
              onClick={() => renderTest.mutate({ input: { kind: 'utilities', url: form.utilitiesUrl, pass: utilitiesKey, width: form.renderWidth, height: form.renderHeight, scale: form.renderScale } })}
            >
              {t('Test')}
            </Button>
          </div>
        </Field>
        {number('renderWidth', t('Image width'), { min: 240, max: 2400, step: 10 }, t('CSS px. Text wraps at this width: narrower means more lines and a taller image.'))}
        {number('renderHeight', t('Image height'), { min: 0, max: 8000, step: 10 }, t('0 = as tall as the content; otherwise the image is cut at this height.'))}
        <Field layout="row" label={t('Sharpness')} help={t('Pixel density: the file is width × this many pixels wide.')}>
          <SelectField value={form.renderScale} onValueChange={(v) => set('renderScale', Number(v))}>
            <SelectOption value={1}>1x</SelectOption>
            <SelectOption value={2}>{t('2x (phones)')}</SelectOption>
            <SelectOption value={3}>3x</SelectOption>
          </SelectField>
        </Field>
        <Field layout="row" label={t('Gotenberg address')}>
          <Input type="url" value={form.renderUrl} placeholder="https://" onChange={(e) => set('renderUrl', e.target.value)} />
        </Field>
        <Field layout="row" label={t('Gotenberg user')}>
          <Input autoComplete="off" value={form.renderUser} onChange={(e) => set('renderUser', e.target.value)} />
        </Field>
        <Field layout="row" group label={t('Gotenberg password')}>
          <div className="flxai-withbtn">
            <Input type="password" autoComplete="new-password" aria-label={t('Gotenberg password')} value={renderPass} placeholder={secret('key_render')?.configured ? secret('key_render')?.hint : ''} onChange={(e) => setRenderPass(e.target.value)} />
            <Button type="button" variant="outline" disabled={renderTest.isPending} onClick={() => renderTest.mutate({ input: { url: form.renderUrl, user: form.renderUser, pass: renderPass } })}>
              {t('Test')}
            </Button>
          </div>
        </Field>
        {!renderTest.isPending && result(true)}
      </Section>

      <Section title={t('Logs')}>
        {number('logDays', t('Keep usage logs'), { min: 0, max: 3650 }, t('days; 0 keeps them forever'))}
        {check('logBodies', t('Content'), t('Also store shortened, masked request and reply content'))}
        {number('logBodyDays', t('Keep content'), { min: 0, max: 3650 }, t('days; 0 keeps it forever'))}
        {check('deleteData', t('On delete'), t('Delete logs and chats when the plugin is deleted'))}
      </Section>

      <SaveBar label={t('Save')} busyLabel={t('Saving…')} busy={save.isPending} dirty={dirty} dirtyLabel={t('Unsaved changes')} />
    </form>
  );
}
