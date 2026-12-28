import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { z } from 'zod';
import { defaultHeaderFrame, isPhotoStyle, savedFormBackground, savedFormHeader } from '@shared/form-themes';
import { deleteFromR2, R2_CONFIG, uploadToR2 } from '../config/r2';
import { downloadUnsplashPhoto, unsplashProvider } from '../services/imageProviders/unsplashProvider';

export class FormHeaderError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

const imageSource = z.union([
  z.object({ photoId: z.string().regex(/^[\w-]{1,64}$/) }).strict(),
  z.object({ dataUrl: z.string().max(4 * Math.ceil(R2_CONFIG.maxFileSize / 3) + 32) }).strict(),
]);

// A form has a single image slot. Keep the existing header API for Modern.
export async function prepareFormImage(
  { headerImage, backgroundImage }: { headerImage?: unknown; backgroundImage?: unknown },
  theme: string | null | undefined,
) {
  if (backgroundImage === undefined) return prepareFormHeader(headerImage, theme);
  if (headerImage !== undefined || !theme || !isPhotoStyle(JSON.parse(theme)?.id)) {
    throw new FormHeaderError('Choose a Photos theme to change the background.');
  }
  return prepareImage(backgroundImage, 1600);
}

// Omitted means keep the saved photo, null means use the original artwork.
export async function prepareFormHeader(source: unknown, theme: string | null | undefined) {
  if (source === undefined || source === null) return source;
  if (!theme || JSON.parse(theme)?.id !== 'modern') {
    throw new FormHeaderError('Choose a valid image for the Modern form style.');
  }
  return prepareImage(source, 800);
}

async function prepareImage(source: unknown, maxHeight: number) {
  if (source === null) return null;
  const parsed = imageSource.safeParse(source);
  if (!parsed.success) throw new FormHeaderError('Choose a valid photo.');
  if (!R2_CONFIG.isConfigured) throw new FormHeaderError('Image storage is not configured.', 503);

  let input: Buffer;
  if ('photoId' in parsed.data) {
    if (!unsplashProvider.isConfigured()) throw new FormHeaderError('Unsplash is not configured.', 503);
    try {
      input = (await downloadUnsplashPhoto(parsed.data.photoId, 1600)).buffer;
    } catch {
      throw new FormHeaderError('Could not download the Unsplash photo. Please try another.', 502);
    }
  } else {
    const match = /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(parsed.data.dataUrl);
    if (!match) throw new FormHeaderError('Choose a JPEG, PNG or WebP photo.');
    input = Buffer.from(match[1], 'base64');
    if (input.length > R2_CONFIG.maxFileSize) throw new FormHeaderError('Choose a photo up to 5 MB.', 413);
  }

  try {
    const image = sharp(input, { limitInputPixels: 50_000_000 });
    const { format } = await image.metadata();
    if (!format || !['jpeg', 'png', 'webp'].includes(format)) throw new Error('Unsupported image');
    return await image.rotate().resize(1600, maxHeight, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 85 }).toBuffer();
  } catch {
    throw new FormHeaderError('Could not read this photo. Choose a JPEG, PNG or WebP up to 50 megapixels.');
  }
}

export function formHeaderKey(tenantId: string, formId: string) {
  return `form-headers/${tenantId}/${formId}.webp`;
}

// Only server-generated URLs reach the stored theme. The key never depends on
// the client URL or filename, so a replacement is one atomic overwrite in R2.
export function planFormHeader(
  tenantId: string,
  formId: string,
  previousTheme: string | null,
  theme: string | null,
  image: Buffer | null | undefined,
) {
  const key = formHeaderKey(tenantId, formId);
  const previousBackground = savedFormBackground(previousTheme);
  const previousHeader = savedFormHeader(previousTheme);
  const next = theme && JSON.parse(theme);
  const background = isPhotoStyle(next?.id);
  const supportsPhoto = background || next?.id === 'modern';
  const previous = background && previousBackground?.themeId === next.id
    ? previousBackground : next?.id === 'modern' ? previousHeader : undefined;

  if (supportsPhoto) {
    const url = background ? 'backgroundImageUrl' : 'headerImageUrl';
    const frame = background ? 'backgroundFrame' : 'headerFrame';
    next[url] = image
      ? `${R2_CONFIG.publicUrl.replace(/\/$/, '')}/${key}?v=${randomUUID()}`
      : image === null ? undefined : previous?.url;
    // Reframing an existing image only changes the theme, with no R2 write.
    if (!next[url]) delete next[frame];
    else next[frame] ??= image ? defaultHeaderFrame : previous?.frame;
  }
  return {
    theme: supportsPhoto ? JSON.stringify(next) : theme,
    async apply() {
      if (supportsPhoto && image) {
        await uploadToR2(tenantId, key, image, 'image/webp', 'public, no-cache');
      } else if ((previousBackground || previousHeader) && (!previous || image === null)) {
        await deleteFromR2(tenantId, key);
      }
    },
  };
}
