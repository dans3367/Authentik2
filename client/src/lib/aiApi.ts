// AI API functions for birthday card generation

interface GenerateBirthdayMessageParams {
  customerName?: string;
  businessName?: string;
  occasionType?: string;
  defaultTitle?: string;
}

interface GenerateBirthdayMessageResponse {
  success: boolean;
  message?: string;
  error?: string;
}

/**
 * Generate an occasion-specific greeting card message using AI
 */
export async function generateBirthdayMessage(
  params: GenerateBirthdayMessageParams
): Promise<GenerateBirthdayMessageResponse> {
  try {
    const response = await fetch("/api/ai/generate-birthday-message", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || "Failed to generate occasion message");
    }

    const data = await response.json();
    return data;
  } catch (error: any) {
    console.error("Error generating occasion message:", error);
    return {
      success: false,
      error: error.message || "Failed to generate occasion message",
    };
  }
}

interface ImproveTextParams {
  text: string;
}

interface ImproveTextResponse {
  success: boolean;
  improvedText?: string;
  error?: string;
}

interface EmojifyTextParams {
  text: string;
}

interface EmojifyTextResponse {
  success: boolean;
  emojifiedText?: string;
  error?: string;
}

interface ExpandTextParams {
  text: string;
}

interface ExpandTextResponse {
  success: boolean;
  expandedText?: string;
  error?: string;
}

/**
 * Improve selected text using AI
 */
export async function improveText(
  params: ImproveTextParams
): Promise<ImproveTextResponse> {
  try {
    const response = await fetch("/api/ai/improve-text", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || "Failed to improve text");
    }

    const data = await response.json();
    return data;
  } catch (error: any) {
    console.error("Error improving text:", error);
    return {
      success: false,
      error: error.message || "Failed to improve text",
    };
  }
}

/**
 * Add celebratory emojis to selected text
 */
export async function emojifyText(
  params: EmojifyTextParams
): Promise<EmojifyTextResponse> {
  try {
    const response = await fetch("/api/ai/emojify-text", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || "Failed to emojify text");
    }

    const data = await response.json();
    return data;
  } catch (error: any) {
    console.error("Error emojifying text:", error);
    return {
      success: false,
      error: error.message || "Failed to emojify text",
    };
  }
}

/**
 * Expand selected text to be longer and more detailed
 */
export async function expandText(
  params: ExpandTextParams
): Promise<ExpandTextResponse> {
  try {
    const response = await fetch("/api/ai/expand-text", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || "Failed to expand text");
    }

    const data = await response.json();
    return data;
  } catch (error: any) {
    console.error("Error expanding text:", error);
    return {
      success: false,
      error: error.message || "Failed to expand text",
    };
  }
}

interface ShortenTextParams {
  text: string;
}

interface ShortenTextResponse {
  success: boolean;
  shortenedText?: string;
  error?: string;
}

interface MoreCasualTextParams {
  text: string;
}

interface MoreCasualTextResponse {
  success: boolean;
  casualText?: string;
  error?: string;
}

interface MoreFormalTextParams {
  text: string;
}

interface MoreFormalTextResponse {
  success: boolean;
  formalText?: string;
  error?: string;
}

/**
 * Shorten selected text to be more concise
 */
export async function shortenText(
  params: ShortenTextParams
): Promise<ShortenTextResponse> {
  try {
    const response = await fetch("/api/ai/shorten-text", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || "Failed to shorten text");
    }

    const data = await response.json();
    return data;
  } catch (error: any) {
    console.error("Error shortening text:", error);
    return {
      success: false,
      error: error.message || "Failed to shorten text",
    };
  }
}

/**
 * Make selected text slightly more casual
 */
export async function makeMoreCasualText(
  params: MoreCasualTextParams
): Promise<MoreCasualTextResponse> {
  try {
    const response = await fetch("/api/ai/more-casual-text", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || "Failed to make text more casual");
    }

    const data = await response.json();
    return data;
  } catch (error: any) {
    console.error("Error making text more casual:", error);
    return {
      success: false,
      error: error.message || "Failed to make text more casual",
    };
  }
}

/**
 * Make selected text more formal and polished
 */
export async function makeMoreFormalText(
  params: MoreFormalTextParams
): Promise<MoreFormalTextResponse> {
  try {
    const response = await fetch("/api/ai/more-formal-text", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || "Failed to make text more formal");
    }

    const data = await response.json();
    return data;
  } catch (error: any) {
    console.error("Error making text more formal:", error);
    return {
      success: false,
      error: error.message || "Failed to make text more formal",
    };
  }
}

interface TranslateParams {
  text: string;
  targetLanguage: string;
}

interface TranslateResponse {
  success: boolean;
  translatedText?: string;
  error?: string;
}

/**
 * Translate selected text to target language
 */
export async function translateText(
  params: TranslateParams
): Promise<TranslateResponse> {
  try {
    const response = await fetch("/api/ai/translate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || "Failed to translate text");
    }

    const data = await response.json();
    return data;
  } catch (error: any) {
    console.error("Error translating text:", error);
    return {
      success: false,
      error: error.message || "Failed to translate text",
    };
  }
}

interface GenerateNewsletterParams {
  prompt: string;
}

interface GenerateNewsletterResponse {
  success: boolean;
  html?: string;
  error?: string;
}

/**
 * Generate a full newsletter from a user prompt
 */
export async function generateNewsletter(
  params: GenerateNewsletterParams
): Promise<GenerateNewsletterResponse> {
  try {
    const response = await fetch("/api/ai/generate-newsletter", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || "Failed to generate newsletter");
    }

    const data = await response.json();
    return data;
  } catch (error: any) {
    console.error("Error generating newsletter:", error);
    return {
      success: false,
      error: error.message || "Failed to generate newsletter",
    };
  }
}

interface GenerateNewsletterTextParams {
  prompt: string;
  tone?: "professional" | "formal" | "casual" | "persuasive";
}

interface GenerateNewsletterTextResponse {
  success: boolean;
  text?: string;
  error?: string;
}

/**
 * Generate text content for a newsletter Text block based on a user prompt
 */
export async function generateNewsletterText(
  params: GenerateNewsletterTextParams
): Promise<GenerateNewsletterTextResponse> {
  try {
    const response = await fetch("/api/ai/generate-newsletter-text", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || "Failed to generate newsletter text");
    }

    const data = await response.json();
    return data;
  } catch (error: any) {
    console.error("Error generating newsletter text:", error);
    return {
      success: false,
      error: error.message || "Failed to generate newsletter text",
    };
  }
}

interface TransformTextParams {
  text: string;
  prompt: string;
}

interface TransformTextResponse {
  success: boolean;
  text?: string;
  error?: string;
}

/**
 * Transform text using a custom prompt
 * Used for generic AI text transformations (e.g. the AI text helpers)
 */
export async function transformText(
  params: TransformTextParams
): Promise<TransformTextResponse> {
  try {
    const response = await fetch("/api/ai/transform-text", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || "Failed to transform text");
    }

    const data = await response.json();
    return data;
  } catch (error: any) {
    console.error("Error transforming text:", error);
    return {
      success: false,
      error: error.message || "Failed to transform text",
    };
  }
}

export type NewsletterTransformAction =
  | "regenerate"
  | "improve"
  | "formal"
  | "casual"
  | "shorten"
  | "expand"
  | "custom";

interface TransformNewsletterParams {
  html: string;
  action: NewsletterTransformAction;
  instruction?: string;
}

interface TransformNewsletterResponse {
  success: boolean;
  html?: string;
  error?: string;
}

/**
 * Rewrite the complete Notion newsletter body while preserving valid editor HTML.
 */
export async function transformNewsletter(
  params: TransformNewsletterParams
): Promise<TransformNewsletterResponse> {
  try {
    const response = await fetch("/api/ai/transform-newsletter", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || "Failed to transform newsletter");
    }

    const data = await response.json();
    return data;
  } catch (error: any) {
    console.error("Error transforming newsletter:", error);
    return {
      success: false,
      error: error.message || "Failed to transform newsletter",
    };
  }
}

interface GenerateTitleSubjectParams {
  content: string;
}

interface GenerateTitleSubjectResponse {
  success: boolean;
  title?: string;
  subject?: string;
  error?: string;
}

export async function generateTitleAndSubject(
  params: GenerateTitleSubjectParams
): Promise<GenerateTitleSubjectResponse> {
  try {
    const response = await fetch("/api/ai/generate-title-subject", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || "Failed to generate title and subject");
    }

    const data = await response.json();
    return data;
  } catch (error: any) {
    console.error("Error generating title and subject:", error);
    return {
      success: false,
      error: error.message || "Failed to generate title and subject",
    };
  }
}

export type NewsletterMetaTransformAction =
  | "regenerate"
  | "formal"
  | "casual"
  | "shorten"
  | "custom";

interface TransformTitleSubjectParams {
  content: string;
  title?: string;
  subject?: string;
  action: NewsletterMetaTransformAction;
  instruction?: string;
}

interface TransformTitleSubjectResponse {
  success: boolean;
  title?: string;
  subject?: string;
  error?: string;
}

export async function transformTitleAndSubject(
  params: TransformTitleSubjectParams
): Promise<TransformTitleSubjectResponse> {
  try {
    const response = await fetch("/api/ai/transform-title-subject", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || "Failed to update title and subject");
    }

    const data = await response.json();
    return data;
  } catch (error: any) {
    console.error("Error updating title and subject:", error);
    return {
      success: false,
      error: error.message || "Failed to update title and subject",
    };
  }
}
