import { afterHours } from './after-hours';
import { auroraExpress } from './aurora-express';
import { balloonVoyage } from './balloon-voyage';
import { brewBear } from './brew-bear';
import { brightSpark } from './bright-spark';
import { candyCarnival } from './candy-carnival';
import { canyonCruise } from './canyon-cruise';
import { cherryOnTop } from './cherry-on-top';
import { clayBloom } from './clay-bloom';
import { cleanSweep } from './clean-sweep';
import { comfortZone } from './comfort-zone';
import { dapperMane } from './dapper-mane';
import { donutParade } from './donut-parade';
import { dreamDragon } from './dream-dragon';
import { fluffBuff } from './fluff-buff';
import { foxPost } from './fox-post';
import { freshStripes } from './fresh-stripes';
import { goldenCrust } from './golden-crust';
import { hocusPocus } from './hocus-pocus';
import { islandHopper } from './island-hopper';
import { kindCare } from './kind-care';
import { luckyCat } from './lucky-cat';
import { mintyMolar } from './minty-molar';
import { moonJelly } from './moon-jelly';
import { octave } from './octave';
import { palmKeys } from './palm-keys';
import { paperBloom } from './paper-bloom';
import { pennyWise } from './penny-wise';
import { petalParcel } from './petal-parcel';
import { pipeWorks } from './pipe-works';
import { pitStop } from './pit-stop';
import { pixelLoot } from './pixel-loot';
import { pizzaPresto } from './pizza-presto';
import { powerPaws } from './power-paws';
import { puddleJump } from './puddle-jump';
import { roseAtelier } from './rose-atelier';
import { rushDelivery } from './rush-delivery';
import { sayCheese } from './say-cheese';
import { snowGlobe } from './snow-globe';
import { starbound } from './starbound';
import { sunnySide } from './sunny-side';
import { trueColors } from './true-colors';
import { vanillaDrizzle } from './vanilla-drizzle';
import { velvetRouge } from './velvet-rouge';
import { woollyJumper } from './woolly-jumper';

const animations = {
  'fox-post': { art: foxPost, action: 'Send the fox flying' },
  'moon-jelly': { art: moonJelly, action: 'Light up the reef' },
  'balloon-voyage': { art: balloonVoyage, action: 'Lift off with the bear' },
  'dream-dragon': { art: dreamDragon, action: 'Blow star bubbles' },
  'aurora-express': { art: auroraExpress, action: 'Send the train across the bridge' },
  'puddle-jump': { art: puddleJump, action: 'Splash in the puddle' },
  'velvet-rouge': { art: velvetRouge, action: 'Draw a lipstick heart' },
  'kind-care': { art: kindCare, action: 'Draw a heart on the monitor' },
  'cherry-on-top': { art: cherryOnTop, action: 'Bounce the strawberry on the cake' },
  'donut-parade': { art: donutParade, action: 'Roll the donuts across the counter' },
  'candy-carnival': { art: candyCarnival, action: 'Pop the candies out of the bag' },
  'vanilla-drizzle': { art: vanillaDrizzle, action: 'Pipe vanilla icing on the donut' },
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
  'say-cheese': { art: sayCheese, action: 'Snap a heart photo' },
  'island-hopper': { art: islandHopper, action: 'Fly the seaplane' },
  'starbound': { art: starbound, action: 'Find the whale in the stars' },
  'clay-bloom': { art: clayBloom, action: 'Glaze the vase and grow flowers' },
  'octave': { art: octave, action: 'Play the big finale' },
  'woolly-jumper': { art: woollyJumper, action: 'Knit the sheep a jumper' },
  'penny-wise': { art: pennyWise, action: 'Drop a coin into the piggy bank' },
  'rush-delivery': { art: rushDelivery, action: 'Deliver the parcel' },
};

export function formAnimation(id?: string) {
  if (id && Object.prototype.hasOwnProperty.call(animations, id)) return animations[id as keyof typeof animations];
}

const pauseButton = `
<button type="button" class="tf-motion-toggle" title="Pause animation" aria-label="Pause animation">
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
    <path fill="currentColor" d="M3 2H6V14H3ZM10 2H13V14H10Z"/>
    <path fill="currentColor" d="M4 2L14 8 4 14Z"/>
  </svg>
</button>`;

const controls = {
  interactive: '<button type="button" class="tf-motion-action"></button>' + pauseButton,
  once: pauseButton,
  miniature: '',
};
export type AnimationMode = keyof typeof controls;

// SVG paint servers must be unique even when the picker and preview are both open.
let instance = 0;

/** Shared by the React forms and the plain DOM examples on the forms page.
 * Only fixed, local artwork and controls are parsed as markup. */
export function createAnimation(
  animation: (typeof animations)[keyof typeof animations],
  mode: AnimationMode = 'interactive',
  scene = document.createElement('span'),
  autoPlay = true,
) {
  scene.className = mode === 'once' ? 'tf-motion tf-motion-once' : 'tf-motion';
  // The completion effect always starts independently of the opening preference.
  scene.dataset.paused = String(mode !== 'once' && autoPlay === false);
  const art = animation.art.replace(/__scene__/g, `tf-motion-${++instance}`);
  scene.innerHTML = art + controls[mode];
  if (mode === 'miniature') return scene;

  const launch = scene.querySelector<HTMLButtonElement>('.tf-motion-action');
  const toggle = scene.querySelector<HTMLButtonElement>('.tf-motion-toggle')!;
  const effect = scene.querySelector('[data-effect]')!;
  const finish = (event: Event) => {
    if (event.target === effect) scene.dataset.active = 'false';
  };
  effect.addEventListener('animationend', finish);
  if (launch) {
    launch.title = animation.action;
    launch.setAttribute('aria-label', animation.action);
    launch.onclick = () => { scene.dataset.active = 'true'; };
  } else {
    scene.dataset.active = String(!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    effect.addEventListener('animationcancel', finish);
  }
  const syncControls = () => {
    const paused = scene.dataset.paused === 'true';
    if (launch) launch.disabled = paused;
    toggle.title = paused ? 'Play animation' : 'Pause animation';
    toggle.setAttribute('aria-label', toggle.title);
  };
  syncControls();
  toggle.onclick = () => {
    scene.dataset.paused = String(scene.dataset.paused !== 'true');
    syncControls();
  };
  return scene;
}
