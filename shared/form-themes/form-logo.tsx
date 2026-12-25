import { useState } from 'react';

export interface FormBranding {
  logoUrl?: string | null;
  /** The white artwork saved as the blog's dark-mode logo. */
  darkLogoUrl?: string | null;
  companyName?: string | null;
}

export interface FormLogoSettings {
  variant?: 'dark' | 'white';
  display?: 'logo' | 'name' | 'hidden';
  placement?: 'above' | 'header';
  alignment?: 'left' | 'center' | 'right';
  size?: 'small' | 'medium' | 'large' | 'xlarge';
  background?: 'theme' | 'custom' | 'transparent';
  backgroundColor?: string;
}

export function logoBackgroundColor(value?: string) {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : '#ffffff';
}

// Keep the company name legible when it's selected or the image fails.
function nameColor(background: string) {
  const [r, g, b] = [1, 3, 5].map(offset => {
    const channel = parseInt(background.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#000000' : '#ffffff';
}

/** Keep the company's current artwork separate from per-form display choices. */
export function useFormLogo(branding?: FormBranding | null, settings?: FormLogoSettings) {
  const [failed, setFailed] = useState<string[]>([]);
  const name = branding?.companyName?.trim();
  const versions = settings?.variant === 'white'
    ? [branding?.darkLogoUrl, branding?.logoUrl]
    : [branding?.logoUrl, branding?.darkLogoUrl];
  const url = versions.find((value): value is string =>
    typeof value === 'string' && /^https?:\/\//i.test(value) && !failed.includes(value));
  const image = settings?.display !== 'name' && url;
  const backgroundColor = settings?.background === 'custom' ? logoBackgroundColor(settings.backgroundColor) : undefined;
  const logo = settings?.display !== 'hidden' && (image || name) ? (
    <div className="tf-form-logo" data-align={settings?.alignment} data-size={settings?.size} data-background={settings?.background}>
      {image
        ? <img style={{ backgroundColor }} key={image} src={image} alt={name || 'Logo'} onError={() => setFailed(previous => [...previous, image])} />
        : <span style={{ backgroundColor, color: backgroundColor && nameColor(backgroundColor) }}>{name}</span>}
    </div>
  ) : null;

  return settings?.placement === 'header'
    ? { header: logo, above: null }
    : { header: null, above: logo };
}
