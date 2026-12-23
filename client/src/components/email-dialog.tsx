import { useRef, useState, type DragEvent } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { File as FileIcon, FileSpreadsheet, FileText, Image, Paperclip, X } from "lucide-react";
import "./audience.css";
import "./tasky-forms.css";
import "./email-dialog.css";

// Shared pieces for SendEmailModal and ScheduleEmailModal.

export const MAX_FILES = 10;
export const MAX_TOTAL_SIZE = 30 * 1024 * 1024; // About 40 MB once base64 encoded

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getFileIcon(type: string) {
  if (type.startsWith("image/")) return Image;
  if (type.includes("spreadsheet") || type.includes("excel") || type === "text/csv") return FileSpreadsheet;
  if (type.includes("pdf") || type.includes("word") || type.includes("document") || type === "text/plain") return FileText;
  return FileIcon;
}

export function hasEditorContent(html: string): boolean {
  return html.replace(/<[^>]*>/g, "").trim().length > 0;
}

export function AttachmentsField({
  files,
  onAdd,
  onRemove,
  accept,
  disabled,
}: {
  files: File[];
  onAdd: (files: FileList) => void;
  onRemove: (index: number) => void;
  accept?: string;
  disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const totalSize = files.reduce((sum, file) => sum + file.size, 0);

  const handleDrag = (event: DragEvent, over: boolean) => {
    event.preventDefault();
    setIsDragOver(over);
  };

  return (
    <div className="se-field">
      <Label asChild>
        <span>Attachments</span>
      </Label>
      {files.length > 0 && (
        <ul className="se-files">
          {files.map((file, index) => {
            const Icon = getFileIcon(file.type);
            return (
              <li key={`${file.name}-${index}`}>
                <Icon size={16} />
                <span>{file.name}</span>
                <small>{formatFileSize(file.size)}</small>
                <button
                  type="button"
                  aria-label={`Remove ${file.name}`}
                  onClick={() => onRemove(index)}
                  disabled={disabled}
                >
                  <X size={14} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <button
        type="button"
        className="se-drop"
        data-active={isDragOver || undefined}
        onDragOver={(e) => handleDrag(e, true)}
        onDragLeave={(e) => handleDrag(e, false)}
        onDrop={(e) => {
          handleDrag(e, false);
          if (e.dataTransfer.files.length > 0) onAdd(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        disabled={disabled}
      >
        <Paperclip size={16} />
        <span>Add or drop files</span>
        <small>
          {files.length > 0
            ? `${files.length} of ${MAX_FILES} · ${formatFileSize(totalSize)} of 30 MB`
            : `Up to ${MAX_FILES} files, 30 MB`}
        </small>
      </button>
      <input
        ref={inputRef}
        type="file"
        multiple
        className="hidden"
        accept={accept}
        onChange={(e) => {
          if (e.target.files) onAdd(e.target.files);
          e.target.value = "";
        }}
        disabled={disabled}
      />
    </div>
  );
}

// The frame is sandboxed without popups, so a link that opens a new window does nothing.
// That keeps a click in a preview from following a real link such as Unsubscribe.
const withInertLinks = (html: string) => {
  const base = '<base target="_blank">';
  return /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (head) => head + base) : base + html;
};

/**
 * The message as it arrives. `details` lists the header lines; empty ones are left out.
 * Without `html`, `message` is shown instead.
 */
export function EmailPreviewDialog({
  open,
  onOpenChange,
  title = "Email Preview",
  description = "How this email will look in an inbox.",
  details,
  html,
  message,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
  details: Record<string, string | null | undefined>;
  html?: string;
  message?: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="tasky-dialog se-dialog se-preview">
        <header>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </header>
        <div className="pr-stage">
          <div className="pr-mail">
            <dl>
              {Object.entries(details).map(([label, value]) => value && (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            {/* Not focusable: focus inside the frame would swallow Escape. */}
            {html ? (
              <iframe srcDoc={withInertLinks(html)} title={title} sandbox="" tabIndex={-1} />
            ) : (
              <p className="se-message" role="status">{message}</p>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
