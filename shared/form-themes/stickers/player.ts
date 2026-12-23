import lottie from 'lottie-web/build/player/lottie_light';
import type { FormSticker } from './catalog';

const motion = window.matchMedia('(prefers-reduced-motion: reduce)');

// Vite splits the animations by ID. Lottie mutates the document, so each placement needs its own copy.
export async function loadSticker(id: FormSticker) {
  const { default: data } = await import(`./animations/${id}.json`);
  return (container: HTMLElement) => {
    const animation = lottie.loadAnimation({
      container, animationData: structuredClone(data), renderer: 'svg', loop: true, autoplay: false,
    });
    let playing = false;
    const update = () => {
      if (playing && !motion.matches) animation.play();
      // Some animations, including the completion checkmark, start with an empty frame.
      else animation.goToAndStop(Math.floor(animation.totalFrames / 2), true);
    };
    motion.addEventListener('change', update);
    return {
      play(value: boolean) {
        playing = value;
        update();
      },
      destroy() {
        motion.removeEventListener('change', update);
        animation.destroy();
      },
    };
  };
}
