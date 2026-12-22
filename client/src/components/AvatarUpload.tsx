import { useEffect, useRef, useState } from "react";
import { Camera, Check, ImageIcon, Loader2, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { deleteAvatar, uploadAvatar, validateAvatarFile } from "@/lib/avatarUpload";
import { useSession, type ExtendedUser } from "@/lib/betterAuthClient";
import { usePersonalPhoto } from "@/hooks/useCompanyProfile";
import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function AvatarUpload({ user }: { user: ExtendedUser }) {
  const { t } = useTranslation();
  const { refetch } = useSession();
  const photo = usePersonalPhoto(user.avatarUrl);
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState<string>();
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (!file) {
      setPreview(undefined);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function selectFile(next?: File) {
    if (busy) return;
    const validation = next && validateAvatarFile(next);
    setError(validation?.error);
    setFile(validation?.valid ? next : undefined);
    if (input.current) input.current.value = "";
  }

  async function savePhoto(next: File | null) {
    if (busy) return;
    setBusy(true);
    setError(undefined);
    try {
      const result = next ? await uploadAvatar({ file: next }) : await deleteAvatar();
      if (!result.success) {
        setError(result.error || t("profile.avatar.error"));
        return;
      }
      await refetch();
      setFile(undefined);
    } catch {
      setError(t("profile.avatar.error"));
    } finally {
      setBusy(false);
    }
  }

  const choosePhoto = photo ? t("profile.avatar.changePhoto") : t("profile.avatar.uploadPhoto");
  return (
    <div className="flex flex-col items-center gap-4">
      <button
        type="button"
        aria-label={t("profile.avatar.change")}
        className={cn("group relative rounded-full", dragging && "ring-4 ring-blue-400")}
        disabled={busy}
        onClick={() => input.current?.click()}
        onDragOver={event => { event.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={event => {
          event.preventDefault();
          setDragging(false);
          selectFile(event.dataTransfer.files[0]);
        }}
      >
        <Avatar user={user} photo={preview || photo} className="size-28 text-3xl" />
        <span className={cn(
          "pointer-events-none absolute inset-0 flex flex-col items-center justify-center rounded-full bg-black/60 text-xs font-medium text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100",
          (dragging || busy) && "opacity-100",
        )}>
          {busy ? <Loader2 className="animate-spin" /> : <Camera className="mb-1" />}
          {!busy && t(dragging ? "profile.avatar.dropHere" : "profile.avatar.change")}
        </span>
      </button>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/jpg,image/png,image/webp"
        onChange={event => selectFile(event.target.files?.[0])}
        className="hidden"
      />
      <div className="flex gap-2">
        {file ? (
          <>
            <Button disabled={busy} onClick={() => savePhoto(file)}>
              <Check /> {t("profile.avatar.saveAvatar")}
            </Button>
            <Button variant="outline" disabled={busy} onClick={() => selectFile()} aria-label={t("common.cancel")}>
              <X />
            </Button>
          </>
        ) : (
          <>
            <Button variant="outline" disabled={busy} onClick={() => input.current?.click()}>
              <ImageIcon /> {choosePhoto}
            </Button>
            {photo && (
              <Button variant="outline" disabled={busy} onClick={() => savePhoto(null)} aria-label={t("profile.avatar.remove")}>
                <X />
              </Button>
            )}
          </>
        )}
      </div>
      <p className="text-center text-xs text-[var(--nl-muted)]">{t("profile.avatar.fileTypes")}</p>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
