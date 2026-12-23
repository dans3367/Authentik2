import { useState } from 'react';

export interface FormBranding {
  logoUrl?: string | null;
  companyName?: string | null;
}

export interface FormLogoSettings {
  display?: 'logo' | 'name' | 'hidden';
  placement?: 'above' | 'header';
  alignment?: 'left' | 'center' | 'right';
  size?: 'small' | 'medium' | 'large' | 'xlarge';
}

/** Keep the company's current artwork separate from per-form display choices. */
export function useFormLogo(branding?: FormBranding | null, settings?: FormLogoSettings) {
  const [failedUrl, setFailedUrl] = useState<string>();
  const name = branding?.companyName?.trim();
  const url = branding?.logoUrl?.trim();
  const image = settings?.display !== 'name' && url && url !== failedUrl && /^https?:\/\//i.test(url);
  const logo = settings?.display !== 'hidden' && (image || name) ? (
    <div className="tf-form-logo" data-align={settings?.alignment} data-size={settings?.size}>
      {image
        ? <img src={url} alt={name || 'Logo'} onError={() => setFailedUrl(url)} />
        : <span>{name}</span>}
    </div>
  ) : null;

  return settings?.placement === 'header'
    ? { header: logo, above: null }
    : { header: null, above: logo };
}
