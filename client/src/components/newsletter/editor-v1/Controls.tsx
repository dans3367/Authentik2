import { AlignCenter, AlignLeft, AlignRight } from "lucide-react";
import type { GridProduct, Props } from "@shared/newsletterV1";

export function Range({ label, value, min = 0, max, unit = "px", change }: {
  label: string; value: number; min?: number; max: number; unit?: string; change: (n: number) => void;
}) {
  return <label className="ev-range"><span>{label}<span aria-hidden="true">{value}{unit}</span></span>
    <input type="range" aria-label={label} aria-valuetext={value + unit} min={min} max={max} value={value}
      onChange={e => change(e.target.valueAsNumber)} />
  </label>;
}

export function Options<T extends string>({ label, options, value, change }: {
  label: string; options: Record<T, string>; value: T; change: (v: T) => void;
}) {
  return <label className="ev-field">{label}
    <select value={value} onChange={e => change(e.target.value as T)}>
      {Object.entries<string>(options).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
    </select>
  </label>;
}

export function Alignment({ value, change }: { value: Props["align"]; change: (align: Props["align"]) => void }) {
  return <div>Alignment
    <div className="ev-buttons">
      {([["left", AlignLeft], ["center", AlignCenter], ["right", AlignRight]] as const).map(([align, Icon]) =>
        <button key={align} aria-label={"Align " + align} aria-pressed={(value || "left") === align}
          onClick={() => change(align)}><Icon /></button>)}
    </div>
  </div>;
}

export function ImageControls({ item, change, grid = false }: {
  item: GridProduct; change: (patch: GridProduct) => void; grid?: boolean;
}) {
  const ratio = item.imageRatio ?? (grid ? "4/3" : "auto");
  return <>
    <Range label="Image width" min={10} max={100} unit="%" value={item.imageWidth ?? 100} change={imageWidth => change({ imageWidth })} />
    <Options label="Aspect ratio" options={{ auto: "Original", "1/1": "Square · 1:1", "4/3": "Landscape · 4:3", "16/9": "Wide · 16:9", "3/4": "Portrait · 3:4" }}
      value={ratio} change={imageRatio => change({ imageRatio })} />
    {ratio !== "auto" && <Options label="Image fit" options={{ cover: "Crop to fill", contain: "Fit entire image" }}
      value={item.imageFit ?? "cover"} change={imageFit => change({ imageFit })} />}
    <Range label="Image corners" max={100} value={item.imageRadius ?? (grid ? 11 : 0)} change={imageRadius => change({ imageRadius })} />
  </>;
}
