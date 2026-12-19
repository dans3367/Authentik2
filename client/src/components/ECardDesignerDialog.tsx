"use client"

import { useEffect, useMemo, useRef, useState } from "react";
import { useCardDesignerDraft } from "@/hooks/useCardDesignerDraft";
import { CardDesignerWorkspace } from "./CardDesignerWorkspace";
import { UnsplashCoverPicker } from "./UnsplashCoverPicker";
import { uploadCardImage, validateCardImageFile } from "@/lib/cardImageUpload";
import { useTranslation } from "react-i18next";

type DesignerData = {
  title: string;
  description?: string;
  message: string;
  imageUrl?: string | null;
  signature?: string;
  themeId?: string;
  customImage?: boolean;
  imagePosition?: { x: number; y: number };
  imageScale?: number;
  cardName?: string;
  sendDate?: string; // ISO date string (YYYY-MM-DD)
  occasionType?: string; // Type of occasion/holiday (e.g., "Mother's Day", "Christmas", "Valentine's Day")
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
  customCardToggleLoading?: boolean;
  // Promotion props
  selectedPromotions?: string[];
  onPromotionsChange?: (promotionIds: string[]) => void;
  // Hide promotions tab (for birthday cards)
  hidePromotionsTab?: boolean;
  // Hide tabs entirely and show design content directly
  hideTabs?: boolean;
  // Hide description field (for birthday cards)
  hideDescription?: boolean;
  // Pass theme metadata from parent to ensure consistency
  themeMetadataById?: Record<string, { image?: string | null }>;
}

export function ECardDesignerDialog({ open, onOpenChange, initialThemeId, initialData, onSave, onPreviewChange, onMakeActive, isCurrentlyActive, senderName, customerInfo, businessName, holidayId, isHolidayDisabled, onToggleHoliday, customCardActive, onToggleCustomCardActive, customCardToggleLoading = false, selectedPromotions = [], onPromotionsChange, hidePromotionsTab = false, hideTabs = false, hideDescription = false, themeMetadataById = {} }: CardDesignerDialogProps) {
  const { t } = useTranslation();

  // Detect custom card mode: custom- prefixed IDs (new cards) OR UUID-based IDs from API
  // UUID cards have cardName/sendDate in initialData and their themeId is not in themeMetadataById
  const isCustomCardMode = Boolean(
    initialThemeId === 'custom' ||
    (initialThemeId && initialThemeId.startsWith('custom-')) ||
    (initialData?.cardName) ||
    (initialThemeId && initialData?.customImage === true && !themeMetadataById[initialThemeId])
  );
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
    // If it's a custom card (custom- prefix or UUID from API) and has an imageUrl, it's a custom image
    if (isCustomCardMode && initialData?.imageUrl) return true;
    // Otherwise use the explicit customImage flag if provided
    return initialData?.customImage ?? false;
  });
  const [cardName, setCardName] = useState(initialData?.cardName ?? "");

  // Compute a theme-based default title for AI context when explicit title is empty
  const aiDefaultTitle = useMemo(() => {
    const themeId = initialThemeId || 'default';
    const defaults: Record<string, string> = {
      'default': t('ecards.preview.defaultTitle') || 'Merry Christmas!',
      'romantic-roses': t('ecards.preview.valentinesDay') || "Happy Valentine's Day!",
      'sweet-hearts': t('ecards.preview.valentinesDay') || "Happy Valentine's Day!",
      'shamrock-charm': t('ecards.preview.stPatricksDay') || "Happy St. Patrick\'s Day!",
      'floral-delight': "Happy Mother's Day!",
      'classic-tools': "Happy Father's Day!",
      'stars-and-stripes': t('ecards.preview.independenceDay') || "Happy Independence Day!",
      'pastel-eggs': t('ecards.preview.easter') || "Celebrate Easter with Joy!",
      'midnight-sparkles': t('ecards.preview.newYearsDay') || "Happy New Year!",
    };
    const explicit = (title || '').trim();
    return explicit || defaults[themeId] || '';
  }, [initialThemeId, title, t]);
  const [sendDate, setSendDate] = useState(initialData?.sendDate ?? "");
  const [occasionType, setOccasionType] = useState(initialData?.occasionType ?? "");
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
  } | null>(null);

  const [imageError, setImageError] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Image position and zoom controls
  const [imagePosition, setImagePosition] = useState<{ x: number; y: number }>(
    initialData?.imagePosition ?? { x: 0, y: 0 }
  );
  const [imageScale, setImageScale] = useState(initialData?.imageScale ?? 1);
  const titleInputRef = useRef<HTMLInputElement>(null);

  // Track whether we've initialized for the current open session and which themeId was used
  const hasInitializedRef = useRef(false);
  const initializedThemeIdRef = useRef<string | null | undefined>(null);

  // Initialize state on open
  useEffect(() => {
    if (!open) {
      // Reset the initialization flag when modal closes
      hasInitializedRef.current = false;
      initializedThemeIdRef.current = null;
      return;
    }

    // Allow re-initialization if the themeId changed (handles React batching race condition
    // where dialog opens with stale data before designerThemeId state update propagates)
    const themeIdChanged = hasInitializedRef.current && initializedThemeIdRef.current !== initialThemeId;
    
    // Only initialize once per open session to prevent resets during editing
    if (hasInitializedRef.current && !themeIdChanged) {
      console.log('🔒 [Card Designer] Already initialized, skipping reset to preserve user edits');
      return;
    }
    
    if (themeIdChanged) {
      console.log('🔄 [Card Designer] ThemeId changed from', initializedThemeIdRef.current, 'to', initialThemeId, '- re-initializing');
    }

    console.log('🎬 [Card Designer] First initialization for this session, themeId:', initialThemeId);
    hasInitializedRef.current = true;
    initializedThemeIdRef.current = initialThemeId;
    setTitle(initialData?.title ?? "");
    setDescription(initialData?.description ?? "");
    setMessage(initialData?.message ?? "");
    setSignature(initialData?.signature ?? "");
    setCardName(initialData?.cardName ?? "");
    setSendDate(initialData?.sendDate ?? "");
    setOccasionType(initialData?.occasionType ?? "");

    // Get theme metadata from parent component - use this as the source of truth for default images
    // This ensures the modal shows the same images as displayed in the themes grid

    // Determine if this should use custom image based on initialData
    const hasCustomImageData = initialData?.customImage === true && initialData?.imageUrl;
    // Also detect UUID-based custom cards from the API (not 'custom-' prefixed but not a known default theme)
    const isCustomTheme = initialThemeId === 'custom' || (initialThemeId && initialThemeId.startsWith('custom-')) || initialData?.customImage === true || (initialThemeId && initialData?.imageUrl && !themeMetadataById[initialThemeId]);

    console.log('🎨 [Card Designer] Initializing with:', {
      initialThemeId,
      hasCustomImageData,
      isCustomTheme,
      initialImageUrl: initialData?.imageUrl,
      initialCustomImage: initialData?.customImage,
      currentImageUrlState: imageUrl,
      fullInitialData: initialData,
      condition1: `hasCustomImageData (${hasCustomImageData})`,
      condition2: `isCustomTheme (${isCustomTheme}) && imageUrl (${!!initialData?.imageUrl})`
    });

    // Set image state based on theme and data - PRESERVE CUSTOM IMAGES
    if (hasCustomImageData) {
      // Has explicit custom image data - always preserve this
      console.log('📸 Setting custom image:', initialData.imageUrl);
      setImageUrl(initialData.imageUrl ?? null);
      setCustomImage(true);
    } else if (isCustomTheme && initialData?.imageUrl) {
      // Custom theme/card with saved image URL (even if customImage flag is missing)
      console.log('📸 Setting custom theme/card image from saved data:', initialData.imageUrl);
      setImageUrl(initialData.imageUrl);
      setCustomImage(true);
    } else if (!isCustomTheme && initialThemeId) {
      // Default theme - use image from initialData or fallback to themeMetadataById
      const themeImage = initialData?.imageUrl || themeMetadataById[initialThemeId]?.image;
      if (themeImage) {
        console.log('🎭 Setting default theme image for:', initialThemeId, 'URL:', themeImage);
        setImageUrl(themeImage);
        setCustomImage(false);
      } else {
        console.log('⚠️ No theme image found for:', initialThemeId);
        setImageUrl(null);
        setCustomImage(false);
      }
    } else {
      // Custom theme without custom image or unknown theme
      console.log('🎨 Custom theme without image - clearing state');
      setImageUrl(null);
      setCustomImage(Boolean(isCustomTheme));
    }

    const finalImagePosition = initialData?.imagePosition ?? { x: 0, y: 0 };
    const finalImageScale = initialData?.imageScale ?? 1;

    setImagePosition(finalImagePosition);
    setImageScale(finalImageScale);

    // Reset image error state on initialization
    setImageError(false);

    // Store initial values for change tracking
    const finalImageUrl: string | null = hasCustomImageData ? (initialData.imageUrl ?? null) :
      (isCustomTheme && initialData?.imageUrl) ? initialData.imageUrl :
        (!isCustomTheme && initialThemeId) ?
          (initialData?.imageUrl || themeMetadataById[initialThemeId]?.image || null) : null;

    const finalCustomImage: boolean = Boolean(hasCustomImageData || isCustomTheme);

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
        const re = new RegExp('\\p{Extended_Pictographic}', 'gu');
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

  // If theme changes while open and no custom image chosen, update to theme's default image
  useEffect(() => {
    if (!open) return;

    // Check if this is a custom card (starts with 'custom-', has customImage flag, or has imageUrl with a non-theme ID)
    // Cards from the API have UUID IDs, not 'custom-' prefixed, so we also check if the themeId
    // is NOT a known default theme (i.e., not in themeMetadataById) and has an imageUrl
    const isCustomCard = isCustomCardMode;

    // Don't run this effect for custom cards - they manage their own images
    if (isCustomCard) {
      console.log('🔒 [Card Designer] Custom card detected, skipping theme change effect');
      return;
    }

    // Don't override custom images - this is the key fix
    if (customImage && imageUrl) {
      console.log('🔒 [Card Designer] Preserving custom image, skipping theme change effect');
      return;
    }

    // Theme images should come from the parent component via initialData
    // This ensures consistency between the themes grid and the designer modal

    console.log('🔄 [Card Designer] Theme change effect triggered:', {
      initialThemeId,
      customImage,
      currentImageUrl: imageUrl
    });

    if (initialThemeId === 'custom') {
      // For custom theme, only clear if no custom image is set
      if (!customImage && !imageUrl) {
        console.log('🎨 Custom theme with no image - clearing');
        setImageUrl(null);
        setImageError(false);
      }
    } else if (initialThemeId && !customImage) {
      // For default themes, only set if not using a custom image
      const themeImage = initialData?.imageUrl || themeMetadataById[initialThemeId]?.image;
      if (themeImage) {
        console.log('🎭 Setting default theme image for:', initialThemeId, 'URL:', themeImage);
        setImageUrl(themeImage);
        setImageError(false);
      }
    }
  }, [initialThemeId, open, initialData?.customImage, initialData?.imageUrl]);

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
      customImage,
      imagePosition,
      imageScale,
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
  }, [open, title, description, message, imageUrl, signature, initialThemeId, customImage, imagePosition, imageScale]); // Removed onPreviewChange from dependencies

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
      imageScale !== initialValues.imageScale;

    setHasUnsavedChanges(hasChanges);
  }, [open, initialValues, cardName, sendDate, occasionType, title, description, message, imageUrl, signature, customImage, imagePosition, imageScale]);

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
          const minRecommendedWidth = 1200; // For good quality at 600px width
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

  // The picker returns the copy stored in R2, already sized for email.
  const selectUnsplashImage = (url: string) => {
    setImageUrl(url);
    setCustomImage(true);
    setImageError(false);
    setImagePosition({ x: 0, y: 0 });
    setImageScale(1);
  };

  // Reset functionality
  const handleReset = () => {
    const isCustomTheme = isCustomCardMode || customImage;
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
    customImage,
    imagePosition,
    imageScale,
    cardName,
    sendDate,
    occasionType
  };

  const restoreDraft = useCardDesignerDraft(
    open,
    `eCardDesignerDraft:${initialThemeId || 'default'}`,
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
        schedule={isCustomCardMode ? {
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
          defaultTitle: aiDefaultTitle,
        }}
        emojiCount={emojiCount}
        signature={signature}
        senderName={senderName}
        image={{
          url: imageUrl, position: imagePosition, scale: imageScale,
          uploading, error: imageError, onError: setImageError,
          onUpload: handlePickImage, onBrowse: () => setUnsplashOpen(true), onRemove: handleRemoveImage,
        }}
        promotions={hideTabs || hidePromotionsTab ? undefined : {
          selected: selectedPromotions, onChange: onPromotionsChange,
        }}
        activation={onToggleCustomCardActive ? {
          active: customCardActive !== false, onToggle: onToggleCustomCardActive, loading: customCardToggleLoading,
        } : holidayId && onToggleHoliday && !isCustomCardMode ? {
          active: !isHolidayDisabled, onToggle: () => onToggleHoliday(holidayId), holiday: true,
        } : undefined}
        isCurrentlyActive={isCurrentlyActive}
        onMakeActive={onMakeActive && (() => {
          const themeId = customImage ? "custom" : initialThemeId || "default";
          onMakeActive(themeId, { ...cardData, themeId });
        })}
        resetIncludesImage={isCustomCardMode || customImage}
        onReset={handleReset}
        open={open}
        hasUnsavedChanges={hasUnsavedChanges}
        onClose={() => {
          if (hasUnsavedChanges && initialValues) {
            restoreDraft();
            onPreviewChange?.({ ...initialValues, themeId: initialThemeId });
          }
          onOpenChange(false);
        }}
        onSave={handleSave}
      />
      <input ref={fileInputRef} type="file" accept="image/jpeg,image/jpg,image/png,image/webp,image/gif"
        onChange={handleFileChange} hidden />

      <UnsplashCoverPicker open={unsplashOpen} onOpenChange={setUnsplashOpen} onSelect={selectUnsplashImage} />

    </>
  );
}

export type { DesignerData };


