import { useState } from "react";
import { AlignLeft, LayoutTemplate, List, ListOrdered, RotateCcw } from "lucide-react";
import { newsletterColors } from "@shared/newsletterDesign";
import { designColor, type NewsletterDesign, type NewsletterTheme } from "@shared/newsletterV2";

const layouts = [
  { value: undefined, label: "Theme", Icon: LayoutTemplate },
  { value: "paragraphs", label: "Paragraphs", Icon: AlignLeft },
  { value: "bullets", label: "Bullets", Icon: List },
  { value: "numbered", label: "Numbered", Icon: ListOrdered },
] as const;

function ColorField({ label, value, onChange }: {
  label: string; value: string; onChange: (value: string) => void;
}) {
  const [editing, setEditing] = useState<string>();
  return <div className="nv-color">
    <span>{label}</span>
    <div>
      <input type="color" aria-label={label + " color"} value={value} onChange={event => onChange(event.target.value)} />
      <input type="text" aria-label={label + " hex"} spellCheck={false} value={editing ?? value.toUpperCase()}
        onChange={event => setEditing(event.target.value)}
        onBlur={() => {
          const hex = editing?.trim().replace(/^#?/, "#");
          if (hex && designColor.safeParse(hex).success) onChange(hex.toLowerCase());
          setEditing(undefined);
        }}
        onKeyDown={event => {
          if (event.key === "Enter") event.currentTarget.blur();
          if (event.key === "Escape") setEditing(undefined);
        }} />
    </div>
  </div>;
}

export function DesignControls({ theme, design, disabled, onChange }: {
  theme: NewsletterTheme; design?: NewsletterDesign; disabled: boolean;
  onChange: (design?: NewsletterDesign, group?: string) => void;
}) {
  const colors = newsletterColors(theme, design);
  function update(key: keyof NewsletterDesign, value?: string) {
    if (value === design?.[key]) return;
    const next = { ...design, [key]: value };
    if (value === undefined) delete next[key];
    onChange(Object.keys(next).length ? next : undefined, key === "layout" ? undefined : key);
  }
  return <fieldset id="nv-design" className="nv-design" disabled={disabled} aria-label="Customize theme">
    <div className="nv-design-heading">
      <span>Section layout</span>
      <button type="button" onClick={() => onChange()} disabled={!design}><RotateCcw size={13}/>Reset design</button>
    </div>
    <div role="group" aria-label="Section layout" className="nv-formats">
      {layouts.map(({ value, label, Icon }) => <button type="button" key={label}
        onClick={() => update("layout", value)} aria-pressed={design?.layout === value}>
        <Icon size={16}/>{label}
      </button>)}
    </div>
    <div className="nv-colors">
      {(["accent", "background", "text"] as const).map(key =>
        <ColorField key={key} label={key[0].toUpperCase() + key.slice(1)} value={colors[key]}
          onChange={value => update(key, value)} />)}
    </div>
    {colors.lowContrast && <p role="status">Text may be hard to read on this background. Choose a lighter or darker text color.</p>}
  </fieldset>;
}
