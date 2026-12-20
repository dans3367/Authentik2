import { useId } from "react";
import { X } from "lucide-react";
import type { V3Stage } from "@shared/newsletterV3";
import "./building.css";

function DraftIllustration() {
  const landscape = useId();
  const sky = useId();
  return <svg className="nv-sketch" viewBox="0 0 440 310" fill="none" aria-hidden="true"
    strokeLinecap="round" strokeLinejoin="round">
    <defs>
      <clipPath id={landscape}><rect x="146" y="109" width="148" height="78" rx="8"/></clipPath>
      <linearGradient id={sky} x2="0" y2="1">
        <stop stopColor="#ffb996"/><stop offset=".67" stopColor="#fff1c4"/>
      </linearGradient>
    </defs>
    <path d="M23 173C5 115 90 99 83 141C77 176 27 150 55 110L81 80"
      stroke="#a38adf" strokeWidth="2" strokeDasharray="4 7"/>
    <g className="nv-flight" stroke="#39285f" strokeWidth="2.5">
      <path d="M28 64L109 34L79 102L60 81L52 94L51 74Z" fill="#c0a3ff"/>
      <path d="M28 64L109 34L51 74Z" fill="#fbf8ff"/>
      <path d="M51 74L109 34L57 79L52 94Z" fill="#9769f6"/>
      <path d="M52 94L57 79L65 86Z" fill="#553692"/>
    </g>
    <g stroke="#39285f" strokeWidth="2.5" className="nv-stack">
      <rect x="126" y="36" width="188" height="240" rx="16" fill="#c4a8ff" transform="rotate(-10 220 168)"/>
      <rect x="126" y="35" width="188" height="240" rx="16" fill="#ede4ff" transform="rotate(9 220 168)"/>
      <rect x="126" y="28" width="188" height="248" rx="16" fill="white"/>
    </g>
    <g stroke="#7545cb" strokeWidth="2">
      <rect x="146" y="45" width="20" height="14" rx="3" fill="#e2d0ff"/>
      <path d="M147 47L156 54L165 47"/>
      <path d="M175 52H215" strokeWidth="5"/>
      <path d="M276 52h.1M284 52h.1M292 52h.1" strokeWidth="4"/>
      <path d="M146 70H294" stroke="#e6dff5"/>
    </g>
    <g className="nv-print">
      <rect className="nv-line" x="146" y="83" width="129" height="12" rx="5" fill="#37265d"/>
      <g className="nv-landscape">
        <g clipPath={`url(#${landscape})`}>
          <rect x="146" y="109" width="148" height="78" fill={`url(#${sky})`}/>
          <circle className="nv-sun" cx="248" cy="134" r="15" fill="#fffbe5"/>
          <path d="M146 148L181 129L212 150L227 141L253 155L294 125V187H146" fill="#ce99d5"/>
          <path d="M146 158L193 135L221 156L234 154L252 164L294 139V187H146" fill="#9f79db"/>
          <path d="M146 149Q181 153 218 173Q258 160 294 151V187H146" fill="#6846ae"/>
          <path d="M146 164Q198 167 238 187H146M228 187L294 163V187" fill="#39285f"/>
          <path d="M166 123q4 -1 6 3q2 -5 6 -5m2 6q3 0 4 2q1 -3 4 -3" stroke="#5c406c" strokeWidth="1.6"/>
        </g>
      </g>
      <g className="nv-copy" fill="#a9a1bd">
        <rect className="nv-line" x="146" y="201" width="148" height="6" rx="3"/>
        <rect className="nv-line" x="146" y="214" width="128" height="6" rx="3"/>
        <rect className="nv-line" x="146" y="227" width="90" height="6" rx="3"/>
      </g>
      <rect className="nv-cta" x="146" y="245" width="60" height="15" rx="7.5" fill="#8054dc"/>
    </g>
    {/* The pencil pivots at its graphite tip, in the same coordinates as the lines. */}
    <g className="nv-pencil" stroke="#382655" strokeWidth="2.5">
      <path d="M0 0L19 -12H115Q124 -12 124 -3V3Q124 12 115 12H19Z" fill="#ff947e"/>
      <path d="M0 0L19 -12H96V12H19Z" fill="#ffd065"/>
      <path d="M19 5H96V11H19Z" fill="#f5994f" stroke="none"/>
      <path d="M24 -6H88" stroke="#fff3b2" strokeWidth="4"/>
      <path d="M0 0L19 -12L23 -6L19 0L23 6L19 12Z" fill="#ffebca"/>
      <path d="M0 0L7 -4L8 4Z" fill="#382655"/>
      <path d="M96 -12H106V12H96Z" fill="#eee6ff"/>
    </g>
    <path className="nv-glint" d="M370 213Q372 232 389 234Q372 236 370 255Q368 236 351 234Q368 232 370 213Z"
      fill="#ffc15e" stroke="#593553" strokeWidth="2"/>
    <path className="nv-glint" d="M74 206Q76 221 89 223Q76 225 74 240Q72 225 59 223Q72 221 74 206Z"
      fill="#b496ff" stroke="#39285f" strokeWidth="2"/>
    <path d="M396 194v12m-6 -6h12M98 251v9m-4.5 -4.5h9M39 194v9m-4.5 -4.5h9" stroke="#9976dc" strokeWidth="3"/>
  </svg>;
}

interface Props {
  revising: boolean;
  leaving: boolean;
  stage?: V3Stage;
  onCancel: () => void;
}

export function BuildingNewsletter({ revising, leaving, stage, onCancel }: Props) {
  const status = {
    writing: revising ? "Applying your changes" : "Writing the copy and designing the layout",
    checking: "Checking links and formatting",
    photos: "Finding matching photos",
  };
  return <section className="nv-building" inert={leaving} onKeyDown={event => {
    if (event.key === "Escape") onCancel();
  }}>
    <div className="nv-welcome">
      <DraftIllustration/>
      <h1>{revising ? "Revising" : "Building"} your <em>newsletter</em></h1>
      <p role="status" id="nv-progress">{stage ? status[stage] : "Preparing your draft"}…</p>
      <button type="button" className="nc-btn" autoFocus aria-describedby="nv-progress" onClick={onCancel}>
        <X size={16} aria-hidden="true"/>Cancel
      </button>
    </div>
  </section>;
}
