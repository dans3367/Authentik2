"use client"

import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useTranslation } from "react-i18next";
import { useCardDesignerDraft } from "@/hooks/useCardDesignerDraft";
import { BACKGROUND_PRESETS, birthdayArtwork, CARD_COVER_PIXELS, defaultThemeImages } from "@shared/cardEmail";
import { CardDesignerWorkspace } from "./CardDesignerWorkspace";
import { UnsplashCoverPicker } from "./UnsplashCoverPicker";
import { uploadCardImage, validateCardImageFile } from "@/lib/cardImageUpload";

type DesignerData = {
  title: string;
  description?: string;
  message: string;
  imageUrl?: string | null;
  hideCover?: boolean;
  signature?: string;
  themeId?: string;
  customImage?: boolean;
  imagePosition?: { x: number; y: number };
  imageScale?: number;
  cardName?: string;
  sendDate?: string; // ISO date string (YYYY-MM-DD)
  occasionType?: string; // Type of occasion/holiday (e.g., "Mother's Day", "Christmas", "Valentine's Day")
  backgroundGradient?: string; // ID of the selected background gradient preset, or a custom "#rrggbb" color
};

interface CardDesignerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialThemeId?: string;
  initialData?: Partial<DesignerData>;
  onSave?: (data: DesignerData) => void;
  onPreviewChange?: (data: DesignerData) => void;
  onMakeActive?: (themeId: string, data: DesignerData) => void;
  isCurrentlyActive?: boolean;
  senderName?: string;
  customerInfo?: {
    firstName?: string;
    lastName?: string;
  };
  businessName?: string;
  holidayId?: string;
  isHolidayDisabled?: boolean;
  onToggleHoliday?: (holidayId: string) => void;
  customCardActive?: boolean;
  onToggleCustomCardActive?: () => void;
  // Promotion props
  selectedPromotions?: string[];
  onPromotionsChange?: (promotionIds: string[]) => void;
  // Hide promotions tab (for birthday cards)
  hidePromotionsTab?: boolean;
  // Hide tabs entirely and show design content directly
  hideTabs?: boolean;
  // Hide description field (for birthday cards)
  hideDescription?: boolean;
}

export function CardDesignerDialog({ open, onOpenChange, initialThemeId, initialData, onSave, onPreviewChange, onMakeActive, isCurrentlyActive, senderName, customerInfo, businessName, holidayId, isHolidayDisabled, onToggleHoliday, customCardActive, onToggleCustomCardActive, selectedPromotions = [], onPromotionsChange, hidePromotionsTab = false, hideTabs = false, hideDescription = false }: CardDesignerDialogProps) {
  const [title, setTitle] = useState(initialData?.title ?? "");
  const [description, setDescription] = useState(initialData?.description ?? "");
  const [message, setMessage] = useState(initialData?.message ?? "");
  const [imageUrl, setImageUrl] = useState<string | null>(() => {
    // First check if we have an explicit imageUrl in initialData
    if (initialData?.imageUrl) {
      console.log('🖼️ [CardDesignerDialog] Initializing with imageUrl from initialData:', initialData.imageUrl);
      return initialData.imageUrl;
    }
    // Special case for sparkle-cake theme
    if (initialThemeId === "sparkle-cake") {
      return "/images/birthday-sparkle.jpg";
    }
    return null;
  });
  const [signature, setSignature] = useState(initialData?.signature ?? "");
  const [emojiCount, setEmojiCount] = useState<number>(0);
  // Initialize customImage properly based on whether this is a custom card with an image
  const [customImage, setCustomImage] = useState<boolean>(() => {
    const isCustomCard = initialThemeId && initialThemeId.startsWith('custom-');
    // If it's a custom card and has an imageUrl, it's a custom image
    if (isCustomCard && initialData?.imageUrl) return true;
    // Otherwise use the explicit customImage flag if provided
    return initialData?.customImage ?? false;
  });
  const [cardName, setCardName] = useState(initialData?.cardName ?? "");
  const [sendDate, setSendDate] = useState(initialData?.sendDate ?? "");
  const [occasionType, setOccasionType] = useState(initialData?.occasionType ?? "");
  const [backgroundGradient, setBackgroundGradient] = useState(initialData?.backgroundGradient ?? "purple-haze");
  const { t } = useTranslation();
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [unsplashOpen, setUnsplashOpen] = useState(false);

  // Change tracking and confirmation dialog state
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [initialValues, setInitialValues] = useState<{
    title: string;
    description: string;
    message: string;
    imageUrl: string | null;
    signature: string;
    cardName: string;
    sendDate: string;
    occasionType: string;
    customImage: boolean;
    imagePosition: { x: number; y: number };
    imageScale: number;
    backgroundGradient: string;
  } | null>(null);

  const [imageError, setImageError] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Image position and zoom controls
  const [imagePosition, setImagePosition] = useState<{ x: number; y: number }>(
    initialData?.imagePosition ?? { x: 0, y: 0 }
  );
  const [imageScale, setImageScale] = useState(initialData?.imageScale ?? 1);
  const titleInputRef = useRef<HTMLInputElement>(null);


  // Initialize state on open
  useEffect(() => {
    if (!open) return;
    setTitle(initialData?.title ?? "");
    setDescription(initialData?.description ?? "");
    setMessage(initialData?.message ?? "");
    setSignature(initialData?.signature ?? "");
    setCardName(initialData?.cardName ?? "");
    setSendDate(initialData?.sendDate ?? "");
    setBackgroundGradient(initialData?.backgroundGradient ?? "purple-haze");
    setOccasionType(initialData?.occasionType ?? "");

    const isCustomTheme = initialThemeId === "custom" || initialThemeId?.startsWith("custom-");
    const finalCustomImage = Boolean(isCustomTheme || (initialData?.customImage && initialData.imageUrl));
    const defaultImage = initialThemeId && Object.hasOwn(defaultThemeImages, initialThemeId)
      ? defaultThemeImages[initialThemeId as keyof typeof defaultThemeImages]
      : null;
    const selectedImage = finalCustomImage ? initialData?.imageUrl : defaultImage;
    const finalImageUrl = initialData?.hideCover || !selectedImage ? null :
      birthdayArtwork(initialThemeId || "default", selectedImage) ?? null;
    setImageUrl(finalImageUrl);
    setCustomImage(finalCustomImage);

    const finalImagePosition = initialData?.imagePosition ?? { x: 0, y: 0 };
    const finalImageScale = initialData?.imageScale ?? 1;

    setImagePosition(finalImagePosition);
    setImageScale(finalImageScale);

    // Reset image error state on initialization
    setImageError(false);

    setInitialValues({
      cardName: initialData?.cardName ?? "",
      sendDate: initialData?.sendDate ?? "",
      occasionType: initialData?.occasionType ?? "",
      title: initialData?.title ?? "",
      description: initialData?.description ?? "",
      message: initialData?.message ?? "",
      imageUrl: finalImageUrl,
      signature: initialData?.signature ?? "",
      customImage: finalCustomImage,
      imagePosition: finalImagePosition,
      imageScale: finalImageScale,
      backgroundGradient: initialData?.backgroundGradient ?? "purple-haze",
    });

    // Reset change tracking
    setHasUnsavedChanges(false);


  }, [open, initialThemeId, initialData]);

  // Emoji count: compute based on plain text extracted from the rich text HTML
  useEffect(() => {
    if (!open) return;
    const extractText = (html: string): string => {
      const div = document.createElement('div');
      div.innerHTML = html || '';
      return div.textContent || div.innerText || '';
    };
    const countEmojis = (text: string): number => {
      try {
        // Prefer modern Unicode property escape when available
        const re = /\p{Extended_Pictographic}/gu;
        return (text.match(re) || []).length;
      } catch {
        // Fallback broad ranges covering most emoji blocks
        const re = /[\u203C-\u3299\u00A9\u00AE\u2122\u231A-\u231B\u23E9-\u23EC\u23F0\u23F3\u25FD-\u25FE\u2600-\u27BF\u2B50\u2B55\u2934-\u2935\u2194-\u2199\u1F004\u1F0CF\u1F170-\u1F171\u1F17E-\u1F17F\u1F18E\u1F191-\u1F19A\u1F1E6-\u1F1FF\u1F201-\u1F202\u1F21A\u1F22F\u1F232-\u1F23A\u1F250-\u1F251\u1F300-\u1F6FF\u1F900-\u1F9FF\u1FA70-\u1FAFF]/g;
        return (text.match(re) || []).length;
      }
    };
    const plain = extractText(message);
    setEmojiCount(countEmojis(plain));
  }, [open, message]);

  // Call preview change callback for real-time updates
  useEffect(() => {
    if (!open || !onPreviewChange) return;

    const previewData: DesignerData = {
      title,
      description,
      message,
      imageUrl: imageUrl ?? undefined,
      signature,
      themeId: initialThemeId,
      hideCover: !imageUrl,
      customImage,
      imagePosition,
      imageScale,
      backgroundGradient,
    };

    // Debounce the preview updates to avoid too many calls
    const timeoutId = setTimeout(() => {
      try {
        onPreviewChange(previewData);
      } catch (error) {
        console.warn('Error calling onPreviewChange:', error);
      }
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [open, title, description, message, imageUrl, signature, initialThemeId, customImage, imagePosition, imageScale, backgroundGradient]); // Removed onPreviewChange from dependencies

  // Debug effect to track image state changes
  useEffect(() => {
    if (open) {
      console.log('🔍 [Card Designer] Image state changed:', {
        imageUrl: imageUrl ? imageUrl.substring(0, 50) + '...' : null,
        customImage,
        imageError,
        initialThemeId,
        uploading
      });
    }
  }, [open, imageUrl, customImage, imageError, initialThemeId, uploading]);

  // Change detection effect
  useEffect(() => {
    if (!open || !initialValues) return;

    const hasChanges =
      cardName !== initialValues.cardName ||
      sendDate !== initialValues.sendDate ||
      occasionType !== initialValues.occasionType ||
      title !== initialValues.title ||
      description !== initialValues.description ||
      message !== initialValues.message ||
      imageUrl !== initialValues.imageUrl ||
      signature !== initialValues.signature ||
      customImage !== initialValues.customImage ||
      imagePosition.x !== initialValues.imagePosition.x ||
      imagePosition.y !== initialValues.imagePosition.y ||
      imageScale !== initialValues.imageScale ||
      backgroundGradient !== initialValues.backgroundGradient;

    setHasUnsavedChanges(hasChanges);
  }, [open, initialValues, cardName, sendDate, occasionType, title, description, message, imageUrl, signature, customImage, imagePosition, imageScale, backgroundGradient]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handlePickImage = () => fileInputRef.current?.click();
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    console.log('📸 [Card Designer] File selected:', file.name, file.type, file.size);

    // Validate file using the validation function
    const validation = validateCardImageFile(file);
    if (!validation.valid) {
      alert(validation.error);
      return;
    }

    // Check image dimensions for quality recommendations
    const checkImageQuality = () => {
      return new Promise<boolean>((resolve) => {
        const img = new Image();
        img.onload = () => {
          console.log('📸 [Card Designer] Image dimensions:', img.width, 'x', img.height);

          // Recommend higher resolution for better quality
          const minRecommendedWidth = CARD_COVER_PIXELS;
          if (img.width < minRecommendedWidth) {
            const shouldContinue = confirm(
              `This image is ${img.width}px wide. For best quality, we recommend images at least ${minRecommendedWidth}px wide. Continue anyway?`
            );
            resolve(shouldContinue);
          } else {
            resolve(true);
          }
        };
        img.onerror = () => resolve(true); // Continue if can't read dimensions
        img.src = URL.createObjectURL(file);
      });
    };

    const shouldProceed = await checkImageQuality();
    if (!shouldProceed) return;

    setUploading(true);
    setImageError(false);

    try {
      // Clean up previous blob URL if it exists
      if (imageUrl && imageUrl.startsWith('blob:')) {
        URL.revokeObjectURL(imageUrl);
      }

      console.log('📸 [Card Designer] Starting upload to R2...');

      // Upload to R2 via our API
      const result = await uploadCardImage({
        file,
        oldImageUrl: imageUrl || undefined, // Pass current image URL for cleanup
        onProgress: (progress) => {
          console.log('📸 [Card Designer] Upload progress:', progress);
        }
      });

      if (result.success && result.url) {
        console.log('📸 [Card Designer] Upload successful:', result.url);
        setImageUrl(result.url);
        setImagePosition({ x: 0, y: 0 });
        setImageScale(1);
        setCustomImage(true); // Mark as custom when user uploads new image
        setImageError(false);

        // Note: When user uploads a new image, the save function will automatically
        // switch to custom theme since customImage is now true
      } else {
        console.error('📸 [Card Designer] Upload failed:', result.error);
        alert(result.error || 'Upload failed. Please try again.');
        setImageError(true);
      }

      // Clear the file input so the same file can be selected again if needed
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (error) {
      console.error('📸 [Card Designer] Upload error:', error);
      alert('Error uploading image. Please try again.');
      setImageError(true);
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveImage = () => {
    console.log('🗑️ [Card Designer] Removing image:', imageUrl);

    // Clean up object URL if it exists (only for blob URLs, not R2 URLs)
    if (imageUrl && imageUrl.startsWith('blob:')) {
      URL.revokeObjectURL(imageUrl);
    }

    setImageUrl(null);
    setCustomImage(false);
    setImageError(false); // Clear any error state
    setImagePosition({ x: 0, y: 0 });
    setImageScale(1);

    console.log('✅ [Card Designer] Image removal complete');
  };

  // Cleanup object URLs on unmount
  useEffect(() => {
    return () => {
      if (imageUrl && imageUrl.startsWith('blob:')) {
        URL.revokeObjectURL(imageUrl);
      }
    };
  }, [imageUrl]);

  const selectCover = (url: string) => {
    setImageUrl(url);
    setCustomImage(true);
    setImageError(false);
    setGalleryOpen(false);
    setImagePosition({ x: 0, y: 0 });
    setImageScale(1);
  };

  // Image manipulation functions
  const handleZoomIn = () => {
    setImageScale(prev => Math.min(prev + 0.1, 2)); // Reduced max zoom to prevent excessive blurriness
  };

  const handleZoomOut = () => {
    setImageScale(prev => Math.max(prev - 0.1, 0.8)); // Reduced min zoom to maintain quality
  };

  const handleResetPosition = () => {
    setImagePosition({ x: 0, y: 0 });
    setImageScale(1);
  };

  // Reset functionality
  const handleReset = () => {
    const isCustomTheme = initialThemeId === 'custom' || (initialThemeId && initialThemeId.startsWith('custom-'));
    const resetMessage = isCustomTheme
      ? "Are you sure you want to reset the card? This will clear all content including the image, title, message, and signature."
      : "Are you sure you want to reset the text? This will clear the title, message, and signature.";

    const confirmed = confirm(resetMessage);

    if (confirmed) {
      // Always clear text content
      setTitle("");
      setMessage("");
      setSignature("");

      // Only reset image for custom theme/cards
      if (isCustomTheme) {
        console.log('🔄 [Card Designer] Resetting custom theme');

        handleRemoveImage();
        console.log('✅ [Card Designer] Custom theme reset complete');
      }

      // Focus on title input for immediate editing
      setTimeout(() => {
        titleInputRef.current?.focus();
      }, 100);
    }
  };

  const cardData: DesignerData = {
    title,
    description,
    message,
    imageUrl,
    signature,
    themeId: initialThemeId,
    hideCover: !imageUrl,
    customImage,
    imagePosition,
    imageScale,
    cardName,
    sendDate,
    occasionType,
    backgroundGradient
  };

  const restoreDraft = useCardDesignerDraft(
    open,
    `birthdayCardDesignerDraft:${initialThemeId || 'default'}`,
    open ? JSON.stringify(cardData) : ""
  );

  const handleSave = () => {
    onSave?.(cardData);
    setHasUnsavedChanges(false); // Reset change tracking after save
    onOpenChange(false);
  };

  return (
    <>
      <CardDesignerWorkspace
        key={initialThemeId}
        schedule={initialThemeId?.startsWith('custom-') ? {
          cardName, sendDate, occasionType,
          onName: setCardName, onDate: setSendDate, onOccasion: setOccasionType,
        } : undefined}
        title={title}
        titleRef={titleInputRef}
        onTitle={setTitle}
        description={hideTabs && !hideDescription ? description : undefined}
        onDescription={setDescription}
        editor={{
          value: typeof message === "string" ? message : "",
          onChange: setMessage,
          customerInfo, businessName, occasionType,
        }}
        emojiCount={emojiCount}
        signature={signature}
        senderName={senderName}
        image={{
          url: imageUrl, position: imagePosition, scale: imageScale,
          uploading, error: imageError, onError: setImageError,
          onUpload: handlePickImage, onBrowse: () => setUnsplashOpen(true),
          onGallery: () => setGalleryOpen(true), galleryLabel: t("cards.ui.birthdayGallery"), onRemove: handleRemoveImage,
          onZoomIn: handleZoomIn, onZoomOut: handleZoomOut, onResetPosition: handleResetPosition,
        }}
        background={{ presets: BACKGROUND_PRESETS, selected: backgroundGradient, onSelect: setBackgroundGradient }}
        birthday
        promotions={hideTabs || hidePromotionsTab ? undefined : {
          selected: selectedPromotions, onChange: onPromotionsChange,
        }}
        activation={onToggleCustomCardActive ? {
          active: customCardActive !== false, onToggle: onToggleCustomCardActive,
        } : holidayId && onToggleHoliday && !initialThemeId?.startsWith('custom-') ? {
          active: !isHolidayDisabled, onToggle: () => onToggleHoliday(holidayId), holiday: true,
        } : undefined}
        isCurrentlyActive={isCurrentlyActive}
        onMakeActive={onMakeActive && (() => {
          const themeId = customImage ? "custom" : initialThemeId || "default";
          onMakeActive(themeId, { ...cardData, themeId });
        })}
        resetIncludesImage={initialThemeId === 'custom' || !!initialThemeId?.startsWith('custom-')}
        onReset={handleReset}
        open={open}
        hasUnsavedChanges={hasUnsavedChanges}
        onClose={() => {
          if (hasUnsavedChanges && initialValues) {
            restoreDraft();
            onPreviewChange?.({ ...initialValues, hideCover: !initialValues.imageUrl, themeId: initialThemeId });
          }
          onOpenChange(false);
        }}
        onSave={handleSave}
      />
      <input ref={fileInputRef} type="file" accept="image/jpeg,image/jpg,image/png,image/webp,image/gif"
        onChange={handleFileChange} hidden />

      <UnsplashCoverPicker
        open={unsplashOpen}
        onOpenChange={setUnsplashOpen}
        onSelect={selectCover}
      />

      <Dialog open={galleryOpen} onOpenChange={setGalleryOpen}>
        <DialogContent className="max-w-[95vw] sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t("cards.ui.birthdayGallery")}</DialogTitle>
            <DialogDescription>{t("cards.ui.chooseTheme")}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-3">
            {Object.entries(defaultThemeImages).map(([id, url]) => (
              <button type="button" key={id} onClick={() => selectCover(url)}>
                <img className="mb-2 w-full rounded-lg" src={url} alt="" />
                {t("cards.ui." + id)}
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

    </>
  );
}

export type { DesignerData };


