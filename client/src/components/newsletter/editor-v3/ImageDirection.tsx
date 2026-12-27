import { useId, useRef } from "react";
import { imageDirectionLimit } from "@shared/newsletterV3";

const examples = [
  ["Natural light", "Candid photography in soft morning light. Use warm colors and capture small, everyday details."],
  ["Watercolor", "Loose watercolor illustrations on ivory paper. Use soft greens, muted blues and plenty of open space."],
  ["Bold graphics", "Use flat geometric shapes, playful compositions and a limited palette of cobalt blue, coral and cream."],
];

const adExamples = [
  ["In motion", "Show the subject in action from a dramatic angle. Use crisp details, directional lighting and streaks of motion in the background."],
  ["Studio", "Use a clean studio backdrop, soft shadows and a single bold color that complements the subject."],
  ["Lifestyle", "Show the product in use or the service in progress, with natural light and a candid, everyday setting."],
];

export function ImageDirection({ value, onChange, disabled, promotion }: {
  promotion?: boolean;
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
      placeholder={promotion ? "Describe the look of your ads, like a low camera angle and bright stadium lights."
        : "Describe the style, colors, subjects or anything to avoid. For example, warm close-ups of the food, no people."}
      maxLength={imageDirectionLimit} value={value} onChange={event => onChange(event.target.value)}/>
    <div>
      {value.trim() ? <>
        <button type="button" disabled={disabled} onClick={() => fill("")}>Clear</button>
        <span>{value.length} / {imageDirectionLimit}</span>
      </> : (promotion ? adExamples : examples).map(([label, text]) =>
        <button key={label} type="button" disabled={disabled} onClick={() => fill(text)}>{label}</button>)}
    </div>
  </div>;
}
