/** Whether white text reads better than black on this color. */
export function isDarkHex(color = "") {
  if (!/^#([a-f\d]{3}|[a-f\d]{6}|[a-f\d]{8})$/i.test(color)) return false;
  const hex = color.length === 4 ? color.slice(1).replace(/./g, "$&$&") : color.slice(1);
  const alpha = hex.length === 8 ? parseInt(hex.slice(6), 16) / 255 : 1;
  const [r, g, b] = [0, 2, 4].map(offset => {
    const c = (parseInt(hex.slice(offset, offset + 2), 16) / 255) * alpha + 1 - alpha;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.179;
}
