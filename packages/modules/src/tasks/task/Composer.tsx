// Yorum yazma kutusu: @ ile anma, dosya ekleme, Ctrl+Enter ile gönderme.
import { useLayoutEffect, useReducer, useRef } from 'react';
import type { FlxgComment, FlxgFile, FlxgUser } from '@fluxwp/core';
import { Button, Progress, Textarea } from '@fluxwp/ui/reui';
import { norm } from '../engine';
import { tt } from '../i18n';
import { Avatar, bytes, cls, FileButton, Ic } from '../ui';
import { autosize, bumpCount, inflight, settle, useDr, type Detail, type Pending } from './state';

export function Composer({ task, addFilesRef, onSent }: { task: Detail; addFilesRef: { current: (f: File[]) => void }; onSent: () => void }) {
  const d = useDr();
  const { c, D } = d;
  const { e, ui } = c;
  const ta = useRef<HTMLTextAreaElement>(null);
  const [, force] = useReducer((x: number) => x + 1, 0);
  const ms = useRef({ open: false, users: [] as FlxgUser[], active: 0, len: 0 });
  D.composerText = () => ta.current?.value ?? '';
  useLayoutEffect(() => {
    if (ta.current) {
      ta.current.value = D.draftFor === task.id ? D.draft : '';
      autosize(ta.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task.id]);

  const addFiles = (list: File[]) => {
    for (const file of list) {
      if (file.size > e.S.config.maxUpload) {
        ui.toast(tt("{n} is too large (up to {s}).", { n: file.name, s: bytes(e.S.config.maxUpload) }), { error: true });
        continue;
      }
      const p: Pending = { file };
      if (/^image\//.test(file.type)) p.preview = URL.createObjectURL(file);
      D.pending.push(p);
      e.api.upload(file, { task: task.id, context: 'pending' }).then(
        (f) => ((p.id = f.id), force()),
        (er) => ((p.error = er instanceof Error ? er.message : String(er)), force()),
      );
    }
    force();
  };
  addFilesRef.current = addFiles;

  const closeMention = () => {
    if (ms.current.open) {
      ms.current.open = false;
      ui.closePop();
    }
  };
  const pickMention = (u: FlxgUser) => {
    const el = ta.current!;
    const p = el.selectionStart;
    const start = p - ms.current.len - 1;
    const label = '@' + u.name + ' ';
    el.value = el.value.slice(0, start) + label + el.value.slice(p);
    el.selectionStart = el.selectionEnd = start + label.length;
    D.mentions.push({ name: u.name, id: u.id });
    closeMention();
    el.focus();
  };
  const showMention = () => {
    const m = ms.current;
    ui.openPop(
      ta.current!,
      <div className="flxg-pick is-mention">
        <div className="flxg-pick-list">
          {m.users.map((u, i) => (
            <Button key={u.id} type="button" variant="ghost" size={null} data-active={i === m.active || undefined} className="flxg-pick-item" onMouseDown={(ev) => (ev.preventDefault(), pickMention(u))}>
              <Avatar u={u} size={22} />
              <span>{u.name}</span>
            </Button>
          ))}
        </div>
      </div>,
      { inline: true, onClose: () => (m.open = false) },
    );
    m.open = true;
  };
  const mentionCheck = () => {
    const el = ta.current!;
    const mm = /(^|\s)@([^\s@]{0,30})$/.exec(el.value.slice(0, el.selectionStart));
    if (!mm) return closeMention();
    const q = norm(mm[2]);
    const users = e.S.userList.filter((u) => !q || norm(u.name).includes(q)).slice(0, 8);
    if (!users.length) return closeMention();
    ms.current.users = users;
    ms.current.active = 0;
    ms.current.len = mm[2]!.length;
    showMention();
  };
  const insertAt = (s: string) => {
    const el = ta.current!;
    const p = el.selectionStart;
    el.value = el.value.slice(0, p) + s + el.value.slice(el.selectionEnd);
    el.focus();
    el.selectionStart = el.selectionEnd = p + s.length;
  };

  const send = () => {
    const el = ta.current!;
    let body = el.value;
    for (const m of [...D.mentions].sort((a, b) => b.name.length - a.name.length)) body = body.split('@' + m.name).join('@{' + m.id + '}');
    const ready = D.pending.filter((p) => p.id);
    const files = ready.map((p) => p.id!);
    if (!body.trim() && !files.length) return;
    const tid = task.id;
    const tmp: FlxgComment = {
      id: 'tmp' + Date.now(),
      _tmp: 'c' + Date.now(),
      user: e.S.me!.id,
      body,
      created: new Date().toISOString(),
      files: ready.map((p) => ({ id: p.id!, name: p.file.name, size: p.file.size, mime: p.file.type, image: /^image\//.test(p.file.type) }) as FlxgFile),
      sending: true,
    };
    const draft = { text: el.value, pending: D.pending, mentions: D.mentions };
    task.comments_list.push(tmp);
    inflight(tid).comments_list.push(tmp);
    el.value = '';
    autosize(el);
    D.draft = '';
    D.pending = [];
    D.mentions = [];
    bumpCount(c, tid, 1);
    e.keepTask(tid);
    d.render();
    onSent();
    if (!d.mobile) el.focus();
    e.api.comment(tid, body, files).then(
      (cm) => {
        if (!cm || !cm.id) throw new Error(tt("Comment could not be saved."));
        if (settle(D, tid, 'comments_list', tmp, cm)) {
          d.render();
          if (D.remoteStale && !D.pending.length && !ta.current?.value.trim()) void d.load(tid);
        }
      },
      (er) => {
        const open = settle(D, tid, 'comments_list', tmp, null);
        bumpCount(c, tid, -1);
        // Yazılanı geri koy ki kaybolmasın.
        D.draft = draft.text;
        D.draftFor = tid;
        if (open) {
          D.pending = draft.pending;
          D.mentions = draft.mentions;
          if (ta.current) ta.current.value = draft.text;
          d.render();
        }
        ui.fail(er);
      },
    );
  };

  const busy = D.pending.some((p) => !p.id && !p.error);
  return (
    <div className="flxg-composer">
      <div className="flxg-pending">
        {D.pending.map((p, i) => (
          <div key={i} className={cls('flxg-pfile', p.error && 'is-error')}>
            {p.preview ? <img src={p.preview} alt="" /> : <Ic n="file" s={18} />}
            <span className="flxg-pfile-name">{p.file.name}</span>
            {!p.id && !p.error && (
              <Progress aria-label={p.file.name} />
            )}
            {p.error && <span className="flxg-pfile-err">{p.error}</span>}
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={tt("Remove")}
              onClick={() => {
                D.pending = D.pending.filter((x) => x !== p);
                if (p.id) e.api.deleteFile(p.id).catch(() => {});
                force();
              }}
            >
              <Ic n="x" s={14} />
            </Button>
          </div>
        ))}
      </div>
      <Textarea
        ref={ta}
        className="flxg-composer-input"
        rows={2}
        aria-label={tt("Write a comment… mention someone with @, drag in files")}
        placeholder={tt("Write a comment… mention someone with @, drag in files")}
        onInput={(ev) => {
          autosize(ev.currentTarget);
          D.draft = ev.currentTarget.value;
          D.draftFor = task.id;
          mentionCheck();
        }}
        onFocus={() => (D.editing = true)}
        onBlur={() => (D.editing = false)}
        onPaste={(ev) => {
          const files = Array.from(ev.clipboardData?.files ?? []);
          if (files.length) {
            ev.preventDefault();
            addFiles(files.map((f, i) => (f.name && f.name !== 'image.png' ? f : new File([f], 'ekran-' + Date.now() + '-' + i + '.' + (f.type.split('/')[1] || 'png'), { type: f.type }))));
          }
        }}
        onKeyDown={(ev) => {
          const m = ms.current;
          if (m.open) {
            if (ev.key === 'Enter' || ev.key === 'Tab') {
              ev.preventDefault();
              pickMention(m.users[m.active]!);
              return;
            }
            if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
              ev.preventDefault();
              m.active = (m.active + (ev.key === 'ArrowDown' ? 1 : -1) + m.users.length) % m.users.length;
              showMention();
              return;
            }
          }
          if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) {
            ev.preventDefault();
            send();
          }
        }}
      />
      <div className="flxg-composer-bar">
        <FileButton icon="clip" title={tt("Add file")} multiple onFiles={addFiles} />
        <Button type="button" variant="ghost" size="icon-sm" aria-label={tt("Mention someone")} title={tt("Mention someone")} onClick={() => (insertAt('@'), mentionCheck())}>
          <Ic n="at" s={17} />
        </Button>
        <span className="flxg-grow" />
        <span className="flxg-muted flxg-hint">{tt("Send with Ctrl+Enter")}</span>
        <Button type="button" size="sm" disabled={busy} onClick={send}>
          <Ic n="send" s={14} />
          <span>{tt("Send")}</span>
        </Button>
      </div>
    </div>
  );
}
