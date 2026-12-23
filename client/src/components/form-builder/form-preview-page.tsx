import type { CSSProperties, ReactNode } from 'react';
import type { HeaderPhoto } from '@shared/form-themes';
import { FormBackgroundPhoto } from '@shared/form-themes/header-photo';

export function FormPreviewPage({ className, style, photo, logo, children }: {
  className: string;
  style?: CSSProperties;
  photo?: HeaderPhoto;
  logo: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={`tf-sticker-page ${className}`} style={style}>
      <FormBackgroundPhoto photo={photo} />
      <div className="container tf-preview-stack">
        {logo}
        {children}
      </div>
    </div>
  );
}
