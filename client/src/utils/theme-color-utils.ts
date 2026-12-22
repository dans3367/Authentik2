import { FormTheme, CustomColors } from '../types/form-builder';

// Simple utility function to apply custom colors to theme styles
export function applyCustomColors(theme: FormTheme, customColors: CustomColors): FormTheme {
  // Clone the theme to avoid mutation
  const customizedTheme: FormTheme = {
    ...theme,
    customColors,
    styles: { ...theme.styles }
  };

  // For now, just store the custom colors with the theme
  // The actual styling will be handled in the component using CSS variables
  return customizedTheme;
}

// Helper function to extract dominant colors from a theme for defaults
export function extractThemeColors(theme: FormTheme): CustomColors {
  let text = '#1F2937'; // Default dark gray for text
  let button = '#3B82F6'; // Default blue for buttons
  let background = '#FFFFFF'; // Default white background
  let header = '#1F2937'; // Default header color
  let font: 'sans' | 'serif' | 'mono' = 'sans'; // Default font
  // New default values
  let label = '#374151'; // Default label color
  let inputBackground = '#FFFFFF'; // Default input background
  let inputBorder = '#D1D5DB'; // Default input border
  let inputText = '#1F2937'; // Default input text
  let borderRadius: 'none' | 'small' | 'medium' | 'large' | 'full' = 'medium';
  let containerShadow: 'none' | 'small' | 'medium' | 'large' = 'medium';
  let progressBar = '#3B82F6'; // Default progress bar color

  // Extract colors based on theme ID patterns
  switch (theme.id) {
    case 'custom':
      text = '#1F2937';
      header = '#111827';
      button = '#3B82F6';
      background = '#F9FAFB';
      font = 'sans';
      label = '#374151';
      inputBackground = '#FFFFFF';
      inputBorder = '#D1D5DB';
      inputText = '#1F2937';
      borderRadius = 'medium';
      containerShadow = 'large';
      progressBar = '#3B82F6';
      break;
    case 'minimal':
      text = label = inputText = header = '#202527';
      button = progressBar = '#202527';
      background = '#f3f4f4';
      inputBackground = '#ffffff';
      inputBorder = '#bfc6c8';
      borderRadius = 'medium';
      containerShadow = 'small';
      break;
    case 'modern':
      text = label = inputText = header = '#211b41';
      button = progressBar = '#6242d9';
      background = '#eee9ff';
      inputBackground = '#f8f7ff';
      inputBorder = '#d9d5e9';
      borderRadius = 'large';
      containerShadow = 'large';
      break;
    case 'professional':
      text = label = inputText = header = '#132946';
      button = progressBar = '#194e9e';
      background = '#edf2f8';
      inputBackground = '#ffffff';
      inputBorder = '#bdcadd';
      borderRadius = 'small';
      containerShadow = 'small';
      break;
    case 'playful':
      text = label = inputText = header = '#30234b';
      button = progressBar = '#623ad5';
      background = '#eee7ff';
      inputBackground = '#ffffff';
      inputBorder = '#9888b4';
      borderRadius = 'large';
      containerShadow = 'large';
      break;
    case 'elegant':
      // Custom previews use a lightened sheet and white button text.
      text = label = header = '#173b34';
      button = '#245044';
      background = '#dce5df';
      font = 'serif';
      inputBackground = '#102f29';
      inputBorder = '#71897f';
      inputText = '#fff8e9';
      borderRadius = 'small';
      containerShadow = 'large';
      progressBar = '#eace96';
      break;
    case 'neon':
      // Custom previews use a lightened sheet and white button text.
      text = label = header = '#1d1747';
      button = progressBar = '#b3127e';
      background = '#100c26';
      inputBackground = '#191536';
      inputBorder = '#37e6ff';
      inputText = '#f0f4ff';
      borderRadius = 'large';
      containerShadow = 'large';
      break;
    case 'nature':
      text = label = inputText = '#20392b';
      header = '#1f4a34';
      button = progressBar = '#2f6b46';
      background = '#dcebe2';
      inputBackground = '#f2f4e4';
      inputBorder = '#b3c19c';
      borderRadius = 'large';
      containerShadow = 'large';
      break;
    case 'luxury':
      text = label = header = '#291632';
      button = progressBar = '#693c62';
      background = '#1c0e26';
      font = 'serif';
      inputBackground = '#351e40';
      inputBorder = '#9c758f';
      inputText = '#fff7ec';
      borderRadius = 'medium';
      containerShadow = 'large';
      break;
    case 'sunset-warmth':
      text = label = inputText = '#482334';
      header = '#852e39';
      button = progressBar = '#ac3a31';
      background = '#ffe5cb';
      inputBackground = '#fffdf9';
      inputBorder = '#dcb5a1';
      borderRadius = 'large';
      containerShadow = 'large';
      break;
    case 'citrus':
      text = label = inputText = '#18355e';
      header = button = progressBar = '#174aa2';
      background = '#fff1bd';
      inputBackground = '#ffffff';
      inputBorder = '#a3bad7';
      borderRadius = 'large';
      containerShadow = 'medium';
      break;
    case 'pop-art':
      text = label = inputText = '#17121f';
      header = '#d3152d';
      button = progressBar = '#d3152d';
      background = '#ffe44d';
      inputBackground = '#ffffff';
      inputBorder = '#17121f';
      borderRadius = 'medium';
      containerShadow = 'none';
      break;
    case 'voltage':
      text = label = inputText = '#15101f';
      header = '#15101f';
      button = progressBar = '#5b1fe0';
      background = '#ddd1ff';
      inputBackground = '#f8f5ff';
      inputBorder = '#8d7bb8';
      borderRadius = 'medium';
      containerShadow = 'large';
      break;
    case 'speedway':
      text = label = inputText = '#0d1430';
      header = '#0d1430';
      button = progressBar = '#1546d6';
      background = '#e6ecfb';
      inputBackground = '#f5f8ff';
      inputBorder = '#a9b7dc';
      borderRadius = 'small';
      containerShadow = 'large';
      break;
    case 'big-deal':
      text = label = inputText = '#2a164f';
      header = '#2a164f';
      button = progressBar = '#c2370a';
      background = '#ffefb5';
      inputBackground = '#ffffff';
      inputBorder = '#d8c3a5';
      borderRadius = 'large';
      containerShadow = 'large';
      break;
    case 'fresh-bread':
      text = label = inputText = header = '#3d2415';
      button = progressBar = '#8f4a1f';
      background = '#f0e2cb';
      font = 'serif';
      inputBackground = '#fffefb';
      inputBorder = '#d6bd9c';
      borderRadius = 'large';
      containerShadow = 'large';
      break;
    case 'fiesta':
      text = label = inputText = '#43153a';
      header = button = progressBar = '#b5126a';
      background = '#ffe9e4';
      inputBackground = '#ffffff';
      inputBorder = '#dfb1cb';
      borderRadius = 'large';
      containerShadow = 'large';
      break;
    case 'tropical':
      text = label = inputText = '#0f3b34';
      header = '#b8234f';
      button = progressBar = '#0b6b57';
      background = '#e4f6e6';
      inputBackground = '#f4fbf5';
      inputBorder = '#a5cbb9';
      font = 'serif';
      borderRadius = 'large';
      containerShadow = 'large';
      break;
    case 'mosaic':
      text = label = inputText = header = button = '#232046';
      progressBar = '#c2410c';
      background = '#fdf0dc';
      inputBackground = '#ffffff';
      inputBorder = '#b9b5cf';
      borderRadius = 'large';
      containerShadow = 'large';
      break;
    case 'retro':
      text = label = inputText = header = '#46251e';
      button = progressBar = '#b63221';
      background = '#f8e6c5';
      inputBackground = '#fffdf6';
      inputBorder = '#ac8065';
      borderRadius = 'large';
      containerShadow = 'large';
      break;
    case 'aurora':
      text = label = inputText = header = '#20234a';
      button = progressBar = '#5542c9';
      background = '#e9eaff';
      inputBackground = '#ffffff';
      inputBorder = '#c1c4e2';
      borderRadius = 'large';
      containerShadow = 'large';
      break;
    case 'cosmic':
      // Custom previews use a lightened sheet and white button text.
      text = label = header = '#14152f';
      button = progressBar = '#6043bd';
      background = '#090b21';
      inputBackground = '#1f2145';
      inputBorder = '#63669a';
      inputText = '#f6f5ff';
      borderRadius = 'large';
      containerShadow = 'large';
      break;
    case 'brutalist':
      text = label = inputText = header = button = progressBar = '#151515';
      background = '#eae9e2';
      inputBackground = '#ffffff';
      inputBorder = '#151515';
      borderRadius = 'none';
      containerShadow = 'none';
      break;
    case 'pastel-dream':
      text = label = inputText = '#433455';
      header = '#603b79';
      button = progressBar = '#824680';
      background = '#fbe7f3';
      inputBackground = '#f7f3ff';
      inputBorder = '#c6b7d9';
      borderRadius = 'large';
      containerShadow = 'large';
      break;
    case 'promotional':
      text = label = inputText = '#40192a';
      header = '#971333';
      button = progressBar = '#c2163a';
      background = '#ffeadc';
      inputBackground = '#fffaf7';
      inputBorder = '#dbb8b2';
      borderRadius = 'large';
      containerShadow = 'large';
      break;
    case 'brutalist-noir':
      // Custom previews use a lightened sheet and white button text.
      text = label = header = '#0d1018';
      button = progressBar = '#204ada';
      background = '#080a10';
      inputBackground = '#171e2e';
      inputBorder = '#5a7bb4';
      inputText = '#f5f8ff';
      borderRadius = 'none';
      containerShadow = 'none';
      break;
    case 'ocean-breeze':
      text = label = inputText = header = '#0b4054';
      button = progressBar = '#006d78';
      background = '#d7f5f3';
      inputBackground = '#f0fbfa';
      inputBorder = '#95c5c8';
      borderRadius = 'large';
      containerShadow = 'large';
      break;
    case 'neo-modern':
      // Custom previews use a lightened sheet and white button text.
      text = label = header = '#101b1d';
      button = progressBar = '#146655';
      background = '#0a1113';
      inputBackground = '#0b1315';
      inputBorder = '#506769';
      inputText = '#effaf7';
      borderRadius = 'small';
      containerShadow = 'large';
      break;
    case 'modern-bold':
      text = label = inputText = header = '#1c0b33';
      button = '#1c0b33';
      progressBar = '#6a2bf0';
      background = '#ff6130';
      inputBackground = '#fff8ef';
      inputBorder = '#1c0b33';
      borderRadius = 'large';
      containerShadow = 'large';
      break;
    case 'vapor':
      text = label = header = '#200d38';
      button = progressBar = '#a31570';
      background = '#130921';
      inputBackground = '#160c2c';
      inputBorder = '#9265ba';
      inputText = '#fff5ff';
      borderRadius = 'large';
      containerShadow = 'large';
      break;
    case 'art-deco':
      text = label = header = '#0b192c';
      button = progressBar = '#79572a';
      background = '#081222';
      font = 'serif';
      inputBackground = '#10233b';
      inputBorder = '#9e824e';
      inputText = '#fff4de';
      borderRadius = 'none';
      containerShadow = 'large';
      break;
    case 'silk':
      text = label = inputText = header = '#44302e';
      button = '#513534';
      progressBar = '#975b58';
      background = '#f6ede7';
      font = 'serif';
      inputBackground = '#fffcf8';
      inputBorder = '#cdbbb2';
      borderRadius = 'medium';
      containerShadow = 'medium';
      break;
    case 'monospace-terminal':
      text = label = header = '#07140f';
      button = progressBar = '#14633e';
      background = '#040b09';
      font = 'mono';
      inputBackground = '#06100c';
      inputBorder = '#458563';
      inputText = '#d7ffe3';
      borderRadius = 'small';
      containerShadow = 'large';
      break;
  }

  return { 
    text, button, background, header, font,
    label, inputBackground, inputBorder, inputText,
    borderRadius, containerShadow, progressBar
  };
}

// Helper function to lighten a color
export function lightenColor(color: string, percent: number = 20): string {
  // Handle gradients by returning a semi-transparent white overlay
  if (color.includes('gradient')) {
    return color;
  }
  
  // Convert hex to RGB
  const hexToRgb = (hex: string): { r: number; g: number; b: number } | null => {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
      r: parseInt(result[1], 16),
      g: parseInt(result[2], 16),
      b: parseInt(result[3], 16)
    } : null;
  };
  
  // If it's already an rgb/rgba color
  if (color.startsWith('rgb')) {
    const match = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*(\d+(?:\.\d+)?))?\)/);
    if (match) {
      const r = parseInt(match[1]);
      const g = parseInt(match[2]);
      const b = parseInt(match[3]);
      const a = match[4] ? parseFloat(match[4]) : 1;
      
      // Lighten by mixing with white
      const newR = Math.min(255, r + (255 - r) * (percent / 100));
      const newG = Math.min(255, g + (255 - g) * (percent / 100));
      const newB = Math.min(255, b + (255 - b) * (percent / 100));
      
      return `rgba(${Math.round(newR)}, ${Math.round(newG)}, ${Math.round(newB)}, ${a})`;
    }
  }
  
  // Handle hex colors
  const rgb = hexToRgb(color);
  if (rgb) {
    // Lighten by mixing with white
    const newR = Math.min(255, rgb.r + (255 - rgb.r) * (percent / 100));
    const newG = Math.min(255, rgb.g + (255 - rgb.g) * (percent / 100));
    const newB = Math.min(255, rgb.b + (255 - rgb.b) * (percent / 100));
    
    // Convert back to hex
    const toHex = (n: number) => {
      const hex = Math.round(n).toString(16);
      return hex.length === 1 ? '0' + hex : hex;
    };
    
    return `#${toHex(newR)}${toHex(newG)}${toHex(newB)}`;
  }
  
  // Return original color if we can't parse it
  return color;
}