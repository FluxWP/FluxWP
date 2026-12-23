// Görev için yapay zekâ: açıklama, ad, alt görev ve yorum özeti önerileri.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, openSanitizedLink, sanitizeHtml } from '@fluxwp/ui';
import { Alert, AlertDescription, Button, Input, Progress, Skeleton } from '@fluxwp/ui/reui';
import { tt } from '../i18n';
import { Ic, richText } from '../ui';
import { bumpCount, copyText, useDr, type Detail } from './state';

const aiPresets = () => [
  { action: 'description', label: tt("Write / improve description"), hint: '' },
  { action: 'description', label: tt("Shorten"), hint: 'Make it shorter and clearer, keep every important point.' },
  { action: 'description', label: tt("Turn into checklist"), hint: 'Turn it into a checklist: <ul data-checklist="1"> with <li data-checked="0"> items.' },
  { action: 'description', label: tt("Fix spelling"), hint: 'Only fix spelling, grammar and punctuation. Keep the meaning, wording and structure.' },
  { action: 'description', label: tt("Add more detail"), hint: 'Make it more detailed: goal, steps and done criteria.' },
  { action: 'title', label: tt("Improve task name"), hint: '' },
  { action: 'subtasks', label: tt("Split into subtasks"), hint: '' },
  { action: 'summary', label: tt("Summarize comments"), hint: '' },
];
export function TaskAi({ task }: { task: Detail }) {
  const d = useDr();
  const { c, D, canEdit: edit, save } = d;
  const { e, ui } = c;
  const st = D.ai!;
  const ask = useRef<HTMLInputElement>(null);
  const titleIn = useRef<HTMLInputElement>(null);
  const [subs, setSubs] = useState<{ on: boolean; t: string }[]>([]);
  useEffect(() => {
    if (st.state === 'result' && st.action === 'subtasks') setSubs((st.result?.items ?? []).map((t) => ({ on: true, t })));
  }, [st.state, st.action, st.result]);
  useEffect(() => {
    if (edit && st.state === 'menu' && !d.mobile) setTimeout(() => ask.current?.focus(), 30);
  }, [st.state, edit, d.mobile]);
  const run = (action: string, hint: string, label: string) => {
    Object.assign(st, { state: 'loading', action, hint, label, result: null, applied: null, error: '' });
    d.render();
    e.api.ai(task.id, action, hint).then(
      (r) => {
        if (D.ai !== st) return;
        st.state = 'result';
        st.result = r;
        d.render();
      },
      (er) => {
        if (D.ai !== st) return;
        st.state = 'error';
        st.error = er instanceof Error ? er.message : String(er);
        d.render();
      },
    );
  };
  const go = () => {
    const v = ask.current?.value.trim();
    if (!v) return;
    const action = st.result && st.action !== 'summary' ? st.action! : 'description';
    run(action, (st.result && st.hint ? st.hint + '\n' : '') + v, v);
  };
  const applied = (msg: string, undo?: () => void) => {
    st.applied = msg;
    st.undo = undo ?? null;
    d.render();
  };
  const askRow = (
    <div className="flxg-ai-ask">
      <Input
        ref={ask}
        type="text"
        aria-label={st.result ? tt("Say what to change… (e.g. make it more formal)") : tt("What should it do? E.g. add the target audience, write as bullet points")}
        placeholder={st.result ? tt("Say what to change… (e.g. make it more formal)") : tt("What should it do? E.g. add the target audience, write as bullet points")}
        onKeyDown={(ev) => ev.key === 'Enter' && (ev.preventDefault(), go())}
      />
      <Button type="button" size="icon" aria-label={tt("Send")} onClick={go}>
        <Ic n="send" s={15} />
      </Button>
    </div>
  );
  const head = (
    <div className="flxg-ai-inline-head">
      <Ic n="sparkle" s={15} />
      <b>{tt("AI")}</b>
      {st.label && <span className="flxg-muted flxg-ai-label">{st.label}</span>}
      <span className="flxg-grow" />
      <Button type="button" variant="ghost" size="icon-xs" aria-label={tt("Close")} onClick={() => ((D.ai = null), d.render())}>
        <Ic n="x" s={14} />
      </Button>
    </div>
  );
  if (st.state === 'menu' || st.state === 'error')
    return (
      <div className="flxg-ai-inline">
        {head}
        {st.state === 'error' && st.error && (
          <Alert variant="destructive">
            <AlertDescription>{st.error}</AlertDescription>
          </Alert>
        )}
        <div className="flxg-ai-chips">
          {aiPresets()
            .filter((p) => p.action === 'summary' || edit)
            .map((p, i) => (
              <Button key={i} type="button" variant="outline" size="sm" onClick={() => run(p.action, p.hint, p.label)}>
                {p.label}
              </Button>
            ))}
        </div>
        {edit && askRow}
      </div>
    );
  if (st.state === 'loading')
    return (
      <div className="flxg-ai-inline">
        {head}
        <div className="flxg-ai-thinking">
          <Progress aria-label={tt("AI is thinking…")} />
          {tt("AI is thinking…")}
        </div>
        <div className="flxg-ai-sk">
          {['92%', '80%', '86%', '54%'].map((w) => (
            <Skeleton key={w} style={{ width: w }} />
          ))}
        </div>
      </div>
    );
  const r = st.result ?? {};
  const oldD = task.description || '';
  let body: ReactNode = null;
  let foot: ReactNode = null;
  if (st.action === 'title') {
    body = <Input ref={titleIn} type="text" aria-label={tt("Task name")} defaultValue={r.text} />;
    if (!st.applied)
      foot = (
        <Button
          type="button"
          size="sm"
          onClick={() => {
            const old = task.title;
            void save({ title: titleIn.current!.value.trim() }).then(() => applied(tt("Task name updated."), () => void save({ title: old })));
          }}
        >
          {tt("Apply")}
        </Button>
      );
  } else if (st.action === 'description') {
    if (!st.applied) {
      body = <div className="flxg-prose flxg-ai-preview" onClick={openSanitizedLink} dangerouslySetInnerHTML={{ __html: sanitizeHtml(r.html ?? '') }} />;
      foot = (
        <>
          <Button type="button" size="sm" onClick={() => void save({ description: sanitizeHtml(r.html ?? '') }).then(() => applied(tt("Description updated."), () => void save({ description: oldD })))}>
            {oldD ? tt("Replace") : tt("Apply")}
          </Button>
          {oldD && (
            <Button type="button" variant="outline" size="sm" onClick={() => void save({ description: sanitizeHtml(oldD + (r.html ?? '')) }).then(() => applied(tt("Added to the end of the description."), () => void save({ description: oldD })))}>
              {tt("Append")}
            </Button>
          )}
        </>
      );
    }
  } else if (st.action === 'subtasks') {
    body = (
      <div className="flxg-ai-subs">
        {subs.map((s, i) => (
          <div key={i} className="flxg-ai-sub">
            <Check checked={s.on} aria-label={s.t} onChange={(on) => setSubs(subs.map((x, j) => (j === i ? { ...x, on } : x)))} />
            <Input type="text" aria-label={tt("Subtask")} value={s.t} onChange={(ev) => setSubs(subs.map((x, j) => (j === i ? { ...x, t: ev.target.value } : x)))} />
          </div>
        ))}
      </div>
    );
    if (!st.applied)
      foot = (
        <Button
          type="button"
          size="sm"
          onClick={async (ev) => {
            ev.currentTarget.disabled = true;
            const list = subs.filter((s) => s.on && s.t.trim());
            try {
              for (const s of list) await e.api.create({ list: task.list, parent: task.id, title: s.t.trim() });
              st.applied = tt("{n} subtasks created", { n: list.length });
              void d.load(task.id);
              void e.reloadTasks();
            } catch (er) {
              ui.fail(er);
            }
          }}
        >
          {tt("Create subtasks")}
        </Button>
      );
  } else {
    body = <div className="flxg-prose flxg-ai-preview" onClick={openSanitizedLink} dangerouslySetInnerHTML={{ __html: sanitizeHtml(richText(r.text ?? '', e.S.users, e.S.me?.id ?? 0)) }} />;
    foot = (
      <>
        <Button type="button" variant="outline" size="sm" onClick={() => copyText(c, r.text ?? '')}>
          <Ic n="copy" s={13} />
          {tt("Copy")}
        </Button>
        {d.canComment && !st.applied && (
          <Button
            type="button"
            size="sm"
            onClick={() =>
              e.api.comment(task.id, '✨ ' + tt("Summary") + '\n' + (r.text ?? ''), []).then(() => {
                bumpCount(c, task.id, 1);
                applied(tt("Added as a comment."));
                void d.load(task.id);
              }, ui.fail)
            }
          >
            {tt("Add as comment")}
          </Button>
        )}
      </>
    );
  }
  return (
    <div className="flxg-ai-inline">
      {head}
      <div className="flxg-ai-body">
        {st.applied && (
          <div className="flxg-ai-done">
            <Ic n="check" s={15} />
            <span>{st.applied}</span>
            {st.undo && (
              <Button
                type="button"
                variant="link"
                size={null}
                onClick={() => {
                  const u = st.undo!;
                  st.undo = null;
                  st.applied = null;
                  u();
                }}
              >
                {tt("Undo")}
              </Button>
            )}
          </div>
        )}
        {body}
      </div>
      <div className="flxg-ai-foot-row">
        {foot}
        <span className="flxg-grow" />
        <Button type="button" variant="ghost" size="sm" onClick={() => (Object.assign(st, { state: 'menu', result: null, applied: null, label: '' }), d.render())}>
          {tt("Other options")}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => run(st.action!, st.hint ?? '', st.label ?? '')}>
          <Ic n="sparkle" s={13} />
          {tt("Regenerate")}
        </Button>
      </div>
      {edit && st.action !== 'summary' && askRow}
    </div>
  );
}
