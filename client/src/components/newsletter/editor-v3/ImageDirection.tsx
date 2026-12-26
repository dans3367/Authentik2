import { useId, useRef } from "react";
import { imageDirectionLimit } from "@shared/newsletterV3";

const examples = [
  ["Natural light", "Candid photography in soft morning light. Use warm colors and capture small, everyday details."],
  ["Watercolor", "Loose watercolor illustrations on ivory paper. Use soft greens, muted blues and plenty of open space."],
  ["Bold graphics", "Use flat geometric shapes, playful compositions and a limited palette of cobalt blue, coral and cream."],
];

export function ImageDirection({ value, onChange, disabled }: {
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
}) {
  const id = useId();
  const field = useRef<HTMLTextAreaElement>(null);
  function fill(text: string) {
    onChange(text);
    field.current?.focus();
  }

  return <div className="nv-image-direction">
    <div>
      <label htmlFor={id}>Image direction</label>
      <span id={id + "-hint"}>Optional · Applies to all images</span>
    </div>
    <textarea ref={field} id={id} aria-describedby={id + "-hint"} rows={2} disabled={disabled}
      placeholder="Describe the style, colors, subjects or anything to avoid. For example, warm close-ups of the food, no people."
      maxLength={imageDirectionLimit} value={value} onChange={event => onChange(event.target.value)}/>
    <div>
      {value.trim() ? <>
        <button type="button" disabled={disabled} onClick={() => fill("")}>Clear</button>
        <span>{value.length} / {imageDirectionLimit}</span>
      </> : examples.map(([label, text]) =>
        <button key={label} type="button" disabled={disabled} onClick={() => fill(text)}>{label}</button>)}
    </div>
  </div>;
}
