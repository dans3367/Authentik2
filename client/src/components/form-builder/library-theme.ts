import { formStyleClass, isFormStyle, isPhotoStyle, parseBackgroundPhoto, parsePhotoIcon } from '@shared/form-themes';
import type { CustomColors } from '@/types/form-builder';

interface LibraryTheme {
  id: string;
  icon?: unknown;
  customColors?: CustomColors;
  backgroundImageUrl?: string;
  backgroundFrame?: unknown;
}

function parseTheme(theme: string): LibraryTheme {
  try {
    const parsed = JSON.parse(theme);
    if (typeof parsed === 'string') return { id: parsed };
    if (typeof parsed?.id === 'string') return parsed;
  } catch {
    // Older forms store a plain ID.
  }
  return { id: theme || 'minimal' };
}

export function libraryTheme(theme: string) {
  const data = parseTheme(theme);
  const { id, customColors } = data;
  // An open library can receive a newer photo style than its local catalog.
  // Keep the saved crop on neutral paper without changing the stored style.
  const unknown = !isFormStyle(id) && id !== 'custom' && id !== 'brutalist-pop';
  const background = isPhotoStyle(id) || unknown ? parseBackgroundPhoto(data) : undefined;
  const icon = parsePhotoIcon(id, data.icon);
  const photoClass = isFormStyle(id) && isPhotoStyle(id) ? formStyleClass(id, icon) : background ? 'tf-photo tf-minimal' : '';
  return { id: unknown && background ? 'minimal' : id, customColors, background, photoClass, icon };
}
