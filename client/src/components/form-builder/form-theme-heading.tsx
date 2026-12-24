import { FormHeaderArt } from '@shared/form-themes/header-photo';
import type { FormTheme } from '@/types/form-builder';
import { type HeaderPhoto, isFormStyle } from '@shared/form-themes';
import '@shared/form-themes/styles.css';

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
  if (isFormStyle(theme.id)) {
    return (
      <div className="tf-header">
        <FormHeaderArt themeId={theme.id} photo={headerPhoto} autoPlay={animationAutoplay} speed={theme.customColors?.animationSpeed} />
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
      {showTitle && description && <p className={theme.styles.description}>{description}</p>}
    </>
  );
}
