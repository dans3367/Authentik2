"use client"

import { useEffect, useMemo, useRef, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCardDesignerDraft } from "@/hooks/useCardDesignerDraft";
import { CardDesignerWorkspace } from "./CardDesignerWorkspace";
import { ChevronRight, Search, X } from "lucide-react";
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
  const [searchQuery, setSearchQuery] = useState("");
  const [unsplashImages, setUnsplashImages] = useState<Array<{ id: string; urls: { small: string; regular: string }; alt_description: string }>>([]);
  const [loading, setLoading] = useState(false);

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

  // Pagination state for Unsplash
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalResults, setTotalResults] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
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

  // Load persistent Unsplash search state only once when modal opens
  useEffect(() => {
    if (!open) return;

    try {
      const savedSearchState = localStorage.getItem("unsplashSearchState");
      if (savedSearchState) {
        const state = JSON.parse(savedSearchState);
        setSearchQuery(state.query || "");
        setUnsplashImages(state.images || []);
        setCurrentPage(state.currentPage || 1);
        setTotalPages(state.totalPages || 0);
        setTotalResults(state.totalResults || 0);
        setHasSearched(state.hasSearched || false);
      }
    } catch (error) {
      console.warn('Error loading search state:', error);
    }
  }, [open]); // Only depend on open, not other props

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

  // Search Unsplash images with pagination support
  const searchUnsplash = async (query: string, page: number = 1, append: boolean = false) => {
    if (!query.trim()) return;

    if (page === 1) {
      setLoading(true);
      setHasSearched(false);
    } else {
      setLoadingMore(true);
    }

    const accessKey = import.meta.env.VITE_ACCESS_KEY;

    console.log('🔍 Starting Unsplash search for:', query, 'Page:', page);
    console.log('🔑 Access key available:', !!accessKey);
    console.log('🔑 Access key (first 10 chars):', accessKey ? accessKey.substring(0, 10) + '...' : 'Not set');

    try {
      // Check if environment variables are configured
      if (!accessKey) {
        console.warn('❌ VITE_ACCESS_KEY not configured, using fallback images');
        throw new Error('Unsplash API key not configured');
      }

      // Simplify search query first to test basic functionality
      const searchQuery = query.trim();

      console.log('📝 Search query:', searchQuery);

      // Using basic Unsplash API parameters with pagination
      const apiUrl = `https://api.unsplash.com/search/photos`;
      const searchParams = new URLSearchParams({
        query: searchQuery,
        per_page: '15', // Increased per page for better UX
        page: page.toString(),
        client_id: accessKey
      });

      const fullUrl = `${apiUrl}?${searchParams}`;
      console.log('🌐 Full API URL:', fullUrl.replace(accessKey, 'ACCESS_KEY_HIDDEN'));

      const response = await fetch(fullUrl);

      console.log('📡 Response status:', response.status);
      console.log('📡 Response headers:', Object.fromEntries(response.headers.entries()));

      if (response.ok) {
        const data = await response.json();
        console.log('✅ API Response received:', {
          total: data.total,
          total_pages: data.total_pages,
          results_count: data.results?.length || 0,
          current_page: page
        });

        const results = data.results || [];

        // Deduplicate results by image ID to prevent duplicate keys
        const uniqueResults = results.filter((image: any, index: number, arr: any[]) =>
          arr.findIndex(img => img.id === image.id) === index
        );

        if (uniqueResults.length > 0) {
          console.log('🖼️ First result sample:', {
            id: uniqueResults[0].id,
            description: uniqueResults[0].description,
            alt_description: uniqueResults[0].alt_description,
            urls: Object.keys(uniqueResults[0].urls || {})
          });
        }

        console.log(`📊 Deduplication: ${results.length} -> ${uniqueResults.length} images`);

        // Update images state
        if (append && page > 1) {
          setUnsplashImages(prev => {
            // Deduplicate between existing and new results
            const combined = [...prev, ...uniqueResults];
            return combined.filter((image, index, arr) =>
              arr.findIndex(img => img.id === image.id) === index
            );
          });
        } else {
          setUnsplashImages(uniqueResults);
        }

        // Update pagination state
        setCurrentPage(page);
        setTotalPages(data.total_pages || 0);
        setTotalResults(data.total || 0);
        setHasSearched(true);

        // Save search state to localStorage
        const searchState = {
          query: searchQuery,
          images: append && page > 1 ? [...(JSON.parse(localStorage.getItem("unsplashSearchState") || '{}').images || []), ...uniqueResults] : uniqueResults,
          currentPage: page,
          totalPages: data.total_pages || 0,
          totalResults: data.total || 0,
          hasSearched: true
        };

        try {
          localStorage.setItem("unsplashSearchState", JSON.stringify(searchState));
        } catch (error) {
          console.warn('Error saving search state:', error);
        }

      } else {
        const errorText = await response.text();
        console.error('❌ Unsplash API error:', {
          status: response.status,
          statusText: response.statusText,
          errorBody: errorText
        });
        throw new Error(`Unsplash API error: ${response.status} - ${errorText}`);
      }
    } catch (error) {
      console.error('💥 Search error details:', error);
      console.warn('🔄 Falling back to demo images');

      // Fallback to mock data when API is not available or configured
      const mockResults = [
        { id: '1', urls: { small: 'https://picsum.photos/300/200?random=1', regular: 'https://picsum.photos/600/400?random=1' }, alt_description: 'Sample birthday image 1' },
        { id: '2', urls: { small: 'https://picsum.photos/300/200?random=2', regular: 'https://picsum.photos/600/400?random=2' }, alt_description: 'Sample birthday image 2' },
        { id: '3', urls: { small: 'https://picsum.photos/300/200?random=3', regular: 'https://picsum.photos/600/400?random=3' }, alt_description: 'Sample birthday image 3' },
        { id: '4', urls: { small: 'https://picsum.photos/300/200?random=4', regular: 'https://picsum.photos/600/400?random=4' }, alt_description: 'Sample birthday image 4' },
        { id: '5', urls: { small: 'https://picsum.photos/300/200?random=5', regular: 'https://picsum.photos/600/400?random=5' }, alt_description: 'Sample birthday image 5' },
        { id: '6', urls: { small: 'https://picsum.photos/300/200?random=6', regular: 'https://picsum.photos/600/400?random=6' }, alt_description: 'Sample birthday image 6' },
        { id: '7', urls: { small: 'https://picsum.photos/300/200?random=7', regular: 'https://picsum.photos/600/400?random=7' }, alt_description: 'Sample birthday image 7' },
        { id: '8', urls: { small: 'https://picsum.photos/300/200?random=8', regular: 'https://picsum.photos/600/400?random=8' }, alt_description: 'Sample birthday image 8' },
        { id: '9', urls: { small: 'https://picsum.photos/300/200?random=9', regular: 'https://picsum.photos/600/400?random=9' }, alt_description: 'Sample birthday image 9' },
        { id: '10', urls: { small: 'https://picsum.photos/300/200?random=10', regular: 'https://picsum.photos/600/400?random=10' }, alt_description: 'Sample birthday image 10' },
        { id: '11', urls: { small: 'https://picsum.photos/300/200?random=11', regular: 'https://picsum.photos/600/400?random=11' }, alt_description: 'Sample birthday image 11' },
        { id: '12', urls: { small: 'https://picsum.photos/300/200?random=12', regular: 'https://picsum.photos/600/400?random=12' }, alt_description: 'Sample birthday image 12' },
        { id: '13', urls: { small: 'https://picsum.photos/300/200?random=13', regular: 'https://picsum.photos/600/400?random=13' }, alt_description: 'Sample birthday image 13' },
        { id: '14', urls: { small: 'https://picsum.photos/300/200?random=14', regular: 'https://picsum.photos/600/400?random=14' }, alt_description: 'Sample birthday image 14' },
        { id: '15', urls: { small: 'https://picsum.photos/300/200?random=15', regular: 'https://picsum.photos/600/400?random=15' }, alt_description: 'Sample birthday image 15' }
      ];

      if (append && page > 1) {
        setUnsplashImages(prev => [...prev, ...mockResults]);
      } else {
        setUnsplashImages(mockResults);
      }

      setCurrentPage(page);
      setTotalPages(5); // Mock pagination
      setTotalResults(75); // Mock total results
      setHasSearched(true);
    }

    setLoading(false);
    setLoadingMore(false);
  };

  const selectUnsplashImage = (imageUrl: string) => {
    console.log('🖼️ [Card Designer] Selecting Unsplash image:', imageUrl);

    // Clean up previous blob URL if it exists (not for Unsplash URLs)
    if (imageUrl && imageUrl.startsWith('blob:')) {
      URL.revokeObjectURL(imageUrl);
    }

    setImageUrl(imageUrl);
    setCustomImage(true);
    setImageError(false); // Reset any previous error state
    setUnsplashOpen(false);
    // Don't clear search state - keep it persistent
    setImagePosition({ x: 0, y: 0 });
    setImageScale(1);

    console.log('✅ [Card Designer] Image selection complete, customImage set to true');
  };

  // Pagination helper functions
  const loadMoreResults = () => {
    if (currentPage < totalPages && !loadingMore && searchQuery.trim()) {
      searchUnsplash(searchQuery, currentPage + 1, true);
    }
  };

  const startNewSearch = (query: string) => {
    if (query.trim()) {
      setCurrentPage(1);
      searchUnsplash(query, 1, false);
    }
  };

  const clearSearch = () => {
    setSearchQuery("");
    setUnsplashImages([]);
    setCurrentPage(1);
    setTotalPages(0);
    setTotalResults(0);
    setHasSearched(false);
    try {
      localStorage.removeItem("unsplashSearchState");
    } catch (error) {
      console.warn('Error clearing search state:', error);
    }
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

      {/* Unsplash Image Picker Modal */}
      <Dialog open={unsplashOpen} onOpenChange={setUnsplashOpen}>
        <DialogContent className="max-w-[95vw] sm:max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-lg sm:text-xl">{t('ecards.designer.unsplashTitle')}</DialogTitle>
            <DialogDescription className="text-sm sm:text-base">{t('ecards.designer.unsplashDescription')}</DialogDescription>
          </DialogHeader>

          <div className="space-y-3 sm:space-y-4">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative">
                <Input
                  placeholder={t('ecards.designer.searchForImages')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && startNewSearch(searchQuery)}
                  className="flex-1 text-sm sm:text-base pr-8"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  className={`absolute right-1 top-1/2 transform -translate-y-1/2 h-6 w-6 text-gray-400 hover:text-gray-600 ${searchQuery ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
                  onClick={clearSearch}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
              <Button
                onClick={() => startNewSearch(searchQuery)}
                disabled={loading || !searchQuery.trim()}
                className="w-full sm:w-auto text-sm"
              >
                <Search className="w-3 h-3 sm:w-4 sm:h-4 mr-2" />
                {t('ecards.designer.search')}
              </Button>
            </div>

            {/* Search Results Summary */}
            {hasSearched && !loading && totalResults > 0 && (
              <div className="flex items-center justify-between text-sm text-gray-600 dark:text-gray-400">
                <span>
                  {t('ecards.designer.showingResults', { count: unsplashImages.length, total: totalResults.toLocaleString(), query: searchQuery })}
                </span>
                {currentPage < totalPages && (
                  <span className="text-xs text-gray-500 dark:text-gray-400">
                    {t('ecards.designer.pageOf', { current: currentPage, total: totalPages })}
                  </span>
                )}
              </div>
            )}

            {loading && (
              <div className="flex items-center justify-center py-6 sm:py-8">
                <div className="animate-spin rounded-full h-6 w-6 sm:h-8 sm:w-8 border-b-2 border-gray-900"></div>
              </div>
            )}

            {unsplashImages.length > 0 && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-4 max-h-64 sm:max-h-96 overflow-y-auto">
                  {unsplashImages.map((image, index) => (
                    <div key={`unsplash-${image.id}-${index}`} className="cursor-pointer group" onClick={() => selectUnsplashImage(image.urls.regular)}>
                      <img
                        src={image.urls.small}
                        alt={image.alt_description || 'Unsplash image'}
                        className="w-full h-24 sm:h-32 object-cover rounded-md group-hover:opacity-80 transition-opacity"
                      />
                    </div>
                  ))}
                </div>

                {/* Load More Button */}
                {currentPage < totalPages && (
                  <div className="flex flex-col items-center gap-2">
                    {loadingMore ? (
                      <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-600"></div>
                        <span className="text-sm">{t('ecards.designer.loadingMoreImages')}</span>
                      </div>
                    ) : (
                      <Button
                        onClick={loadMoreResults}
                        variant="outline"
                        className="text-sm"
                        disabled={loadingMore}
                      >
                        <ChevronRight className="w-4 h-4 mr-1" />
                        {(() => {
                          const remaining = totalResults - unsplashImages.length;
                          return remaining > 0
                            ? t('ecards.designer.loadMore', { count: Math.min(15, remaining) })
                            : t('ecards.designer.noMore');
                        })()}
                      </Button>
                    )}

                    {/* Progress indicator */}
                    <div className="text-xs text-gray-500 dark:text-gray-400">
                      {t('ecards.designer.loadedImages', { count: unsplashImages.length, total: totalResults.toLocaleString() })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {!loading && unsplashImages.length === 0 && hasSearched && searchQuery && (
              <div className="text-center py-6 sm:py-8 text-gray-500">
                <div className="space-y-2">
                  <p className="text-sm sm:text-base">{t('ecards.designer.noImagesFound', { query: searchQuery })}</p>
                  {!import.meta.env.VITE_ACCESS_KEY && (
                    <div className="text-xs sm:text-sm text-orange-600 bg-orange-50 p-3 rounded-md mx-auto max-w-md dark:text-orange-400 dark:bg-orange-900/20">
                      <p className="font-medium">{t('ecards.designer.unsplashNotConfigured')}</p>
                      <p>{t('ecards.designer.addAccessKey')}</p>
                      <p>{t('ecards.designer.showingDemoImages')}</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {!loading && !hasSearched && (
              <div className="text-center py-8 sm:py-12 text-gray-500">
                <div className="space-y-3">
                  <Search className="w-12 h-12 mx-auto text-gray-300" />
                  <div>
                    <p className="text-sm sm:text-base font-medium">{t('ecards.designer.searchToStart')}</p>
                    <p className="text-xs sm:text-sm">{t('ecards.designer.trySearching')}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

    </>
  );
}

export type { DesignerData };


