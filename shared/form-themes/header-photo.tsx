import { useCallback } from 'react';
import { animationRates, type CustomColors } from './appearance';
import type { HeaderPhoto } from './index';
import { createAnimation, formAnimation, type AnimationMode } from './illustrations/animated';

export function FormHeaderArt({ themeId, photo, mode, speed, autoPlay = true }: {
  themeId?: string;
  photo?: HeaderPhoto;
  mode?: AnimationMode;
  autoPlay?: boolean;
  speed?: CustomColors['animationSpeed'];
}) {
  const animation = formAnimation(themeId);
  const mount = useCallback((host: HTMLSpanElement | null) => {
    if (host && animation) createAnimation(animation, mode, host, autoPlay);
  }, [animation, mode, autoPlay]);
  if (!animation) return <FormHeaderPhoto photo={photo} />;
  // Set each SVG animation's rate as it starts, including effects triggered by a click.
  // This preserves the artwork's relative timing and CSS pause/reduced-motion rules.
  return (
    <span key={`${themeId}-${mode}-${autoPlay}-${speed}`} ref={mount}
      onAnimationStart={speed ? event => {
        const target = event.target as Element;
        for (const effect of target.getAnimations()) effect.playbackRate = animationRates[speed];
      } : undefined} />
  );
}

function FramedImage({ photo }: { photo: HeaderPhoto }) {
  const { x, y, zoom } = photo.frame;
  const position = `${x}% ${y}%`;
  return (
    <img
      alt=""
      src={photo.url}
      draggable={false}
      style={{ objectPosition: position, transformOrigin: position, transform: `scale(${zoom / 100})` }}
    />
  );
}

export function FormHeaderPhoto({ photo }: { photo?: HeaderPhoto }) {
  if (!photo) return null;
  return (
    <div className="tf-header-photo" style={{ aspectRatio: `500 / ${photo.frame.height}` }}>
      <FramedImage photo={photo} />
    </div>
  );
}

export function FormBackgroundPhoto({ photo }: { photo?: HeaderPhoto }) {
  if (!photo) return null;
  return <span className="tf-scene" aria-hidden><FramedImage photo={photo} /></span>;
}
