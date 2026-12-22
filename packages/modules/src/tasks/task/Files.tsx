// Görevin dosyaları: önizleme, kapak yapma, silme ve sürükleyip bırakarak yükleme.
import { useState } from 'react';
import type { FlxgFile } from '@fluxwp/core';
import { Button, Progress } from '@fluxwp/ui/reui';
import { tt } from '../i18n';
import { bytes, cls, downloadFile, FileButton, FileImg, fileKind, Ic } from '../ui';
import { mem, openLightbox, useDr, type Detail, type Up } from './state';
import { Sec } from './parts';

export function FilesSection({ task }: { task: Detail }) {
  const files = task.attachments.filter((f) => f.context !== 'field');
  return (
    <Sec k="files" cls="flxg-sec-box" head={<>{tt("Attachments")}{files.length > 0 && <span className="flxg-gcount">{files.length}</span>}</>}>
      <Attachments task={task} files={files} />
    </Sec>
  );
}
export function FileChip({ f, task, onRemove }: { f: FlxgFile; task: Detail; onRemove?: () => void }) {
  const d = useDr();
  const { c, canEdit, save } = d;
  const kind = fileKind(f.mime, f.name);
  const dl = () => void downloadFile(c.e, f).catch(c.ui.fail);
  const prev = () => openLightbox(c, task.attachments, task.attachments.indexOf(f));
  return (
    <div className={cls('flxg-file', f.image && 'is-image')}>
      {f.image ? (
        <Button
          type="button"
          variant="ghost"
          size={null}
          className="flxg-file-thumb"
          aria-label={f.name}
          onClick={() => {
            const imgs = task.attachments.filter((x) => x.image);
            openLightbox(c, imgs, imgs.indexOf(f));
          }}
        >
          <FileImg id={f.id} size="thumb" alt={f.name} />
        </Button>
      ) : (
        <Button type="button" variant="ghost" size={null} className={'flxg-file-icon is-' + kind} aria-label={f.name} onClick={prev}>
          <Ic n="file" s={22} />
          <span>{(f.name.split('.').pop() || '').slice(0, 4).toUpperCase()}</span>
        </Button>
      )}
      <div className="flxg-file-info">
        <a
          className="flxg-file-name"
          href="#"
          title={f.name}
          onClick={(ev) => {
            ev.preventDefault();
            prev();
          }}
        >
          {f.name}
        </a>
        <span className="flxg-muted">{bytes(f.size)}</span>
      </div>
      {(canEdit || f.user === c.e.S.me?.id) && (
        <Button type="button"
          variant="ghost"
          size="icon-sm"
          className="flxg-file-more"
          aria-label={tt("More") + ': ' + f.name}
          onClick={(ev) =>
            c.ui.menu(ev.currentTarget, [
              { label: tt("Download"), icon: 'download', onClick: dl },
              f.image && canEdit && task.cover !== f.id && { label: tt("Make cover image"), icon: 'image', onClick: () => void save({ cover: f.id }) },
              f.image && canEdit && task.cover === f.id && { label: tt("Remove from cover"), icon: 'image', onClick: () => void save({ cover: 0 }) },
              { sep: true },
              {
                label: tt("Delete"),
                icon: 'trash',
                danger: true,
                onClick: () =>
                  void c.ui.confirm(tt("Delete file"), f.name, tt("Delete"), true).then((ok) => {
                    if (!ok) return;
                    onRemove?.();
                    c.e.api.deleteFile(f.id).then(() => void d.load(task.id), c.ui.fail);
                  }),
              },
            ])
          }
        >
          <Ic n="dots" s={16} />
        </Button>
      )}
    </div>
  );
}
function Attachments({ task, files }: { task: Detail; files: FlxgFile[] }) {
  const d = useDr();
  const [over, setOver] = useState(false);
  return (
    <div className="flxg-attach">
      <div className="flxg-files">
        {files.map((f) => (
          <FileChip key={f.id} f={f} task={task} />
        ))}
        {(mem.uploads[task.id] ?? []).map((u) => (
          <div key={u.key} className="flxg-file is-uploading">
            {u.preview ? (
              <span className="flxg-file-thumb">
                <img src={u.preview} alt="" />
              </span>
            ) : (
              <span className="flxg-file-icon">
                <Ic n="file" s={22} />
              </span>
            )}
            <div className="flxg-file-info">
              <span className="flxg-file-name">{u.name}</span>
              <Progress aria-label={u.name} />
            </div>
          </div>
        ))}
      </div>
      {d.canEdit && (
        <div
          className={cls('flxg-dropzone', over && 'is-over')}
          onDragEnter={(ev) => (ev.preventDefault(), setOver(true))}
          onDragOver={(ev) => (ev.preventDefault(), setOver(true))}
          onDragLeave={(ev) => (ev.preventDefault(), setOver(false))}
          onDrop={(ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            setOver(false);
            void d.uploadTaskFiles(task, Array.from(ev.dataTransfer.files || []));
          }}
        >
          <FileButton icon="upload" label={tt("Drag files here or choose")} multiple onFiles={(list) => void d.uploadTaskFiles(task, list)} />
          <span className="flxg-muted">{tt("Up to {s}", { s: bytes(d.c.e.S.config.maxUpload) })}</span>
        </div>
      )}
    </div>
  );
}
