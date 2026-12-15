import type { ReactNode } from 'react';
import { Modal } from './Modal';

interface PreviewContentProps {
  /** pdf, video, image, audio; anything else shows only the actions. */
  kind: string;
  /** Address that shows the file inline. */
  url: string;
  name: string;
  /** Buttons under the file (download, open in a new page, send…): the screen draws them with its own button style. */
  actions?: ReactNode;
}

/** Use inline mode inside an existing dialog that already controls focus and dismissal. */
export type FilePreviewProps = PreviewContentProps & (
  | { inline: true; onClose?: never }
  | { inline?: false; onClose: () => void }
);

/**
 * One preview window for a file: PDF in a frame, video / audio with controls, image. The same window opens from a
 * Donate tracking card, the detail panel and wherever a screen shows a file, so a PDF looks and works the same
 * everywhere (the Flux Chat media viewer uses the same frame for PDFs).
 */
export function FilePreview({ kind, url, name, inline, onClose, actions }: FilePreviewProps) {
  const content = (
    <>
      <div className={'flx-fp flx-fp--' + kind}>
        {kind === 'pdf' ? (
          <iframe className="flx-fp-frame" src={url} title={name} />
        ) : kind === 'video' ? (
          <video className="flx-fp-media" src={url} controls autoPlay playsInline />
        ) : kind === 'image' ? (
          <img className="flx-fp-media" src={url} alt={name} />
        ) : kind === 'audio' ? (
          <audio src={url} controls autoPlay style={{ width: '100%' }} />
        ) : (
          <p className="flx-fp-name">{name}</p>
        )}
      </div>
      {actions ? <div className="flx-fp-bar">{actions}</div> : null}
    </>
  );
  return inline ? content : <Modal title={name} wide onClose={onClose}>{content}</Modal>;
}
