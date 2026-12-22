// Files added to a test message. Pictures are made smaller in the browser before they are sent.
import type { Attachment } from './people';

export const MAX_FILES = 5;
/** Largest file in MB for its kind. */
export const maxSize = (file: File): number => (file.type.startsWith('image/') ? 20 : file.type === 'application/pdf' ? 6 : 3);

const read = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(typeof r.result === 'string' ? r.result : '');
    r.onerror = () => reject(r.error ?? new Error(file.name));
    r.readAsDataURL(file);
  });

const picture = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image'));
    img.src = src;
  });

export async function prepare(file: File): Promise<Pick<Attachment, 'data' | 'mime' | 'thumb'>> {
  const mime = file.type || 'application/octet-stream';
  const data = await read(file);
  if (!mime.startsWith('image/')) return { data, mime, thumb: '' };
  if (mime === 'image/gif') return { data, mime, thumb: data };
  try {
    const img = await picture(data);
    const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
    const small = canvas.toDataURL('image/jpeg', 0.85);
    return { data: small, mime: 'image/jpeg', thumb: small };
  } catch {
    // A picture the browser cannot draw goes as it is.
    return { data, mime, thumb: '' };
  }
}
