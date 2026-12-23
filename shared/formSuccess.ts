export const defaultSuccessMessage = 'Thank you for your submission. Your response has been recorded.';

export function customSuccessMessage(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\r\n?/g, '\n').replace(/[\x00-\x09\x0B-\x1F\x7F]/g, '').trim();
}
