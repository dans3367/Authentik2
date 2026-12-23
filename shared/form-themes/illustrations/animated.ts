import { afterHours } from './after-hours';
import { brewBear } from './brew-bear';
import { brightSpark } from './bright-spark';
import { canyonCruise } from './canyon-cruise';
import { cleanSweep } from './clean-sweep';
import { comfortZone } from './comfort-zone';
import { dapperMane } from './dapper-mane';
import { fluffBuff } from './fluff-buff';
import { foxPost } from './fox-post';
import { freshStripes } from './fresh-stripes';
import { goldenCrust } from './golden-crust';
import { hocusPocus } from './hocus-pocus';
import { luckyCat } from './lucky-cat';
import { mintyMolar } from './minty-molar';
import { moonJelly } from './moon-jelly';
import { palmKeys } from './palm-keys';
import { paperBloom } from './paper-bloom';
import { petalParcel } from './petal-parcel';
import { pipeWorks } from './pipe-works';
import { pitStop } from './pit-stop';
import { pixelLoot } from './pixel-loot';
import { pizzaPresto } from './pizza-presto';
import { powerPaws } from './power-paws';
import { roseAtelier } from './rose-atelier';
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
  'canyon-cruise': { art: canyonCruise, action: 'Send the camper down the road' },
  'after-hours': { art: afterHours, action: 'Drop the needle' },
  'paper-bloom': { art: paperBloom, action: 'Turn the page and grow the garden' },
  'pixel-loot': { art: pixelLoot, action: 'Open the treasure chest' },
  'minty-molar': { art: mintyMolar, action: 'Brush the smiling tooth' },
  'rose-atelier': { art: roseAtelier, action: 'Spritz the perfume' },
  'pizza-presto': { art: pizzaPresto, action: 'Lift a slice of pizza' },
  'power-paws': { art: powerPaws, action: 'Press the barbell overhead' },
  'palm-keys': { art: palmKeys, action: 'Flip the sign to sold' },
  'brew-bear': { art: brewBear, action: 'Make the latte bear wave' },
  'fluff-buff': { art: fluffBuff, action: 'Blow-dry the puppy' },
  'golden-crust': { art: goldenCrust, action: 'Bake the sourdough loaf' },
  'petal-parcel': { art: petalParcel, action: 'Open the flower box' },
  'pit-stop': { art: pitStop, action: 'Lift the car and tighten the wheel' },
  'dapper-mane': { art: dapperMane, action: 'Give the lion a trim' },
  'fresh-stripes': { art: freshStripes, action: 'Mow the lawn' },
  'clean-sweep': { art: cleanSweep, action: 'Vacuum the paw prints' },
  'pipe-works': { art: pipeWorks, action: 'Turn the water valve' },
  'bright-spark': { art: brightSpark, action: 'Light up the city' },
  'comfort-zone': { art: comfortZone, action: 'Turn on the heat pump' },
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
