import { useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Loader2, Trash2, Upload } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export function useLogoUpload(onUploaded: (url: string) => void) {
  const { t } = useTranslation();
  const { toast } = useToast();
  return useMutation({
    mutationFn: async (file: File): Promise<string> => {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch("/api/newsletter-images/upload-logo", {
        method: "POST",
        credentials: "include",
        body: form,
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.success || !data.url) throw new Error(data?.message);
      return data.url;
    },
    onSuccess: (url) => {
      onUploaded(url);
      toast({ title: t("management.emailDesign.toasts.uploaded") });
    },
    onError: (error) =>
      toast({
        title: t("management.emailDesign.toasts.uploadFailed"),
        description: error.message,
        variant: "destructive",
      }),
  });
}

export function LogoUpload({
  upload,
  logoUrl,
  disabled,
  onRemove,
  darkMode = false,
  labels,
  placeholder,
}: {
  upload: ReturnType<typeof useLogoUpload>;
  logoUrl?: string | null;
  disabled: boolean;
  onRemove: () => void;
  darkMode?: boolean;
  labels?: { upload: string; remove: string; alt: string };
  placeholder?: React.ReactNode;
}) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const uploadLabel = labels?.upload ?? (darkMode
    ? t(logoUrl ? "management.blogDesign.replaceDarkLogo" : "management.blogDesign.uploadDarkLogo")
    : t(
        logoUrl
          ? "management.emailDesign.brandInfo.replaceLogo"
          : "management.emailDesign.brandInfo.uploadLogo",
      ));
  return (
    <div className="me-upload" data-dark-logo={darkMode || undefined}>
      <input
        ref={input}
        type="file"
        aria-label={uploadLabel}
        accept="image/jpeg,image/png,image/webp"
        hidden
        disabled={disabled}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) upload.mutate(file);
        }}
      />
      {logoUrl ? (
        <img
          key={logoUrl}
          src={logoUrl}
          alt={labels?.alt ?? ""}
          onError={(e) => {
            e.currentTarget.hidden = true;
          }}
        />
      ) : placeholder}
      <button type="button" className="nl-btn" disabled={disabled} onClick={() => input.current?.click()}>
        {upload.isPending ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
        {uploadLabel}
      </button>
      {logoUrl && (
        <button
          type="button"
          className="mp-icon-btn"
          data-tone="danger"
          aria-label={labels?.remove ?? t(
            darkMode ? "management.blogDesign.removeDarkLogo" : "management.emailDesign.brandInfo.removeLogo",
          )}
          disabled={disabled}
          onClick={onRemove}
        >
          <Trash2 size={16} />
        </button>
      )}
    </div>
  );
}
