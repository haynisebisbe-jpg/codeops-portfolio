import { BadRequestException } from '@nestjs/common';
import { randomInt } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';

/** The part of an uploaded file that we use (Multer's file object has this shape). */
export interface PosterUpload {
  buffer: Buffer;
  mimetype: string;
  size: number;
}

export const MAX_POSTER_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_POSTER_TYPES: readonly string[] = [
  'image/jpeg',
  'image/png',
];

// The extension comes from the MIME type, never from the client's file name.
const EXTENSIONS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
};

/** Where posters are saved. Set UPLOAD_DIR to change it (the tests do). */
export function uploadDir(): string {
  return process.env.UPLOAD_DIR ?? join(process.cwd(), 'uploads');
}

export function posterPath(storedName: string): string {
  // basename() makes sure a stored name can never point outside the folder.
  return join(uploadDir(), basename(storedName));
}

export function posterContentType(storedName: string): string {
  return storedName.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
}

// The MIME type is reported by the client and can be faked, so we also check
// the first bytes of the file (its "signature").
function hasImageSignature(buffer: Buffer, mimetype: string): boolean {
  if (mimetype === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimetype === 'image/png') {
    const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    return png.every((byte, index) => buffer[index] === byte);
  }
  return false;
}

/** Validates the file, saves it under a server-generated name and returns that name. */
export async function savePoster(file: PosterUpload): Promise<string> {
  const extension = EXTENSIONS[file.mimetype];

  if (!extension || !hasImageSignature(file.buffer, file.mimetype)) {
    throw new BadRequestException('Only real JPEG or PNG images are allowed');
  }

  const storedName = `${Date.now()}-${randomInt(1_000_000_000)}${extension}`;
  await mkdir(uploadDir(), { recursive: true });
  await writeFile(posterPath(storedName), file.buffer);
  return storedName;
}

/** Deletes a stored poster. A file that is already gone is not an error. */
export async function deletePoster(storedName: string): Promise<void> {
  try {
    await unlink(posterPath(storedName));
  } catch {
    // nothing to delete
  }
}
