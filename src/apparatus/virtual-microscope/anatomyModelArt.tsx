/**
 * Procedural 2D SVG anatomy model art (MIT License) — six original clean-room drawings for
 * `zoo-04-histology-models` (eye, ear, heart, brain, kidney, skeleton).
 *
 * Style: chunky `#1A1412` ink outlines, warm fills (cream / bone / mango / terracotta), hard
 * comic offset shadows. Every drawing lives in the left half of the 760×440 stage viewBox; the
 * tappable part pills are drawn by `AnatomyModels.tsx` in the right-hand column. No art shape
 * carries text, so nothing in the drawing can leak a part name during Exam Test.
 */
import { ANATOMY_PALETTE as P } from './anatomyModelSpecs';

export interface AnatomyModelArtProps {
  modelId: string;
}

const INK = P.ink;

function EyeArt() {
  return (
    <g>
      <ellipse cx={238} cy={392} rx={150} ry={16} fill={INK} />
      {/* Optic nerve trunk emerging from the back of the eyeball */}
      <path d="M 352 250 L 452 318" fill="none" stroke={INK} strokeWidth={30} strokeLinecap="round" />
      <path d="M 352 250 L 452 318" fill="none" stroke={P.bone} strokeWidth={18} strokeLinecap="round" />
      <path d="M 368 262 L 442 312" fill="none" stroke={P.cream} strokeWidth={4} strokeLinecap="round" opacity={0.8} />

      {/* Sclera / eyeball */}
      <circle cx={250} cy={210} r={140} fill={P.cream} stroke={INK} strokeWidth={5} />
      {/* Retina lining: warm crescent on the posterior (right) wall */}
      <path
        d="M 250 78 A 132 132 0 0 1 250 342 L 250 316 A 106 106 0 0 0 250 104 Z"
        fill={P.terracotta}
        stroke={INK}
        strokeWidth={3.5}
      />
      <path d="M 300 130 C 330 160 342 200 336 244" fill="none" stroke={P.accent} strokeWidth={5} strokeLinecap="round" opacity={0.85} />

      {/* Cornea dome bulging out of the front (left) */}
      <path d="M 142 116 C 64 152 64 268 142 304 Z" fill={P.glow} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
      <path d="M 128 150 C 100 176 98 228 116 266" fill="none" stroke={P.cream} strokeWidth={5} strokeLinecap="round" opacity={0.9} />

      {/* Iris + pupil */}
      <ellipse cx={172} cy={210} rx={15} ry={54} fill={P.umber} stroke={INK} strokeWidth={4} />
      <ellipse cx={172} cy={210} rx={7} ry={30} fill={INK} />

      {/* Biconvex lens */}
      <ellipse cx={206} cy={210} rx={22} ry={58} fill={P.mango} stroke={INK} strokeWidth={4.5} />
      <ellipse cx={199} cy={190} rx={5} ry={14} fill={P.cream} opacity={0.9} />

      {/* Aqueous sparkle */}
      <circle cx={292} cy={270} r={7} fill={P.accent} />
      <circle cx={312} cy={146} r={5} fill={P.mango} />
    </g>
  );
}

function EarArt() {
  return (
    <g>
      <ellipse cx={240} cy={402} rx={168} ry={14} fill={INK} />

      {/* Pinna (outer ear horn) */}
      <path
        d="M 122 118 C 44 126 28 216 56 290 C 76 340 126 350 140 318 C 110 300 92 268 92 226 C 92 184 116 156 152 146 Z"
        fill={P.blush}
        stroke={INK}
        strokeWidth={5}
        strokeLinejoin="round"
      />
      <path d="M 120 166 C 80 180 70 238 98 282" fill="none" stroke={INK} strokeWidth={4.5} strokeLinecap="round" />

      {/* Ear canal */}
      <path d="M 118 226 L 262 226" fill="none" stroke={INK} strokeWidth={28} strokeLinecap="round" />
      <path d="M 118 226 L 262 226" fill="none" stroke={P.bone} strokeWidth={17} strokeLinecap="round" />
      <path d="M 130 220 L 250 220" fill="none" stroke={P.cream} strokeWidth={4} strokeLinecap="round" opacity={0.8} />

      {/* Tympanic membrane (ear drum) */}
      <ellipse cx={276} cy={226} rx={11} ry={46} fill={P.accent} stroke={INK} strokeWidth={4.5} />

      {/* Ossicle chain: malleus → incus → stapes */}
      <ellipse cx={302} cy={206} rx={13} ry={20} fill={P.cream} stroke={INK} strokeWidth={4} />
      <ellipse cx={326} cy={228} rx={12} ry={16} fill={P.bone} stroke={INK} strokeWidth={4} />
      <ellipse cx={348} cy={242} rx={12} ry={9} fill={P.mango} stroke={INK} strokeWidth={4} />

      {/* Semicircular canals: three thick loops above the cochlea */}
      <path d="M 396 150 L 394 184" fill="none" stroke={INK} strokeWidth={18} strokeLinecap="round" />
      <path d="M 396 150 L 394 184" fill="none" stroke={P.bone} strokeWidth={8} strokeLinecap="round" />
      <circle cx={352} cy={106} r={24} fill="none" stroke={INK} strokeWidth={14} />
      <circle cx={352} cy={106} r={24} fill="none" stroke={P.bone} strokeWidth={6.5} />
      <circle cx={400} cy={90} r={26} fill="none" stroke={INK} strokeWidth={14} />
      <circle cx={400} cy={90} r={26} fill="none" stroke={P.bone} strokeWidth={6.5} />
      <circle cx={436} cy={122} r={24} fill="none" stroke={INK} strokeWidth={14} />
      <circle cx={436} cy={122} r={24} fill="none" stroke={P.bone} strokeWidth={6.5} />

      {/* Cochlea: terracotta snail with a cream spiral inside */}
      <circle cx={394} cy={232} r={58} fill={P.terracotta} stroke={INK} strokeWidth={5} />
      <path
        d="M 394 232 a 6 6 0 1 1 -6 6 a 12 12 0 1 1 12 12 a 20 20 0 1 1 -26 -12 a 32 32 0 1 1 40 24"
        fill="none"
        stroke={P.cream}
        strokeWidth={6}
        strokeLinecap="round"
      />
      <circle cx={378} cy={206} r={6} fill={P.mango} />
    </g>
  );
}

function HeartArt() {
  return (
    <g>
      <ellipse cx={244} cy={400} rx={150} ry={15} fill={INK} />

      {/* Aorta arch rising from the heart with three branch stubs */}
      <path d="M 290 140 C 290 48 376 50 376 130 L 376 168" fill="none" stroke={INK} strokeWidth={32} strokeLinecap="round" />
      <path d="M 290 140 C 290 48 376 50 376 130 L 376 168" fill="none" stroke={P.accent} strokeWidth={20} strokeLinecap="round" />
      <path d="M 290 140 C 290 48 376 50 376 130 L 376 168" fill="none" stroke={P.glow} strokeWidth={5} strokeLinecap="round" opacity={0.85} />
      <path d="M 300 66 L 296 30" fill="none" stroke={INK} strokeWidth={20} strokeLinecap="round" />
      <path d="M 300 66 L 296 30" fill="none" stroke={P.accent} strokeWidth={10} strokeLinecap="round" />
      <path d="M 328 58 L 330 24" fill="none" stroke={INK} strokeWidth={20} strokeLinecap="round" />
      <path d="M 328 58 L 330 24" fill="none" stroke={P.accent} strokeWidth={10} strokeLinecap="round" />
      <path d="M 356 70 L 366 38" fill="none" stroke={INK} strokeWidth={20} strokeLinecap="round" />
      <path d="M 356 70 L 366 38" fill="none" stroke={P.accent} strokeWidth={10} strokeLinecap="round" />

      {/* Heart silhouette (two lobes, apex at the bottom) */}
      <path
        d="M 250 104 C 192 92 122 128 116 194 C 110 250 142 296 186 330 C 214 352 240 374 250 392 C 260 374 286 352 314 330 C 358 296 390 250 384 194 C 378 128 308 92 250 104 Z"
        fill={P.blush}
        stroke={INK}
        strokeWidth={5}
        strokeLinejoin="round"
      />

      {/* Right chambers (pale = deoxygenated blood) */}
      <ellipse cx={190} cy={166} rx={48} ry={36} fill={P.bone} stroke={INK} strokeWidth={4} />
      <path d="M 138 268 C 136 234 162 208 190 206 C 218 208 244 234 242 268 C 240 312 216 340 190 352 C 164 340 140 312 138 268 Z" fill={P.bone} stroke={INK} strokeWidth={4} />

      {/* Left chambers (warm muscle = oxygenated blood) */}
      <ellipse cx={312} cy={166} rx={46} ry={36} fill={P.muscle} stroke={INK} strokeWidth={4} />
      <path d="M 258 272 C 258 234 282 208 312 208 C 342 208 368 234 368 272 C 368 320 342 350 312 362 C 284 350 258 320 258 272 Z" fill={P.muscle} stroke={INK} strokeWidth={4} />

      {/* Septum between the chambers */}
      <path d="M 250 132 L 250 364" fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />
      {/* Chamber highlights */}
      <ellipse cx={176} cy={152} rx={12} ry={6} fill={P.cream} opacity={0.8} />
      <ellipse cx={296} cy={150} rx={12} ry={6} fill={P.cream} opacity={0.8} />
      <ellipse cx={300} cy={240} rx={10} ry={5} fill={P.cream} opacity={0.75} />
    </g>
  );
}

function BrainArt() {
  return (
    <g>
      <ellipse cx={232} cy={406} rx={160} ry={13} fill={INK} />

      {/* Medulla oblongata stem */}
      <path d="M 222 304 L 222 396" fill="none" stroke={INK} strokeWidth={36} strokeLinecap="round" />
      <path d="M 222 304 L 222 396" fill="none" stroke={P.bone} strokeWidth={24} strokeLinecap="round" />
      <path d="M 214 320 L 214 384" fill="none" stroke={P.cream} strokeWidth={4} strokeLinecap="round" opacity={0.85} />

      {/* Cerebrum blob */}
      <path
        d="M 110 210 C 92 130 150 62 238 58 C 330 54 390 116 386 190 C 384 232 366 262 338 280 C 306 300 268 296 238 292 C 190 296 128 272 110 210 Z"
        fill={P.blush}
        stroke={INK}
        strokeWidth={5}
        strokeLinejoin="round"
      />
      {/* Gyri squiggles */}
      <path
        d="M 150 140 C 172 118 196 154 220 132 C 244 110 268 146 292 126 C 314 108 336 134 356 124"
        fill="none"
        stroke={P.umber}
        strokeWidth={5.5}
        strokeLinecap="round"
      />
      <path
        d="M 132 190 C 154 170 178 204 204 184 C 228 166 252 198 278 180 C 302 164 326 190 352 178"
        fill="none"
        stroke={P.umber}
        strokeWidth={5.5}
        strokeLinecap="round"
      />
      <path
        d="M 130 238 C 154 222 180 252 206 234 C 232 218 258 246 286 230 C 310 216 334 238 358 226"
        fill="none"
        stroke={P.umber}
        strokeWidth={5.5}
        strokeLinecap="round"
      />

      {/* Cerebellum blob with striations */}
      <path
        d="M 300 300 C 300 268 344 252 382 262 C 416 272 430 306 410 332 C 390 356 336 356 312 332 Z"
        fill={P.accent}
        stroke={INK}
        strokeWidth={5}
        strokeLinejoin="round"
      />
      <path d="M 314 292 C 348 282 386 284 414 296" fill="none" stroke={INK} strokeWidth={3.5} strokeLinecap="round" />
      <path d="M 310 312 C 346 304 388 306 418 316" fill="none" stroke={INK} strokeWidth={3.5} strokeLinecap="round" />
      <path d="M 316 332 C 348 326 382 328 408 336" fill="none" stroke={INK} strokeWidth={3.5} strokeLinecap="round" />

      {/* Hypothalamus + pituitary gland on its stalk */}
      <ellipse cx={222} cy={296} rx={30} ry={20} fill={P.mango} stroke={INK} strokeWidth={4} />
      <path d="M 222 314 L 223 328" fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" />
      <ellipse cx={224} cy={342} rx={16} ry={13} fill={P.brick} stroke={INK} strokeWidth={4} />
      <circle cx={218} cy={338} r={4} fill={P.cream} opacity={0.85} />
    </g>
  );
}

function KidneyArt() {
  return (
    <g>
      <ellipse cx={244} cy={404} rx={132} ry={14} fill={INK} />

      {/* Ureter tube leaving the pelvis */}
      <path d="M 152 296 C 142 338 136 372 140 404" fill="none" stroke={INK} strokeWidth={28} strokeLinecap="round" />
      <path d="M 152 296 C 142 338 136 372 140 404" fill="none" stroke={P.bone} strokeWidth={17} strokeLinecap="round" />
      <path d="M 144 318 C 136 348 132 374 134 398" fill="none" stroke={P.cream} strokeWidth={4} strokeLinecap="round" opacity={0.8} />

      {/* Renal artery entering at the hilum */}
      <path d="M 24 232 L 122 232" fill="none" stroke={INK} strokeWidth={28} strokeLinecap="round" />
      <path d="M 24 232 L 122 232" fill="none" stroke={P.brick} strokeWidth={17} strokeLinecap="round" />
      <path d="M 30 226 L 108 226" fill="none" stroke={P.ember} strokeWidth={4} strokeLinecap="round" opacity={0.85} />

      {/* Bean outline: outer cortex band */}
      <path
        d="M 230 50 C 340 50 400 130 400 218 C 400 306 340 386 230 386 C 180 386 142 352 130 300 C 196 272 196 164 130 136 C 142 86 180 50 230 50 Z"
        fill={P.terracotta}
        stroke={INK}
        strokeWidth={5}
        strokeLinejoin="round"
      />
      {/* Inner medulla region (cream) */}
      <path
        d="M 232 84 C 318 84 368 148 368 218 C 368 290 318 352 232 352 C 196 352 168 332 160 300 C 212 268 214 168 160 132 C 172 104 198 84 232 84 Z"
        fill={P.cream}
        stroke={INK}
        strokeWidth={3.5}
        strokeLinejoin="round"
      />

      {/* Medullary pyramids fanning toward the pelvis */}
      <path d="M 250 132 L 306 104 L 310 158 Z" fill={P.ember} stroke={INK} strokeWidth={3.5} strokeLinejoin="round" />
      <path d="M 316 150 L 360 168 L 336 208 Z" fill={P.ember} stroke={INK} strokeWidth={3.5} strokeLinejoin="round" />
      <path d="M 336 228 L 360 268 L 316 286 Z" fill={P.ember} stroke={INK} strokeWidth={3.5} strokeLinejoin="round" />
      <path d="M 310 278 L 306 332 L 250 304 Z" fill={P.ember} stroke={INK} strokeWidth={3.5} strokeLinejoin="round" />
      <path d="M 262 190 L 300 218 L 262 246 Z" fill={P.ember} stroke={INK} strokeWidth={3.5} strokeLinejoin="round" />

      {/* Pelvis funnel opening into the ureter */}
      <path
        d="M 148 196 C 196 172 238 182 252 218 C 238 256 196 264 148 240 C 166 226 166 210 148 196 Z"
        fill={P.mango}
        stroke={INK}
        strokeWidth={4.5}
        strokeLinejoin="round"
      />
      <path d="M 172 212 C 192 206 212 208 228 216" fill="none" stroke={P.cream} strokeWidth={4} strokeLinecap="round" opacity={0.85} />
    </g>
  );
}

function SkeletonArt() {
  const ribYs = [128, 154, 180, 206, 232];
  const vertebrae = [110, 134, 158, 182, 206, 230, 254, 278];
  return (
    <g>
      <ellipse cx={235} cy={414} rx={112} ry={11} fill={INK} />

      {/* Long-bone limbs (arms + legs) */}
      <path d="M 154 128 L 130 234 L 118 332" fill="none" stroke={INK} strokeWidth={15} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M 154 128 L 130 234 L 118 332" fill="none" stroke={P.bone} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M 316 128 L 340 234 L 352 332" fill="none" stroke={INK} strokeWidth={15} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M 316 128 L 340 234 L 352 332" fill="none" stroke={P.bone} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={116} cy={344} r={12} fill={P.bone} stroke={INK} strokeWidth={4} />
      <circle cx={354} cy={344} r={12} fill={P.bone} stroke={INK} strokeWidth={4} />

      <path d="M 206 334 L 200 368 L 196 404" fill="none" stroke={INK} strokeWidth={15} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M 206 334 L 200 368 L 196 404" fill="none" stroke={P.bone} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M 264 334 L 270 368 L 274 404" fill="none" stroke={INK} strokeWidth={15} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M 264 334 L 270 368 L 274 404" fill="none" stroke={P.bone} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
      <ellipse cx={192} cy={410} rx={16} ry={6} fill={P.bone} stroke={INK} strokeWidth={3.5} />
      <ellipse cx={278} cy={410} rx={16} ry={6} fill={P.bone} stroke={INK} strokeWidth={3.5} />

      {/* Rib cage: five pairs of arcs around the sternum */}
      {ribYs.map((y) => (
        <g key={y}>
          <path
            d={'M 222 ' + y + ' C 190 ' + (y - 6) + ' 172 ' + (y + 8) + ' 180 ' + (y + 26)}
            fill="none"
            stroke={INK}
            strokeWidth={6}
            strokeLinecap="round"
          />
          <path
            d={'M 248 ' + y + ' C 280 ' + (y - 6) + ' 298 ' + (y + 8) + ' 290 ' + (y + 26)}
            fill="none"
            stroke={INK}
            strokeWidth={6}
            strokeLinecap="round"
          />
          <path
            d={'M 222 ' + y + ' C 190 ' + (y - 6) + ' 172 ' + (y + 8) + ' 180 ' + (y + 26)}
            fill="none"
            stroke={P.cream}
            strokeWidth={2.4}
            strokeLinecap="round"
          />
          <path
            d={'M 248 ' + y + ' C 280 ' + (y - 6) + ' 298 ' + (y + 8) + ' 290 ' + (y + 26)}
            fill="none"
            stroke={P.cream}
            strokeWidth={2.4}
            strokeLinecap="round"
          />
        </g>
      ))}
      <rect x={230} y={116} width={10} height={128} rx={5} fill={P.cream} stroke={INK} strokeWidth={3.5} />

      {/* Vertebral column: stacked vertebrae */}
      {vertebrae.map((y) => (
        <rect key={y} x={222} y={y} width={26} height={16} rx={6} fill={P.cream} stroke={INK} strokeWidth={3.5} />
      ))}

      {/* Pectoral girdle: clavicles + shoulder joints */}
      <rect x={160} y={112} width={58} height={13} rx={6.5} fill={P.mango} stroke={INK} strokeWidth={4} />
      <rect x={252} y={112} width={58} height={13} rx={6.5} fill={P.mango} stroke={INK} strokeWidth={4} />
      <circle cx={154} cy={122} r={14} fill={P.bone} stroke={INK} strokeWidth={4} />
      <circle cx={316} cy={122} r={14} fill={P.bone} stroke={INK} strokeWidth={4} />

      {/* Skull with sockets and jaw */}
      <ellipse cx={235} cy={52} rx={42} ry={38} fill={P.bone} stroke={INK} strokeWidth={5} />
      <circle cx={220} cy={50} r={9} fill={INK} />
      <circle cx={250} cy={50} r={9} fill={INK} />
      <path d="M 235 60 L 229 70 L 241 70 Z" fill={INK} />
      <rect x={214} y={80} width={42} height={18} rx={8} fill={P.cream} stroke={INK} strokeWidth={4} />
      <path d="M 222 89 L 248 89" fill="none" stroke={INK} strokeWidth={2.5} strokeLinecap="round" />

      {/* Pelvic girdle: bowl + hip sockets */}
      <path
        d="M 186 300 C 186 330 208 344 235 344 C 262 344 284 330 284 300 C 266 312 204 312 186 300 Z"
        fill={P.mango}
        stroke={INK}
        strokeWidth={4.5}
        strokeLinejoin="round"
      />
      <circle cx={190} cy={322} r={12} fill={P.bone} stroke={INK} strokeWidth={4} />
      <circle cx={280} cy={322} r={12} fill={P.bone} stroke={INK} strokeWidth={4} />
    </g>
  );
}

/** Renders the SVG art group for one anatomy model (plain shapes only — never any text). */
export function AnatomyModelArt({ modelId }: AnatomyModelArtProps) {
  switch (modelId) {
    case 'model-human-eye':
      return <EyeArt />;
    case 'model-human-ear':
      return <EarArt />;
    case 'model-human-heart':
      return <HeartArt />;
    case 'model-human-brain':
      return <BrainArt />;
    case 'model-human-kidney':
      return <KidneyArt />;
    case 'model-human-skeleton':
      return <SkeletonArt />;
    default:
      return null;
  }
}
