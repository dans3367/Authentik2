export const rowLayouts = ['full', 'left', 'right'] as const;
export type RowLayout = typeof rowLayouts[number];

interface LayoutField {
  type: string;
  rowLayout?: RowLayout;
}

const standalone = new Set(['submit-button', 'reset-button', 'label', 'spacer', 'image']);
const wide = new Set(['full-name', 'rate-scale']);

// Explicit pairs take priority over compact mode. Never let a missing partner
// shift the next pair or move a field past another one.
export function formRows<T extends LayoutField>(fields: T[], compact = false): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < fields.length; i++) {
    const first = fields[i];
    const second = fields[i + 1];
    if (second && !standalone.has(first.type) && !standalone.has(second.type)) {
      const pair = first.rowLayout === 'left' && second.rowLayout === 'right';
      const auto = compact && !first.rowLayout && !second.rowLayout
        && !wide.has(first.type) && !wide.has(second.type);
      if (pair || auto) {
        rows.push([first, second]);
        i++;
        continue;
      }
    }
    rows.push([first]);
  }
  return rows;
}
