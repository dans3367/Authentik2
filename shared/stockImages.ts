// Provider media URLs are only valid in search previews. Also recognize
// retired hosts so a saved draft cannot silently hotlink an old cover.
export function isStockImageUrl(value: string) {
  try {
    const url = new URL(value, 'https://local.invalid');
    return /(?:^|\.)(?:pexels|pixabay|unsplash)\.com$/i.test(url.hostname.replace(/\.$/, ''));
  } catch {
    return false;
  }
}

export const replacementPath = '/images/replace-stock-photo.svg';

export function needsPhotoReplacement(url: string) {
  return url.endsWith(replacementPath) || isStockImageUrl(url);
}
