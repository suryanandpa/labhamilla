/**
 * Anatomy model specs for `zoo-04-histology-models` (MIT License) — pure data, no DOM.
 *
 * Six original, in-house anatomy models (eye, ear, heart, brain, kidney, skeleton) drawn as
 * procedural 2D SVGs by `anatomyModelArt.tsx`. Every model carries exactly five labelled parts
 * with their function; `x`/`y` is the pill centre in the 760×440 stage viewBox.
 */

export interface AnatomyModelPart {
  id: string;
  label: string;
  function: string;
  /** Part pill centre in the 760×440 stage viewBox. */
  x: number;
  y: number;
}

export interface AnatomyModelSpec {
  id: string;
  title: string;
  viewNote: string;
  parts: readonly AnatomyModelPart[];
}

/** Stage viewBox shared by every model drawing and the tappable part pills. */
export const ANATOMY_VIEWBOX = { width: 760, height: 440 } as const;

/** Part pill column on the right of the stage. */
export const ANATOMY_PILL_X = 620;
export const ANATOMY_PILL_YS: readonly number[] = [56, 134, 212, 290, 368];

/**
 * Warm anatomy palette — ink, cream, bone, sand, mango, terracotta. Every hex is warm
 * (red ≥ blue) so the whole model stage stays strictly zero-blue.
 */
export const ANATOMY_PALETTE = {
  ink: '#1A1412',
  cream: '#FFF8F0',
  bone: '#EFE0C8',
  sand: '#F3E8DC',
  blush: '#F6C9A8',
  mango: '#FFD83B',
  accent: '#FFA559',
  ember: '#F3722C',
  terracotta: '#C44B27',
  brick: '#B23A1E',
  umber: '#8C5A34',
  cocoa: '#6E4A2E',
  muscle: '#E27A5A',
  glow: '#FFE89E',
} as const;

/** Every hex literal used by the anatomy model art (audited against `isBlueDominantHex`). */
export const ZOO_MODEL_HEXES: readonly string[] = Object.values(ANATOMY_PALETTE);

function part(
  index: number,
  id: string,
  label: string,
  fn: string,
): AnatomyModelPart {
  return {
    id,
    label,
    function: fn,
    x: ANATOMY_PILL_X,
    y: ANATOMY_PILL_YS[index] ?? 56,
  };
}

export const ZOO_04_ANATOMY_MODELS: readonly AnatomyModelSpec[] = [
  {
    id: 'model-human-eye',
    title: 'Human Eye',
    viewNote: 'Sagittal section',
    parts: [
      part(0, 'cornea', 'Cornea', 'Curved transparent window that first refracts incoming light.'),
      part(1, 'iris-pupil', 'Iris & pupil', 'Iris muscles adjust the pupil to control how much light enters.'),
      part(2, 'lens', 'Lens', 'Biconvex lens focuses the image sharply on the retina.'),
      part(3, 'retina', 'Retina', 'Light-sensitive layer; rods and cones fire the visual impulses.'),
      part(4, 'optic-nerve', 'Optic nerve', 'Carries the impulses from the retina to the brain.'),
    ],
  },
  {
    id: 'model-human-ear',
    title: 'Human Ear',
    viewNote: 'External to internal view',
    parts: [
      part(0, 'pinna', 'Pinna', 'Collects sound waves and funnels them into the canal.'),
      part(1, 'tympanic-membrane', 'Tympanic membrane', 'Ear drum that vibrates with the arriving sound.'),
      part(2, 'ear-ossicles', 'Ear ossicles', 'Malleus, incus and stapes amplify the vibration about twenty times.'),
      part(3, 'cochlea', 'Cochlea', 'Coiled hearing organ; the Organ of Corti turns vibrations into impulses.'),
      part(4, 'semicircular-canals', 'Semicircular canals', 'Three loops that sense head rotation and keep balance.'),
    ],
  },
  {
    id: 'model-human-heart',
    title: 'Human Heart',
    viewNote: 'Anterior view, chambers cut',
    parts: [
      part(0, 'right-atrium', 'Right atrium', 'Receives deoxygenated blood from the venae cavae.'),
      part(1, 'right-ventricle', 'Right ventricle', 'Pumps deoxygenated blood to the lungs through the pulmonary trunk.'),
      part(2, 'left-atrium', 'Left atrium', 'Receives oxygenated blood from the pulmonary veins.'),
      part(3, 'left-ventricle', 'Left ventricle', 'Thickest chamber; drives oxygenated blood through the aorta to the whole body.'),
      part(4, 'aorta', 'Aorta', 'Main artery carrying oxygenated blood out of the left ventricle.'),
    ],
  },
  {
    id: 'model-human-brain',
    title: 'Human Brain',
    viewNote: 'Sagittal / overview',
    parts: [
      part(0, 'cerebrum', 'Cerebrum', 'Largest part; intelligence, memory and voluntary actions.'),
      part(1, 'cerebellum', 'Cerebellum', 'Coordinates muscle movement and balance.'),
      part(2, 'medulla', 'Medulla oblongata', 'Runs involuntary control — heartbeat, breathing, blood pressure.'),
      part(3, 'hypothalamus', 'Hypothalamus', 'Hunger, thirst and temperature regulation; links to the pituitary.'),
      part(4, 'pituitary', 'Pituitary gland', 'Master gland below the hypothalamus; controls other endocrine glands.'),
    ],
  },
  {
    id: 'model-human-kidney',
    title: 'Human Kidney',
    viewNote: 'Longitudinal section',
    parts: [
      part(0, 'cortex', 'Cortex', 'Outer region holding the glomeruli and Bowman\'s capsules.'),
      part(1, 'medulla', 'Medulla', 'Pyramids of loops of Henle that concentrate the urine.'),
      part(2, 'pelvis', 'Pelvis', 'Funnel collecting urine from the pyramids.'),
      part(3, 'ureter', 'Ureter', 'Tube carrying urine from the pelvis to the bladder.'),
      part(4, 'renal-artery', 'Renal artery', 'Brings blood in for filtration; the renal vein takes it away.'),
    ],
  },
  {
    id: 'model-human-skeleton',
    title: 'Human Skeleton',
    viewNote: 'Front view',
    parts: [
      part(0, 'skull', 'Skull', 'Bony cranium protecting the brain.'),
      part(1, 'vertebral-column', 'Vertebral column', '26 vertebrae shielding the spinal cord and bearing the trunk.'),
      part(2, 'rib-cage', 'Rib cage', 'Twelve pairs of ribs protecting the heart and lungs.'),
      part(3, 'pectoral-girdle', 'Pectoral girdle', 'Shoulder blades and collarbones anchoring the arms.'),
      part(4, 'pelvic-girdle', 'Pelvic girdle', 'Hip bones joining the legs and supporting the trunk.'),
    ],
  },
];

const MODELS_BY_ID: ReadonlyMap<string, AnatomyModelSpec> = new Map(
  ZOO_04_ANATOMY_MODELS.map((model) => [model.id, model]),
);

/** Looks up one anatomy model by id; returns null for unknown ids. */
export function getAnatomyModel(id: string | null | undefined): AnatomyModelSpec | null {
  if (!id) return null;
  return MODELS_BY_ID.get(id) ?? null;
}
