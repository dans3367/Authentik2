import type { HeaderPhoto } from './index';

export function FormHeaderPhoto({ photo }: { photo?: HeaderPhoto }) {
  if (!photo) return null;
  const { x, y, zoom, height } = photo.frame;
  const position = `${x}% ${y}%`;
  return (
    <div className="tf-header-photo" style={{ aspectRatio: `500 / ${height}` }}>
      <img
        alt=""
        src={photo.url}
        draggable={false}
        style={{ objectPosition: position, transformOrigin: position, transform: `scale(${zoom / 100})` }}
      />
    </div>
  );
}
