// Görev penceresinin başlık şeridi: üst görev, yol, takip, menü ve kapatma.
import { Button } from '@fluxwp/ui/reui';
import { tt } from '../i18n';
import { Ic, pickList } from '../ui';
import { copyText, useDr, type Detail } from './state';

export function CloseTask({ onClick }: { onClick: () => void }) {
  return (
    <Button type="button" variant="ghost" size="icon-sm" className="flxg-end" aria-label={tt("Close")} title={tt("Close")} onClick={onClick}>
      <Ic n="x" s={19} />
    </Button>
  );
}

export function Head({ task }: { task: Detail }) {
  const d = useDr();
  const { c, canEdit, save, close, D } = d;
  const { e, ui } = c;
  const l = e.list(task.list);
  const sp = l ? e.space(l.space_id) : null;
  const more = (anchor: HTMLElement) =>
    ui.menu(anchor, [
      { label: tt("Copy link"), icon: 'link', onClick: () => copyText(c, d.link(task.id)) },
      canEdit && {
        label: tt("Move to another list"),
        icon: 'move',
        onClick: () => pickList(c, anchor, (lid) => void save({ list: lid }).then(() => ui.toast(tt("Task moved"))), { current: task.list }),
      },
      canEdit && {
        label: tt("Add subtask"),
        icon: 'subtask',
        onClick: () => {
          D.tab = 'details';
          D.focusSubAdd = true;
          d.render();
        },
      },
      canEdit && {
        label: tt("Create a copy"),
        icon: 'copy',
        onClick: () => {
          const x = task;
          e.createTask({ list: x.list, title: x.title + ' ' + tt("(copy)"), description: x.description, status: x.status, priority: x.priority, start: x.start, due: x.due, assignees: x.assignees, tags: x.tags, fields: x.fields, parent: x.parent || 0 }).then((n) => {
            ui.toast(tt("Copy created"));
            e.openTask(n.id);
          }, ui.fail);
        },
      },
      canEdit && {
        label: task.archived ? tt("Unarchive") : tt("Archive"),
        icon: 'archive',
        onClick: () =>
          void save({ archived: !task.archived }).then(() => {
            if (task.archived) {
              delete e.S.tasks[task.id];
              e.bump();
            }
          }),
      },
      canEdit && { sep: true },
      canEdit && {
        label: tt("Delete task"),
        icon: 'trash',
        danger: true,
        onClick: () =>
          void ui.confirm(tt("Delete task"), tt("The task \"{n}\" will be permanently deleted along with its comments and files.", { n: task.title }), tt("Delete"), true).then((ok) => {
            if (ok)
              e.deleteTask(task.id).then(() => {
                close();
                ui.toast(tt("Task deleted"));
              }, ui.fail);
          }),
      },
    ]);
  const isSub = task.kind === 'agenda' || task.kind === 'decision';
  return (
    <>
      {task.parentInfo && (
        <Button type="button" variant="outline" size="sm" className="flxg-back-btn" title={task.parentInfo.title} onClick={() => e.openTask(task.parentInfo!.id)}>
          <Ic n="back" s={16} />
          <span className="flxg-back-k">{isSub ? tt("Back to meeting") : tt("Back to parent task")}</span>
          <span className="flxg-back-t">{task.parentInfo.title}</span>
        </Button>
      )}
      <div className="flxg-dr-crumbs">
        {sp && <span>{sp.name}</span>}
        {sp && <Ic n="chevR" s={13} />}
        {l && (
          <a
            href={'#/list/' + l.id}
            onClick={(ev) => {
              ev.preventDefault();
              void e.go({ page: 'list', id: l.id });
            }}
          >
            <span className="flxg-dot" style={{ background: l.color }} />
            {l.name}
          </a>
        )}
        <Button type="button" variant="ghost" size="xs" className="flxg-muted" title={tt("Copy link")} onClick={() => copyText(c, d.link(task.id))}>
          #{task.id}
        </Button>
      </div>
      <div className="flxg-dr-actions">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-pressed={!!task.watching}
          aria-label={task.watching ? tt("Unfollow") : tt("Follow (get notifications)")}
          title={task.watching ? tt("Unfollow") : tt("Follow (get notifications)")}
          onClick={() =>
            e.api.watch(task.id, !task.watching).then((r) => {
              task.watchers = r.watchers;
              task.watching = !task.watching;
              d.render();
              ui.toast(task.watching ? tt("You will get notifications for this task") : tt("Notifications for this task are turned off"));
            }, ui.fail)
          }
        >
          <Ic n="bell" s={17} />
          {task.watchers.length}
        </Button>
        <Button type="button" variant="ghost" size="icon-sm" aria-label={tt("Other")} title={tt("Other")} onClick={(ev) => more(ev.currentTarget)}>
          <Ic n="dots" s={18} />
        </Button>
        <CloseTask onClick={close} />
      </div>
    </>
  );
}
