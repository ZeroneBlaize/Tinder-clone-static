import type { Request } from 'express';
import multer from 'multer';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export interface MagicImageCheck {
  ok: boolean;
  extension?: 'jpg' | 'png' | 'webp';
  mimeType?: 'image/jpeg' | 'image/png' | 'image/webp';
  reason?: string;
}

/**
 * Inspect magic bytes rather than trusting client Content-Type headers.
 */
export function detectImageMagicBytes(buffer: Buffer): MagicImageCheck {
  if (buffer.length < 12) {
    return { ok: false, reason: 'File is too small to be a valid image.' };
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ok: true, extension: 'jpg', mimeType: 'image/jpeg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ok: true, extension: 'png', mimeType: 'image/png' };
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ok: true, extension: 'webp', mimeType: 'image/webp' };
  }

  return { ok: false, reason: 'Unsupported file format. Only JPEG, PNG, and WebP images are allowed.' };
}

export const memoryImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 1,
  },
  fileFilter(_req: Request, file, cb) {
    const allowed = new Set(['image/jpeg', 'image/png', 'image/webp']);
    if (!allowed.has(file.mimetype)) {
      cb(new Error('Only JPEG, PNG, and WebP photos are accepted.'));
      return;
    }
    cb(null, true);
  },
});
