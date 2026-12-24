import { formStyleClass, isFormStyle, isPhotoStyle, parseBackgroundPhoto, parsePhotoIcon } from '@shared/form-themes';
import { legacyThemes, readTheme } from '@shared/form-themes/public-theme';
import { parseAppearance } from '@shared/form-themes/appearance';

export function libraryTheme(theme: string) {
  const data = readTheme(theme);
  const id = typeof data.id === 'string' && data.id ? data.id : 'minimal';
  const customColors = parseAppearance(data.customColors);
  // An open library can receive a newer photo style than its local catalog.
  // Keep the saved crop on neutral paper without changing the stored style.
  const unknown = !isFormStyle(id) && !Object.hasOwn(legacyThemes, id);
  const background = isPhotoStyle(id) || unknown ? parseBackgroundPhoto(data) : undefined;
  const icon = parsePhotoIcon(id, data.icon);
  const photoClass = isFormStyle(id) && isPhotoStyle(id) ? formStyleClass(id, icon) : background ? 'tf-photo tf-minimal' : '';
  return { id: unknown && background ? 'minimal' : id, customColors, background, photoClass, icon };
}
