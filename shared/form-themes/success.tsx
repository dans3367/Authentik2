import { CheckCircle2 } from 'lucide-react';
import { publicFormThemes, type HeaderPhoto, type PlacedSticker } from './index';
import { FormHeaderArt } from './header-photo';
import { FormStickers } from './stickers/sticker';
import { FormPromotionCard } from './promotion';
import { customSuccessMessage, defaultSuccessMessage, type FormPromotion } from '../formSuccess';

interface FormSuccessCardProps {
  theme?: Pick<(typeof publicFormThemes)[string], 'card' | 'header' | 'title' | 'description'> & { id?: string } | null;
  headerPhoto?: HeaderPhoto;
  stickers?: PlacedSticker[];
  message?: string;
  promotion?: FormPromotion;
  language?: string;
}

export function FormSuccessCard({ theme, headerPhoto, stickers, message, promotion, language }: FormSuccessCardProps) {
  // This card is much shorter than the form. Leave out the stickers that would cover its text.
  const clear = stickers?.filter(({ x, y, size }) => y <= 5 || y >= 95 || x + size / 2 < 0 || x - size / 2 > 100);
  const styles = theme ?? publicFormThemes.modern;
  return (
    <div role="status" className={`w-full min-w-0 ${promotion ? 'max-w-2xl' : 'max-w-md'} ${styles.card}`}>
      <div className={styles.header}>
        <FormHeaderArt themeId={theme?.id} photo={headerPhoto} mode="once" />
        <h3 className={`flex items-center space-x-2 ${styles.title}`}>
          <CheckCircle2 className="h-5 w-5 text-green-600" aria-hidden="true" />
          <span>Success!</span>
        </h3>
      </div>
      <div style={{ padding: '16px var(--tf-pad, 24px) 28px' }}>
        <p className={styles.description} style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
          {customSuccessMessage(message) || defaultSuccessMessage}
        </p>
        {promotion && <FormPromotionCard promotion={promotion} language={language} />}
      </div>
      <FormStickers stickers={clear} />
    </div>
  );
}
