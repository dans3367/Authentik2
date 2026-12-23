import { foxPost } from './fox-post';
import { hocusPocus } from './hocus-pocus';
import { luckyCat } from './lucky-cat';
import { moonJelly } from './moon-jelly';
import { snowGlobe } from './snow-globe';
import { sunnySide } from './sunny-side';
import { trueColors } from './true-colors';

const animations = {
  'fox-post': { art: foxPost, action: 'Send the fox flying' },
  'moon-jelly': { art: moonJelly, action: 'Light up the reef' },
  'true-colors': { art: trueColors, action: 'Feed the chameleon' },
  'lucky-cat': { art: luckyCat, action: 'Bring good fortune' },
  'snow-globe': { art: snowGlobe, action: 'Shake the snow globe' },
  'hocus-pocus': { art: hocusPocus, action: 'Perform the trick' },
  'sunny-side': { art: sunnySide, action: 'Make the toast' },
};

export function formAnimation(id?: string) {
  if (id && Object.prototype.hasOwnProperty.call(animations, id)) return animations[id as keyof typeof animations];
}

const controls = `
<button type="button" class="tf-motion-action"></button>
<button type="button" class="tf-motion-toggle" title="Pause animation" aria-label="Pause animation">
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
    <path fill="currentColor" d="M3 2H6V14H3ZM10 2H13V14H10Z"/>
    <path fill="currentColor" d="M4 2L14 8 4 14Z"/>
  </svg>
</button>`;

// SVG paint servers must be unique even when the picker and preview are both open.
let instance = 0;

/** Shared by the React forms and the plain DOM examples on the forms page.
 * Only fixed, local artwork and controls are parsed as markup. */
export function createAnimation(
  animation: (typeof animations)[keyof typeof animations],
  miniature = false,
  scene = document.createElement('span'),
) {
  scene.className = 'tf-motion';
  const art = animation.art.replace(/__scene__/g, `tf-motion-${++instance}`);
  scene.innerHTML = miniature ? art : art + controls;
  if (miniature) return scene;

  const launch = scene.querySelector<HTMLButtonElement>('.tf-motion-action')!;
  const toggle = scene.querySelector<HTMLButtonElement>('.tf-motion-toggle')!;
  const effect = scene.querySelector('[data-effect]')!;
  launch.title = animation.action;
  launch.setAttribute('aria-label', animation.action);
  launch.onclick = () => { scene.dataset.active = 'true'; };
  effect.addEventListener('animationend', event => {
    if (event.target === effect) scene.dataset.active = 'false';
  });
  toggle.onclick = () => {
    const paused = !launch.disabled;
    launch.disabled = paused;
    scene.dataset.paused = String(paused);
    toggle.title = paused ? 'Play animation' : 'Pause animation';
    toggle.setAttribute('aria-label', toggle.title);
  };
  return scene;
}
