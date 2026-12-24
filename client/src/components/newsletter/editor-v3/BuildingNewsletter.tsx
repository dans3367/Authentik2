import { useEffect, useState } from "react";
import { Sparkle, X } from "lucide-react";
import type { V3Stage } from "@shared/newsletterV3";
import "./building.css";

function ZippyArtist({ promotion }: { promotion?: boolean }) {
  // Pick once per loading screen so progress updates don't restart the video.
  const [scene] = useState(() =>
    promotion || Math.random() < 0.5 ? "/images/zippy-artist" : "/images/zippy-new-york"
  );
  const poster = `${scene}.webp`;
  const [motion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)"));
  const [reduced, setReduced] = useState(motion.matches);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const update = () => setReduced(motion.matches);
    motion.addEventListener("change", update);
    return () => motion.removeEventListener("change", update);
  }, [motion]);

  return <div className="nv-artist" aria-hidden="true">
    {reduced || failed ? <img src={poster} alt="" /> : (
      <video autoPlay muted loop playsInline disablePictureInPicture disableRemotePlayback poster={poster}>
        {/* Wait for the last source to fail. Chromium skips the QuickTime version. */}
        <source src={`${scene}.mov`} type='video/quicktime; codecs="hvc1"' />
        <source src={`${scene}.webm`} type="video/webm" onError={() => setFailed(true)} />
      </video>
    )}
    <Sparkle fill="currentColor" strokeWidth={0} />
    <Sparkle fill="currentColor" strokeWidth={0} />
  </div>;
}

interface Props {
  promotion?: boolean;
  revising: boolean;
  leaving: boolean;
  stage?: V3Stage;
  onCancel: () => void;
}

export function BuildingNewsletter({ promotion, revising, leaving, stage, onCancel }: Props) {
  const status = {
    writing: revising ? "Applying your changes" : "Writing the copy and designing the layout",
    checking: "Checking links and formatting",
    photos: "Finding matching photos",
  };
  return <section className="nv-building" inert={leaving} onKeyDown={event => {
    if (event.key === "Escape") onCancel();
  }}>
    <div className="nv-welcome">
      <ZippyArtist promotion={promotion}/>
      <h1>{revising ? "Revising" : "Building"} your <em>{promotion ? "promotional email" : "newsletter"}</em></h1>
      <p role="status" id="nv-progress">{stage ? status[stage] : "Preparing your draft"}…</p>
      <button type="button" className="nc-btn" autoFocus aria-describedby="nv-progress" onClick={onCancel}>
        <X size={16} aria-hidden="true"/>Cancel
      </button>
    </div>
  </section>;
}
