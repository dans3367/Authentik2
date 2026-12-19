// The editor and both public renderers use the same class names and artwork.
export const formStyles = {
  modern: {
    id: 'modern',
    name: 'Modern',
    description: 'Flowing color, rounded fields and a violet button',
    swatch: 'linear-gradient(135deg, #6652eb 15%, #ae8bff 48%, #fc96ab 75%, #ffcc90)',
  },
  professional: {
    id: 'professional',
    name: 'Professional',
    description: 'A navy letterhead, serif title and crisp blue accents',
    swatch: 'linear-gradient(135deg, #102647 48%, #2354aa 49%, #5aa8ed)',
  },
  playful: {
    id: 'playful',
    name: 'Playful',
    description: 'Sunny doodles, soft corners and a pop of purple',
    swatch: 'linear-gradient(125deg, #ffdb61 35%, #ff82ad 35% 63%, #623ad5 63%)',
  },
  elegant: {
    id: 'elegant',
    name: 'Elegant',
    description: 'Deep forest green, fine gold details and a serif title',
    swatch: 'linear-gradient(135deg, #173b34 40%, #eace96 41% 53%, #396459 54%)',
  },
};

export type FormStyle = keyof typeof formStyles;

export function isFormStyle(id: string): id is FormStyle {
  return Object.prototype.hasOwnProperty.call(formStyles, id);
}

export function publicFormTheme(id: FormStyle) {
  return {
    id,
    name: formStyles[id].name,
    container: 'tf-page',
    background: `tf-background tf-${id}`,
    card: `tf-sheet tf-${id}`,
    header: 'tf-header',
    title: 'tf-title',
    description: 'tf-description',
    label: 'tf-label',
    input: 'tf-input',
    textarea: 'tf-input',
    select: 'tf-input',
    radio: 'tf-choice',
    checkbox: 'tf-choice',
    button: 'tf-button',
  };
}
