import { useCallback } from 'react';
import type { HeaderPhoto } from './index';
import { createAnimation, formAnimation, type AnimationMode } from './illustrations/animated';

export function FormHeaderArt({ themeId, photo, mode, autoPlay = true }: {
  themeId?: string;
  photo?: HeaderPhoto;
  mode?: AnimationMode;
  autoPlay?: boolean;
}) {
  const animation = formAnimation(themeId);
  const mount = useCallback((host: HTMLSpanElement | null) => {
    if (host && animation) createAnimation(animation, mode, host, autoPlay);
  }, [animation, mode, autoPlay]);
  return animation ? <span key={`${themeId}-${mode}-${autoPlay}`} ref={mount} /> : <FormHeaderPhoto photo={photo} />;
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
