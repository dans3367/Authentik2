import type { ReactNode } from 'react';
import { formAppearance, type CustomColors } from './appearance';
import { Check } from 'lucide-react';
import { publicFormThemes, type HeaderPhoto, type PlacedSticker } from './index';
import { FormHeaderArt } from './header-photo';
import { FormStickers } from './stickers/sticker';
import { FormPromotionCard } from './promotion';
import { customSuccessMessage, defaultSuccessMessage, type FormPromotion } from '../formSuccess';

interface FormSuccessCardProps {
  title: string;
  headerLogo?: ReactNode;
  theme?: Pick<(typeof publicFormThemes)[string], 'card' | 'header' | 'title' | 'description'> & { id?: string } | null;
  customColors?: CustomColors;
  headerPhoto?: HeaderPhoto;
  stickers?: PlacedSticker[];
  message?: string;
  promotion?: FormPromotion;
  language?: string;
}

export function FormSuccessCard({ title, theme, customColors, headerPhoto, headerLogo, stickers, message, promotion, language }: FormSuccessCardProps) {
  const styles = theme ?? publicFormThemes.modern;
  const sheet = formAppearance(styles.id ?? 'modern', customColors).sheet;
  return (
    <div {...sheet} role="status" className={styles.card}>
      <div className={styles.header}>
        <FormHeaderArt themeId={theme?.id} photo={headerPhoto} mode="once" speed={customColors?.animationSpeed} />
        {headerLogo}
        <h1 className={styles.title}>{title}</h1>
      </div>
      <div className="p-6">
        <div className="tf-confirmation">
          <div className="tf-confirmation-mark" aria-hidden="true">
            <Check size={24} strokeWidth={3} />
          </div>
          <h2>Success!</h2>
          <p className={styles.description} style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
            {customSuccessMessage(message) || defaultSuccessMessage}
          </p>
        </div>
        {promotion && <FormPromotionCard promotion={promotion} language={language} />}
      </div>
      <FormStickers stickers={stickers} />
    </div>
  );
}
