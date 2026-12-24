import { FormHeaderArt } from '@shared/form-themes/header-photo';
import type { FormTheme } from '@/types/form-builder';
import { type HeaderPhoto, isFormStyle, isPhotoStyle } from '@shared/form-themes';
import '@shared/form-themes/styles.css';

// Function to get theme-specific description styles
const getDescriptionStyles = (themeId: string): string => {
  switch (themeId) {
    case 'minimal':
      return 'text-gray-600 tracking-wide';
    case 'modern':
      return 'text-gray-700 font-medium';
    case 'professional':
      return 'text-gray-600';
    case 'playful':
      return 'text-purple-600 text-center font-medium';
    case 'elegant':
      return 'text-gray-700 tracking-wide';
    case 'luxury':
      return 'text-yellow-300 text-center tracking-widest font-serif font-light';
    case 'retro':
      return 'text-center font-medium';
    default:
      return 'text-gray-600';
  }
};

export function FormThemeHeading({ theme, title, description, headerPhoto, logo, showTitle = true, animationAutoplay }: {
  animationAutoplay?: boolean;
  headerPhoto?: HeaderPhoto;
  logo?: React.ReactNode;
  showTitle?: boolean;
  theme: FormTheme;
  title: string;
  description?: string;
}) {
  if (!showTitle && !headerPhoto && !logo) return null;
  if (isFormStyle(theme.id) && (!theme.customColors || theme.id === 'modern' || isPhotoStyle(theme.id))) {
    return (
      <div className="tf-header">
        <FormHeaderArt themeId={theme.id} photo={headerPhoto} autoPlay={animationAutoplay} />
        {logo}
        {showTitle && <h1 className="tf-title">{title}</h1>}
        {showTitle && description && <p className="tf-description">{description}</p>}
      </div>
    );
  }

  return (
    <>
      {logo}
      {showTitle && <h1 className={theme.styles.header}>{title}</h1>}
      {showTitle && description && <p className={`mb-6 -mt-4 leading-relaxed ${getDescriptionStyles(theme.id)}`}>{description}</p>}
    </>
  );
}
