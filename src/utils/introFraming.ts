import { Point2D } from '../types/rig';
import {
  PAPER_HEIGHT,
  PAPER_WIDTH,
  computeSymmetricalCenterPan,
  computeSymmetricalFitZoom,
} from './proportions';

export const INTRO_GREETING_TEXT = 'Greetings, pyrson. Have you no name?';
export const INTRO_GREETING_PART_1 = 'Greetings, pyrson....';
export const INTRO_GREETING_PART_2 = 'Have you no name?';
export const INTRO_NO_RESPONSE_TEXT = 'Have no name.';
export const INTRO_Y_LABEL = 'Yes, I have no name';
export const INTRO_N_LABEL = 'No, I have a name';
export const INTRO_DRAG_PROMPT =
  'Drag face plate to Y or N and hover or place to choose your identity';
export const INTRO_DRAG_OR_HOVER_PROMPT = INTRO_DRAG_PROMPT;

export const INTRO_MARGIN_Y = 364; // ~1 head length above top of head (486 - 122)
export const INTRO_MARGIN_WIDTH = 640;
export const INTRO_MARGIN_HEIGHT = 118;

export const Y_EXCLAMATIONS = [
  'Congratulations!',
  'Zounds!',
  'Huzzah!',
  'Brilliant!',
  'Excellent!',
] as const;

export function getRandomYExclamation(): string {
  const index = Math.floor(Math.random() * Y_EXCLAMATIONS.length);
  return Y_EXCLAMATIONS[index];
}

export const INTRO_FACEPLATE_THRESHOLD_PX = 36;
export const INTRO_TARGET_OFFSET_PX = 140;
export const INTRO_TARGET_Y_OFFSET_PX = -84;
export const INTRO_TARGET_RADIUS_PX = 48;

export type IntroChoice = 'Y' | 'N';

export interface FaceplateChoiceEvaluation {
  choice: IntroChoice | null;
  deltaX: number;
  progressY: number;
  progressN: number;
  placedOnTop: boolean;
}

export function getIntroTargetPoints(restLip: Point2D): {
  targetY: Point2D;
  targetN: Point2D;
  axisY: number;
} {
  const axisY = restLip.y + INTRO_TARGET_Y_OFFSET_PX;
  return {
    axisY,
    targetY: { x: restLip.x - INTRO_TARGET_OFFSET_PX, y: axisY },
    targetN: { x: restLip.x + INTRO_TARGET_OFFSET_PX, y: axisY },
  };
}

export function isPlacedOnTop(
  point: Point2D,
  target: Point2D,
  hitRadius = INTRO_TARGET_RADIUS_PX
): boolean {
  return Math.hypot(point.x - target.x, point.y - target.y) <= hitRadius;
}

export function resolveFaceplateTargetChoice(
  isFaceplateClickedDown: boolean,
  restLip: Point2D,
  points: readonly (Point2D | null | undefined)[],
  hitRadius = INTRO_TARGET_RADIUS_PX
): IntroChoice | null {
  if (!isFaceplateClickedDown) return null;
  const { targetY, targetN } = getIntroTargetPoints(restLip);

  for (const pt of points) {
    if (!pt) continue;
    if (isPlacedOnTop(pt, targetY, hitRadius)) return 'Y';
    if (isPlacedOnTop(pt, targetN, hitRadius)) return 'N';
  }
  return null;
}

export const FACEPLATE_SPOTLIGHT_MAX_MULTIPLIER = 2;
export const CURSOR_STOP_DELAY_MS = 180;

export function computeFaceplateSpotlightMetrics(
  faceplateRadiusPx: number,
  isCursorStopped: boolean
): {
  scale: number;
  baseRadiusPx: number;
  maxRadiusPx: number;
  currentRadiusPx: number;
} {
  const safeR = Math.max(8, faceplateRadiusPx);
  const baseRadiusPx = safeR * 1.9;
  const maxRadiusPx = baseRadiusPx * FACEPLATE_SPOTLIGHT_MAX_MULTIPLIER;
  const scale = isCursorStopped ? FACEPLATE_SPOTLIGHT_MAX_MULTIPLIER : 1;
  return {
    scale,
    baseRadiusPx,
    maxRadiusPx,
    currentRadiusPx: isCursorStopped ? maxRadiusPx : baseRadiusPx,
  };
}

export function computeIntroCamera(
  vw: number,
  vh: number,
  _lipCenter?: Point2D
): { zoom: number; pan: Point2D } {
  const zoom = computeSymmetricalFitZoom(vw, vh);
  return {
    zoom,
    pan: computeSymmetricalCenterPan(vw, vh, PAPER_WIDTH / 2, PAPER_HEIGHT / 2, zoom),
  };
}

export function evaluateFaceplateChoice(
  lipX: number,
  restLipX: number,
  thresholdPx: number = INTRO_FACEPLATE_THRESHOLD_PX,
  lipY?: number,
  restLipY?: number
): FaceplateChoiceEvaluation {
  const deltaX = lipX - restLipX;
  const safeThreshold = Math.max(1, thresholdPx);
  const progressY = Math.max(0, Math.min(1, -deltaX / safeThreshold));
  const progressN = Math.max(0, Math.min(1, deltaX / safeThreshold));

  const baseLipY = restLipY ?? 547.25;
  const { targetY: targetPtY, targetN: targetPtN } = getIntroTargetPoints({
    x: restLipX,
    y: baseLipY,
  });
  const currentY = lipY ?? targetPtY.y;

  const onTopOfY = Math.hypot(lipX - targetPtY.x, currentY - targetPtY.y) <= INTRO_TARGET_RADIUS_PX;
  const onTopOfN = Math.hypot(lipX - targetPtN.x, currentY - targetPtN.y) <= INTRO_TARGET_RADIUS_PX;

  const choice: IntroChoice | null =
    onTopOfY || deltaX <= -safeThreshold
      ? 'Y'
      : onTopOfN || deltaX >= safeThreshold
      ? 'N'
      : null;

  return {
    choice,
    deltaX,
    progressY: onTopOfY ? 1 : progressY,
    progressN: onTopOfN ? 1 : progressN,
    placedOnTop: onTopOfY || onTopOfN,
  };
}

export function computeFaceplateSeeingRangeMaxPx(
  faceplateCenter: Point2D,
  vitruvianOrigin: Point2D,
  vitruvianRadius: number
): number {
  const dx = faceplateCenter.x - vitruvianOrigin.x;
  const verticalSpan = Math.sqrt(
    Math.max(0, vitruvianRadius * vitruvianRadius - dx * dx)
  );
  const circleTopY = vitruvianOrigin.y - verticalSpan;
  return Math.max(24, Math.abs(faceplateCenter.y - circleTopY));
}

export function easeFaceplateSeeingCursor(
  anchorCenter: Point2D,
  rawTargetWorld: Point2D,
  maxRangePx: number
): Point2D {
  const safeMax = Math.max(1, maxRangePx);
  const dx = rawTargetWorld.x - anchorCenter.x;
  const dy = rawTargetWorld.y - anchorCenter.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= 1e-6) {
    return { x: anchorCenter.x, y: anchorCenter.y };
  }
  const easedDist = safeMax * Math.tanh(dist / safeMax);
  const scale = easedDist / dist;
  return {
    x: anchorCenter.x + dx * scale,
    y: anchorCenter.y + dy * scale,
  };
}

export const DOUBLE_LINE_TOP_WORLD_Y = 370;
export const PLANQUETTE_TITLE = 'Spell your name';
export const PLANQUETTE_WARNING = 'WARNING RESULTS ARE FINAL';
export const OPTIMIZING_NAME_BANNER = 'OPTIMIZING YOUR NAME';
export const TARGET_OPTIMIZED_NAME = 'Bytruvius';
export const PLANQUETTE_IDLE_COMMIT_MS = 5000;

export interface NameOptimizationStep {
  text: string;
  activeIndex: number;
  action: 'init' | 'twist' | 'backspace' | 'type' | 'morph' | 'done';
  keyLabel?: string;
  dwellMs: number;
}

const SIM_NEIGHBORS: Record<string, string> = {
  a: 'eouqs', b: 'pvhdn', c: 'sktx', d: 'tbfr', e: 'iyuoa', f: 'vtg',
  g: 'jybh', h: 'nbj', i: 'ylue', j: 'iygh', k: 'ctil', l: 'itj',
  m: 'nuvw', n: 'muhb', o: 'uiqa', p: 'brlo', q: 'oau', r: 'tvny',
  s: 'zcxa', t: 'dryf', u: 'vyio', v: 'ubwf', w: 'vuy', x: 'szc',
  y: 'iuvt', z: 'sx',
};

function nextSimilarChar(fromChar: string, toChar: string): string {
  const start = fromChar.toLowerCase();
  const goal = toChar.toLowerCase();
  if (start === goal) return toChar;
  const direct = SIM_NEIGHBORS[start];
  if (!direct || !SIM_NEIGHBORS[goal]) return toChar;
  if (direct.includes(goal)) return toChar;
  const queue: Array<[string, string | null]> = [[start, null]];
  const seen = new Set<string>([start]);
  while (queue.length > 0) {
    const [cur, firstHop] = queue.shift()!;
    for (const nb of SIM_NEIGHBORS[cur] ?? '') {
      const hop = firstHop ?? nb;
      if (nb === goal) return hop;
      if (!seen.has(nb)) {
        seen.add(nb);
        queue.push([nb, hop]);
      }
    }
  }
  return toChar;
}

function getDecoyNeighbor(targetChar: string): string | null {
  const nbs = SIM_NEIGHBORS[targetChar.toLowerCase()];
  if (!nbs) return null;
  for (const ch of nbs) {
    if (ch !== targetChar.toLowerCase()) return ch;
  }
  return null;
}

export function buildNameOptimizationSteps(
  rawInput: string,
  targetName: string = TARGET_OPTIMIZED_NAME
): NameOptimizationStep[] {
  const source = rawInput.trim().replace(/\s+/g, ' ');
  const target = Array.from(targetName);
  const chars = Array.from(source);
  const steps: NameOptimizationStep[] = [
    { text: source, activeIndex: 0, action: 'init', dwellMs: 420 },
  ];

  // Phase 1: Rubik's-cube adjacent twists to orbit matching letters toward their target slots
  let twists = 0;
  for (let i = 0; i < target.length && twists < 6; i++) {
    if (chars[i]?.toLowerCase() === target[i].toLowerCase()) continue;
    const matchIdx = chars.findIndex((c, idx) => {
      if (idx === i || Math.abs(idx - i) > 4) return false;
      if (idx < target.length && c.toLowerCase() === target[idx].toLowerCase()) return false;
      return c.toLowerCase() === target[i].toLowerCase();
    });
    if (matchIdx === -1) continue;
    const dest = Math.min(i, chars.length - 1);
    if (matchIdx > dest) {
      for (let k = matchIdx; k > dest && twists < 6; k--) {
        const tmp = chars[k - 1];
        chars[k - 1] = chars[k];
        chars[k] = tmp;
        twists += 1;
        steps.push({
          text: chars.join(''),
          activeIndex: k - 1,
          action: 'twist',
          keyLabel: '⇄',
          dwellMs: 320,
        });
      }
    } else if (matchIdx < dest) {
      for (let k = matchIdx; k < dest && twists < 6; k++) {
        const tmp = chars[k + 1];
        chars[k + 1] = chars[k];
        chars[k] = tmp;
        twists += 1;
        steps.push({
          text: chars.join(''),
          activeIndex: k + 1,
          action: 'twist',
          keyLabel: '⇄',
          dwellMs: 320,
        });
      }
    }
  }

  // Phase 2: Live keyboard corrections, similarity hops, and occasional decoy feints
  let feints = 0;
  for (let i = 0; i < target.length; i++) {
    const goal = target[i];
    if (i >= chars.length) {
      const decoy = feints < 2 ? getDecoyNeighbor(goal) : null;
      if (decoy) {
        feints += 1;
        chars.push(decoy);
        steps.push({ text: chars.join(''), activeIndex: i, action: 'type', keyLabel: decoy, dwellMs: 340 });
        chars.pop();
        steps.push({ text: chars.join(''), activeIndex: i, action: 'backspace', keyLabel: '⌫', dwellMs: 260 });
      }
      chars.push(goal);
      steps.push({ text: chars.join(''), activeIndex: i, action: 'type', keyLabel: goal, dwellMs: 350 });
      continue;
    }

    if (chars[i] === goal) continue;

    // 1-2 similarity hops before snapping or keyboard-correcting into goal
    const hop1 = nextSimilarChar(chars[i], goal);
    if (hop1 !== goal && hop1 !== chars[i]) {
      chars[i] = hop1;
      steps.push({ text: chars.join(''), activeIndex: i, action: 'morph', keyLabel: hop1, dwellMs: 330 });
    }

    const doFeint = feints < 2 && chars[i].toLowerCase() !== goal.toLowerCase();
    if (doFeint) {
      const decoy = getDecoyNeighbor(goal);
      if (decoy && decoy !== chars[i].toLowerCase()) {
        feints += 1;
        chars.splice(i, 1);
        steps.push({ text: chars.join(''), activeIndex: i, action: 'backspace', keyLabel: '⌫', dwellMs: 250 });
        chars.splice(i, 0, decoy);
        steps.push({ text: chars.join(''), activeIndex: i, action: 'type', keyLabel: decoy, dwellMs: 360 });
        chars.splice(i, 1);
        steps.push({ text: chars.join(''), activeIndex: i, action: 'backspace', keyLabel: '⌫', dwellMs: 260 });
        chars.splice(i, 0, goal);
        steps.push({ text: chars.join(''), activeIndex: i, action: 'type', keyLabel: goal, dwellMs: 360 });
        continue;
      }
    }

    if (chars[i] !== goal) {
      chars[i] = goal;
      steps.push({ text: chars.join(''), activeIndex: i, action: 'type', keyLabel: goal, dwellMs: 330 });
    }
  }

  // Phase 3: Backspace any leftover trailing characters beyond targetName
  while (chars.length > target.length) {
    chars.pop();
    steps.push({
      text: chars.join(''),
      activeIndex: Math.max(0, chars.length),
      action: 'backspace',
      keyLabel: '⌫',
      dwellMs: 240,
    });
  }

  steps.push({
    text: targetName,
    activeIndex: targetName.length,
    action: 'done',
    keyLabel: '⏎',
    dwellMs: 950,
  });
  return steps;
}

export const PLANQUETTE_CHARS = [
  ' ',
  'A',
  'B',
  'C',
  'D',
  'E',
  'F',
  'G',
  'H',
  'I',
  'J',
  'K',
  'L',
  'M',
  'N',
  'O',
  'P',
  'Q',
  'R',
  'S',
  'T',
  'U',
  'V',
  'W',
  'X',
  'Y',
  'Z',
  ' ',
] as const;

export const PLANQUETTE_ARC_RADIUS = 510;
export const PLANQUETTE_ARC_CENTER_Y = 900;
export const PLANQUETTE_ARC_HALF_SPAN_DEG = 58;
export const PLANQUETTE_ARC_FONT_SIZE = 34;
export const PLANQUETTE_ARC_HIT_BAND_PX = 36;

export interface PlanquetteArcLetter {
  index: number;
  char: string;
  label: string;
  isSpace: boolean;
  angleDeg: number;
  x: number;
  y: number;
}

export interface PlanquetteArcLayout {
  centerX: number;
  centerY: number;
  radius: number;
  halfSpanDeg: number;
  stepDeg: number;
  fontSize: number;
  hitBandPx: number;
  apexY: number;
  letters: PlanquetteArcLetter[];
}

export function computePlanquetteCamera(
  vw: number,
  vh: number,
  originX = 681.5
): { zoom: number; pan: Point2D } {
  const safeW = Math.max(320, vw);
  const safeH = Math.max(320, vh);
  const zoom = Number(Math.max(0.68, Math.min(1.18, safeW / 1140, safeH / 680)).toFixed(4));
  const panX = safeW / 2 - originX * zoom;
  const rawPanY = safeH / 2 - 480 * zoom;
  const minTopPanY = 14 - 165 * zoom;
  return {
    zoom,
    pan: {
      x: panX,
      y: Math.max(rawPanY, minTopPanY),
    },
  };
}

export function computePlanquetteArc(
  originX = 681.5,
  originY = PLANQUETTE_ARC_CENTER_Y,
  radius = PLANQUETTE_ARC_RADIUS,
  halfSpanDeg = PLANQUETTE_ARC_HALF_SPAN_DEG
): PlanquetteArcLayout {
  const count = PLANQUETTE_CHARS.length;
  const stepDeg = (halfSpanDeg * 2) / Math.max(1, count - 1);
  const letters: PlanquetteArcLetter[] = PLANQUETTE_CHARS.map((char, index) => {
    const angleDeg = -halfSpanDeg + index * stepDeg;
    const rad = (angleDeg * Math.PI) / 180;
    const isSpace = char === ' ';
    return {
      index,
      char,
      label: isSpace ? '␣' : char,
      isSpace,
      angleDeg,
      x: originX + radius * Math.sin(rad),
      y: originY - radius * Math.cos(rad),
    };
  });

  return {
    centerX: originX,
    centerY: originY,
    radius,
    halfSpanDeg,
    stepDeg,
    fontSize: PLANQUETTE_ARC_FONT_SIZE,
    hitBandPx: PLANQUETTE_ARC_HIT_BAND_PX,
    apexY: originY - radius,
    letters,
  };
}

export function hitTestPlanquetteArc(
  worldX: number,
  worldY: number,
  layout: PlanquetteArcLayout
): PlanquetteArcLetter | null {
  const dx = worldX - layout.centerX;
  const dy = layout.centerY - worldY;
  const radialDist = Math.hypot(dx, dy);
  if (Math.abs(radialDist - layout.radius) > layout.hitBandPx) {
    return null;
  }

  const angleDeg = (Math.atan2(dx, dy) * 180) / Math.PI;
  const maxAngle = layout.halfSpanDeg + layout.stepDeg * 0.65;
  if (Math.abs(angleDeg) > maxAngle) {
    return null;
  }

  const rawIdx = Math.round((angleDeg + layout.halfSpanDeg) / layout.stepDeg);
  const idx = Math.max(0, Math.min(layout.letters.length - 1, rawIdx));
  return layout.letters[idx] ?? null;
}

export function projectFaceplateToPlanquetteArc(
  headWorld: Point2D,
  lipWorld: Point2D,
  pointerWorld: Point2D,
  layout: PlanquetteArcLayout
): Point2D {
  const ptrDx = pointerWorld.x - headWorld.x;
  const ptrDy = pointerWorld.y - headWorld.y;
  const ptrLen = Math.hypot(ptrDx, ptrDy);

  // If pointer is already on the outer arc band, track it directly
  const ptrRadius = Math.hypot(pointerWorld.x - layout.centerX, layout.centerY - pointerWorld.y);
  if (
    Math.abs(ptrRadius - layout.radius) <= layout.hitBandPx &&
    pointerWorld.y <= layout.centerY
  ) {
    return pointerWorld;
  }

  // Raycast upward/outward faceplate sightline onto the Ouija arc circle
  const aimingAtArc = ptrLen > 12 && pointerWorld.y <= headWorld.y + 40;
  if (!aimingAtArc) {
    return lipWorld;
  }

  const ux = ptrDx / ptrLen;
  const uy = ptrDy / ptrLen;
  const ox = headWorld.x - layout.centerX;
  const oy = headWorld.y - layout.centerY;
  const b = ox * ux + oy * uy;
  const c = ox * ox + oy * oy - layout.radius * layout.radius;
  const disc = b * b - c;
  if (disc < 0) {
    return lipWorld;
  }

  const t = -b + Math.sqrt(disc);
  if (t <= 0) {
    return lipWorld;
  }

  const hitX = headWorld.x + t * ux;
  const hitY = headWorld.y + t * uy;
  const angleDeg = (Math.atan2(hitX - layout.centerX, layout.centerY - hitY) * 180) / Math.PI;
  const clampedAngle = Math.max(
    -layout.halfSpanDeg - layout.stepDeg * 0.4,
    Math.min(layout.halfSpanDeg + layout.stepDeg * 0.4, angleDeg)
  );
  const rad = (clampedAngle * Math.PI) / 180;
  return {
    x: layout.centerX + layout.radius * Math.sin(rad),
    y: layout.centerY - layout.radius * Math.cos(rad),
  };
}
