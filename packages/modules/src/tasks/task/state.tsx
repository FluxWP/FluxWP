// Görev penceresinin durumu: açık görevin verisi, gönderilmekte olanlar ve parçaların ortak bağlamı.
import { createContext, useContext, useEffect, useState, type DragEvent as RDragEvent } from 'react';
import type { FlxgComment, FlxgFile, FlxgTask, FlxgTaskDetail } from '@fluxwp/core';
import { tt } from '../i18n';
import type { Ctx } from '../ui';

export type Detail = FlxgTaskDetail;
export type Child = Detail['children'][number];
export type Pending = { file: File; preview?: string; id?: number; error?: string };
export type Up = { key: string; name: string; preview: string };
export type AiSt = { task: number; state: 'menu' | 'loading' | 'result' | 'error'; action?: string; hint?: string; label?: string; result?: { text?: string; html?: string; items?: string[] } | null; error?: string; applied?: string | null; undo?: (() => void) | null };
export type SubCol = { key: string; name: string; w: string; field?: { key: string; id: number; ids: number[]; name: string; type: string; options: Record<string, unknown> } };
export type SubOpts = { kind: string; key: string; title: string; head: string; ph: string; def: string[] };

/* Görev değişse de kalan bellek: açılmış görevler, gönderilmekte olan yorum/alt görevler, yüklemeler. */
export const mem = {
  cache: new Map<number, Detail>(),
  inflight: {} as Record<number, { comments_list: FlxgComment[]; children: Child[] }>,
  uploads: {} as Record<number, Up[]>,
};
export const inflight = (id: number) => (mem.inflight[id] ??= { comments_list: [], children: [] });
export function mergeInflight(task: Detail) {
  const f = mem.inflight[task.id];
  if (!f) return;
  task.comments_list ??= [];
  task.children ??= [];
  for (const x of f.comments_list) if (!task.comments_list.some((y) => y._tmp === x._tmp)) task.comments_list.push(x);
  for (const x of f.children) if (!task.children.some((y) => y._tmp === x._tmp)) task.children.push(x);
}
export function remember(task: Detail) {
  mem.cache.delete(task.id);
  mem.cache.set(task.id, task);
  if (mem.cache.size > 30) mem.cache.delete(mem.cache.keys().next().value!);
}
export const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
export const hasFiles = (ev: RDragEvent | DragEvent) => !!ev.dataTransfer && Array.from(ev.dataTransfer.types || []).includes('Files');
export function plain(html?: string) {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(String(html).replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|li|h\d)>/gi, '\n'), 'text/html');
  return (doc.body.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
}
export function useMobile() {
  const [m, setM] = useState(() => typeof window !== 'undefined' && window.innerWidth <= 720);
  useEffect(() => {
    const f = () => setM(window.innerWidth <= 720);
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, []);
  return m;
}
export function autosize(el: HTMLTextAreaElement | null) {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = el.scrollHeight + 'px';
}
export function copyText(c: Ctx, s: string) {
  void navigator.clipboard?.writeText(s).then(() => c.ui.toast(tt("Copied")), () => c.ui.toast(s));
}
export function openLightbox(c: Ctx, files: FlxgFile[], index: number) {
  if (!files.length) return;
  c.ui.lightbox = { files, index: Math.max(0, index) };
  c.ui.bump();
}

/* ---------------- Pencere durumu ---------------- */
export interface DS {
  task: Detail | null;
  error: string;
  tab: 'details' | 'comments';
  editing: boolean;
  pend: Record<string, number>;
  saving: number;
  remoteStale: boolean;
  subPend: Record<number, number>;
  subOpen: Record<number, boolean>;
  agOpen: Record<number, boolean>;
  mtgCustom: boolean;
  ai: AiSt | null;
  pending: Pending[];
  mentions: { name: string; id: number }[];
  draft: string;
  draftFor: number;
  focusSubAdd: boolean;
  seq: number;
  composerText: () => string;
}
export interface DCtx {
  c: Ctx;
  D: DS;
  render: () => void;
  load: (id: number) => Promise<void>;
  save: (patch: Record<string, unknown>) => Promise<FlxgTask | Detail>;
  close: () => void;
  canEdit: boolean;
  canComment: boolean;
  role: string;
  mobile: boolean;
  link: (id: number) => string;
  uploadTaskFiles: (task: Detail, list: File[], o?: { cover?: boolean; noReload?: boolean }) => Promise<FlxgFile[]>;
  subPatch: (taskId: number) => (id: number, patch: Record<string, unknown>) => Promise<unknown>;
}
export const DrCtx = createContext<DCtx | null>(null);
export const useDr = () => useContext(DrCtx)!;

/** Geçici kaydı sunucudan gelen gerçeğiyle değiştirir (real null ise siler). */
export function settle<K extends 'children' | 'comments_list'>(D: DS, taskId: number, k: K, tmp: Detail[K][number], real: Detail[K][number] | null) {
  const f = mem.inflight[taskId];
  if (f) (f[k] as unknown[]) = (f[k] as unknown[]).filter((x) => x !== tmp);
  const objs = new Set<Detail>();
  if (D.task?.id === taskId) objs.add(D.task);
  const cached = mem.cache.get(taskId);
  if (cached) objs.add(cached);
  for (const o of objs) {
    const arr = (o[k] ??= [] as never) as unknown as { _tmp?: string; id: unknown }[];
    const i = arr.findIndex((x) => x._tmp === (tmp as { _tmp?: string })._tmp);
    if (i > -1) {
      if (real) arr.splice(i, 1, real as never);
      else arr.splice(i, 1);
    } else if (real && !arr.some((x) => x.id === (real as { id: unknown }).id)) arr.push(real as never);
  }
  return D.task?.id === taskId;
}

export function bumpCount(c: Ctx, id: number, n: number) {
  const t = c.e.S.tasks[id];
  if (t) {
    t.comments = Math.max(0, (t.comments || 0) + n);
    c.e.bump();
  }
}
