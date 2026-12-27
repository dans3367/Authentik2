import type { ReactNode } from "react";
import { AtSign, Globe2 } from "lucide-react";

type Props = {
  custom: boolean;
  platform: string;
  value: string;
  busy?: string;
  error?: string;
  hint?: ReactNode;
  onMode: (custom: boolean) => void;
  onChange: (value: string) => void;
  onBlur: () => void;
};

export function SenderFields({
  custom,
  platform,
  value,
  busy,
  error,
  hint,
  onMode,
  onChange,
  onBlur,
}: Props) {
  return (
    <>
      <fieldset disabled={!!busy}>
        <legend>Sender address</legend>
        <div className="sender-options">
          {[false, true].map((own) => {
            const Icon = own ? Globe2 : AtSign;
            return (
              <label key={String(own)} className="sender-choice">
                <input
                  type="radio"
                  name="sender-mode"
                  checked={custom === own}
                  onChange={() => {
                    onMode(own);
                  }}
                />
                <span>
                  <Icon size={21} />
                </span>
                <strong>{own ? "Your domain" : "Zendwise address"}</strong>
                <small>{own ? "Connect with DNS" : "No DNS setup"}</small>
              </label>
            );
          })}
        </div>
      </fieldset>
      <div className="sender-field">
        <label htmlFor="sender-address">{custom ? "Business email address" : "Address name"}</label>
        <div className="sender-input" data-invalid={!!error}>
          <input
            id="sender-address"
            type={custom ? "email" : "text"}
            value={value}
            placeholder={custom ? "news@bakery.com" : "bakeryshop.store1"}
            autoComplete="off"
            autoCapitalize="none"
            maxLength={custom ? 254 : 64}
            spellCheck={false}
            disabled={!!busy}
            required
            aria-invalid={!!error}
            aria-describedby="sender-hint"
            onBlur={onBlur}
            onChange={(e) => onChange(e.target.value)}
          />
          {!custom && <span>@{platform}</span>}
        </div>
        <p id="sender-hint" aria-live="polite" role={error ? "alert" : undefined}>
          {error
            ? error
            : (hint ??
              (custom
                ? "Use a domain you control. You’ll need access to its DNS settings."
                : "Use letters and numbers with dots, hyphens or underscores."))}
        </p>
      </div>
    </>
  );
}
