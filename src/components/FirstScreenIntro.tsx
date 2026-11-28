import React, { useEffect, useState } from 'react';
import { Point2D } from '../types/rig';
import {
  DOUBLE_LINE_TOP_WORLD_Y,
  FaceplateChoiceEvaluation,
  INTRO_DRAG_OR_HOVER_PROMPT,
  INTRO_GREETING_PART_1,
  INTRO_GREETING_PART_2,
  INTRO_MARGIN_Y,
  INTRO_N_LABEL,
  INTRO_Y_LABEL,
  IntroChoice,
  NameOptimizationStep,
  OPTIMIZING_NAME_BANNER,
  PLANQUETTE_IDLE_COMMIT_MS,
  PLANQUETTE_TITLE,
  PLANQUETTE_WARNING,
  TARGET_OPTIMIZED_NAME,
  computePlanquetteArc,
  getIntroTargetPoints,
  getRandomYExclamation,
} from '../utils/introFraming';

export type IntroStage =
  | 'greeting_1'
  | 'greeting_2'
  | 'prompt'
  | 'n_response'
  | 'input_name'
  | 'optimizing'
  | 'welcomed'
  | 'complete';

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

function useTimedTyping(
  text: string,
  startDelayMs = 1000,
  targetDurationMs = 1000
): { displayed: string; isComplete: boolean; isTyping: boolean } {
  const reducedMotion = usePrefersReducedMotion();
  const [count, setCount] = useState(() => (reducedMotion ? text.length : 0));
  const [started, setStarted] = useState(false);

  useEffect(() => {
    if (reducedMotion) {
      setCount(text.length);
      setStarted(true);
      return;
    }
    setCount(0);
    setStarted(false);
    if (!text) return;

    if (targetDurationMs <= 0) {
      setCount(text.length);
      setStarted(true);
      return;
    }

    let typeTimer: number | undefined;
    const delayTimer = window.setTimeout(() => {
      setStarted(true);
      const charTime = Math.max(14, Math.round(targetDurationMs / Math.max(1, text.length)));
      let current = 0;
      typeTimer = window.setInterval(() => {
        current += 1;
        setCount(current);
        if (current >= text.length && typeTimer !== undefined) {
          window.clearInterval(typeTimer);
        }
      }, charTime);
    }, startDelayMs);

    return () => {
      window.clearTimeout(delayTimer);
      if (typeTimer !== undefined) {
        window.clearInterval(typeTimer);
      }
    };
  }, [reducedMotion, startDelayMs, targetDurationMs, text]);

  const isComplete = started && count >= text.length;
  const isTyping = started && !isComplete;

  return {
    displayed: text.slice(0, count),
    isComplete,
    isTyping,
  };
}

interface FirstScreenSvgOverlayProps {
  restLip: Point2D;
  currentLip: Point2D;
  evaluation: FaceplateChoiceEvaluation;
  isDraggingFaceplate: boolean;
  hoveredChoice: IntroChoice | null;
  darkMode: boolean;
  zoom?: number;
}

export const FirstScreenSvgOverlay: React.FC<FirstScreenSvgOverlayProps> = ({
  restLip,
  currentLip,
  evaluation,
  isDraggingFaceplate,
  hoveredChoice,
  darkMode,
  zoom = 1,
}) => {
  const { targetY, targetN, axisY } = getIntroTargetPoints(restLip);
  const leftX = targetY.x;
  const rightX = targetN.x;

  const baseInk = darkMode ? '#FAF6FF' : '#16001E';
  const activeAccent = darkMode ? '#6EE7B7' : '#0F766E';
  const leftActive = evaluation.choice === ('Y' as IntroChoice) || hoveredChoice === ('Y' as IntroChoice);
  const rightActive = evaluation.choice === ('N' as IntroChoice) || hoveredChoice === ('N' as IntroChoice);

  const leftColor = leftActive ? activeAccent : baseInk;
  const rightColor = rightActive ? activeAccent : baseInk;

  const leftOpacity = leftActive
    ? 1
    : 0.78 + Math.max(evaluation.progressY, hoveredChoice === ('Y' as IntroChoice) ? 1 : 0) * 0.22;
  const rightOpacity = rightActive
    ? 1
    : 0.78 + Math.max(evaluation.progressN, hoveredChoice === ('N' as IntroChoice) ? 1 : 0) * 0.22;

  const circleCircumference = 2 * Math.PI * 26; // ~163.36
  const showFaceplateBeacon = !isDraggingFaceplate && !evaluation.choice;
  const readScale = zoom < 0.78 ? Math.min(1.75, 0.68 / Math.max(0.28, zoom)) : 1;
  const labelOutwardOffset = zoom < 0.7 ? 28 : 0;

  return (
    <g data-first-screen-targets="true">
      {/* Symmetrical dashed alignment datum line connecting Y and N directly beneath the prompt box */}
      <line
        x1={leftX + 26}
        y1={axisY}
        x2={rightX - 26}
        y2={axisY}
        stroke={baseInk}
        strokeOpacity={darkMode ? 0.24 : 0.2}
        strokeWidth={1}
        strokeDasharray="3 4"
        vectorEffect="non-scaling-stroke"
        pointerEvents="none"
      />

      {/* Dynamic faceplate drag connector */}
      {Math.hypot(currentLip.x - restLip.x, currentLip.y - restLip.y) > 2 && (
        <line
          x1={restLip.x}
          y1={restLip.y}
          x2={currentLip.x}
          y2={currentLip.y}
          stroke={
            evaluation.choice
              ? activeAccent
              : darkMode
              ? '#D8B4FE'
              : '#583168'
          }
          strokeOpacity={0.88}
          strokeWidth={1.8}
          vectorEffect="non-scaling-stroke"
          pointerEvents="none"
        />
      )}

      {/* Faceplate drag locator & active eye-focus beacon */}
      <g
        transform={`translate(${currentLip.x}, ${currentLip.y}) scale(${readScale})`}
        pointerEvents="none"
      >
        {showFaceplateBeacon && (
          <>
            <circle
              r={41}
              fill="none"
              stroke={darkMode ? '#D8B4FE' : '#7E22CE'}
              strokeWidth={1.4}
              className="animate-focus-beacon"
              style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
              vectorEffect="non-scaling-stroke"
            />
            <text
              x={0}
              y={52}
              textAnchor="middle"
              fill={darkMode ? '#D8B4FE' : '#583168'}
              fillOpacity={0.82}
              fontSize={9.5}
              fontWeight={700}
              fontFamily="Bitstream Vera Sans Mono, monospace"
              letterSpacing="1.6"
            >
              GRAB
            </text>
          </>
        )}
        <circle
          r={33}
          fill="none"
          stroke={
            evaluation.choice
              ? activeAccent
              : isDraggingFaceplate
              ? darkMode
                ? '#D8B4FE'
                : '#583168'
              : baseInk
          }
          strokeOpacity={
            evaluation.choice ? 0.95 : isDraggingFaceplate ? 0.84 : 0.42
          }
          strokeWidth={evaluation.choice ? 2 : 1.15}
          strokeDasharray={evaluation.choice ? undefined : '4 3'}
          vectorEffect="non-scaling-stroke"
        />
        <path
          d="M -39 -4 L -44 0 L -39 4"
          fill="none"
          stroke={leftActive ? activeAccent : baseInk}
          strokeOpacity={leftActive ? 0.95 : 0.52}
          strokeWidth={1.35}
          strokeLinecap="square"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d="M 39 -4 L 44 0 L 39 4"
          fill="none"
          stroke={rightActive ? activeAccent : baseInk}
          strokeOpacity={rightActive ? 0.95 : 0.52}
          strokeWidth={1.35}
          strokeLinecap="square"
          vectorEffect="non-scaling-stroke"
        />
      </g>

      {/* Left target & centered explanation: Y (right beneath the box) */}
      <g
        data-intro-target="Y"
        data-active={leftActive ? 'true' : 'false'}
        aria-label="Yes, I have no name (drag faceplate over Y and hover 1s or place on top)"
        transform={`translate(${leftX}, ${axisY}) scale(${readScale})`}
        pointerEvents="none"
      >
        <circle
          r={24}
          fill={leftActive ? activeAccent : 'transparent'}
          fillOpacity={leftActive ? (darkMode ? 0.14 : 0.1) : 0}
        />

        {/* 1-second radial click-hover dwell progress circle */}
        <circle
          r={26}
          fill="none"
          stroke={activeAccent}
          strokeWidth={2.4}
          strokeDasharray={circleCircumference}
          strokeDashoffset={hoveredChoice === 'Y' ? 0 : circleCircumference}
          strokeLinecap="round"
          transform="rotate(-90)"
          style={{
            transition:
              hoveredChoice === 'Y'
                ? 'stroke-dashoffset 1000ms linear'
                : 'stroke-dashoffset 160ms ease-out',
          }}
          vectorEffect="non-scaling-stroke"
        />

        {/* Architectural corner bracket frame */}
        <path
          d="M -18 -12 L -18 -18 L -12 -18 M 12 -18 L 18 -18 L 18 -12 M -18 12 L -18 18 L -12 18 M 12 18 L 18 18 L 18 12"
          fill="none"
          stroke={leftColor}
          strokeOpacity={leftOpacity}
          strokeWidth={leftActive ? 2.2 : 1.35}
          vectorEffect="non-scaling-stroke"
        />

        <text
          x={0}
          y={9}
          textAnchor="middle"
          fill={leftColor}
          fillOpacity={leftOpacity}
          fontSize={26}
          fontWeight={700}
          fontFamily="UMTypewriter, Courier New, monospace"
        >
          Y
        </text>

        {/* Explanation beneath Y (nudged outward at wide Fit zoom to avoid center collision) */}
        <text
          x={-labelOutwardOffset}
          y={44}
          textAnchor="middle"
          fill={leftColor}
          fillOpacity={leftActive ? 1 : 0.88}
          fontSize={13}
          fontWeight={leftActive ? 700 : 500}
          fontFamily="Bitstream Vera Sans Mono, monospace"
          letterSpacing="0.3"
        >
          {INTRO_Y_LABEL}
        </text>
      </g>

      {/* Right target & centered explanation: N (right beneath the box) */}
      <g
        data-intro-target="N"
        data-active={rightActive ? 'true' : 'false'}
        aria-label="No, I have a name (drag faceplate over N and hover 1s or place on top)"
        transform={`translate(${rightX}, ${axisY}) scale(${readScale})`}
        pointerEvents="none"
      >
        <circle
          r={24}
          fill={rightActive ? activeAccent : 'transparent'}
          fillOpacity={rightActive ? (darkMode ? 0.14 : 0.1) : 0}
        />

        {/* 1-second radial click-hover dwell progress circle */}
        <circle
          r={26}
          fill="none"
          stroke={activeAccent}
          strokeWidth={2.4}
          strokeDasharray={circleCircumference}
          strokeDashoffset={hoveredChoice === 'N' ? 0 : circleCircumference}
          strokeLinecap="round"
          transform="rotate(-90)"
          style={{
            transition:
              hoveredChoice === 'N'
                ? 'stroke-dashoffset 1000ms linear'
                : 'stroke-dashoffset 160ms ease-out',
          }}
          vectorEffect="non-scaling-stroke"
        />

        {/* Architectural corner bracket frame */}
        <path
          d="M -18 -12 L -18 -18 L -12 -18 M 12 -18 L 18 -18 L 18 -12 M -18 12 L -18 18 L -12 18 M 12 18 L 18 18 L 18 12"
          fill="none"
          stroke={rightColor}
          strokeOpacity={rightOpacity}
          strokeWidth={rightActive ? 2.2 : 1.35}
          vectorEffect="non-scaling-stroke"
        />

        <text
          x={0}
          y={9}
          textAnchor="middle"
          fill={rightColor}
          fillOpacity={rightOpacity}
          fontSize={26}
          fontWeight={700}
          fontFamily="UMTypewriter, Courier New, monospace"
        >
          N
        </text>

        {/* Explanation beneath N (nudged outward at wide Fit zoom to avoid center collision) */}
        <text
          x={labelOutwardOffset}
          y={44}
          textAnchor="middle"
          fill={rightColor}
          fillOpacity={rightActive ? 1 : 0.88}
          fontSize={13}
          fontWeight={rightActive ? 700 : 500}
          fontFamily="Bitstream Vera Sans Mono, monospace"
          letterSpacing="0.3"
        >
          {INTRO_N_LABEL}
        </text>
      </g>
    </g>
  );
};

interface FirstScreenPlanquetteSvgOverlayProps {
  origin: Point2D;
  lipWorld: Point2D;
  handRWorld?: Point2D;
  handLWorld?: Point2D;
  hoveredIndex: number | null;
  cursorWorld: Point2D | null;
  source: 'faceplate' | 'handR' | 'handL' | null;
  darkMode: boolean;
}

function describeWorldArc(
  cx: number,
  cy: number,
  radius: number,
  startDeg: number,
  endDeg: number
): string {
  const sRad = (startDeg * Math.PI) / 180;
  const eRad = (endDeg * Math.PI) / 180;
  const x1 = cx + radius * Math.sin(sRad);
  const y1 = cy - radius * Math.cos(sRad);
  const x2 = cx + radius * Math.sin(eRad);
  const y2 = cy - radius * Math.cos(eRad);
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius} ${radius} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

export const FirstScreenPlanquetteSvgOverlay: React.FC<FirstScreenPlanquetteSvgOverlayProps> = ({
  origin,
  lipWorld,
  handRWorld,
  handLWorld,
  hoveredIndex,
  cursorWorld,
  source,
  darkMode,
}) => {
  const arc = computePlanquetteArc(origin.x, origin.y);
  const baseInk = darkMode ? '#FAF6FF' : '#16001E';
  const activeAccent = darkMode ? '#6EE7B7' : '#0F766E';
  const ringCircumference = 2 * Math.PI * 20; // ~125.66
  const trackSpan = arc.halfSpanDeg + 2.4;

  const idleHandles = !cursorWorld
    ? [
        { id: 'lip', pt: lipWorld },
        ...(handRWorld ? [{ id: 'handR', pt: handRWorld }] : []),
        ...(handLWorld ? [{ id: 'handL', pt: handLWorld }] : []),
      ]
    : [];

  return (
    <g data-planquette-ouija-arc="true" pointerEvents="none">
      {/* Classic Ouija-board hairline guide arcs */}
      <path
        d={describeWorldArc(arc.centerX, arc.centerY, arc.radius + 25, -trackSpan, trackSpan)}
        fill="none"
        stroke={baseInk}
        strokeOpacity={darkMode ? 0.24 : 0.2}
        strokeWidth={1.1}
        vectorEffect="non-scaling-stroke"
      />
      <path
        d={describeWorldArc(arc.centerX, arc.centerY, arc.radius - 25, -trackSpan, trackSpan)}
        fill="none"
        stroke={baseInk}
        strokeOpacity={darkMode ? 0.16 : 0.14}
        strokeWidth={0.9}
        strokeDasharray="4 6"
        vectorEffect="non-scaling-stroke"
      />

      {/* Idle controller eye-beacons on faceplate & both hands */}
      {idleHandles.map((h) => (
        <g
          key={`planquette-beacon-${h.id}`}
          transform={`translate(${h.pt.x.toFixed(2)}, ${h.pt.y.toFixed(2)})`}
        >
          <circle
            r={22}
            fill="none"
            stroke={activeAccent}
            strokeWidth={1.35}
            strokeDasharray="3 3"
            className="animate-focus-beacon"
            style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
            vectorEffect="non-scaling-stroke"
          />
        </g>
      ))}

      {arc.letters.map((letter) => {
        const isHovered = hoveredIndex === letter.index;
        return (
          <g
            key={`ouija-letter-${letter.index}`}
            data-planquette-letter={letter.index}
            data-planquette-char={letter.char}
            data-hovered={isHovered ? 'true' : 'false'}
            transform={`translate(${letter.x.toFixed(2)}, ${letter.y.toFixed(2)}) rotate(${letter.angleDeg.toFixed(2)})${isHovered ? ' scale(1.18)' : ''}`}
          >
            {isHovered && (
              <circle
                key={`arc-dwell-${letter.index}`}
                r={20}
                fill={activeAccent}
                fillOpacity={darkMode ? 0.18 : 0.14}
                stroke={activeAccent}
                strokeWidth={2.2}
                strokeDasharray={ringCircumference}
                strokeLinecap="round"
                transform="rotate(-90)"
                style={{
                  animation: 'planquetteArcRingFill 1000ms linear forwards',
                }}
                vectorEffect="non-scaling-stroke"
              />
            )}
            <text
              x={0}
              y={letter.isSpace ? 9 : 11}
              textAnchor="middle"
              fill={isHovered ? activeAccent : baseInk}
              fillOpacity={isHovered ? 1 : 0.92}
              fontSize={letter.isSpace ? 26 : arc.fontSize}
              fontWeight={700}
              fontFamily="UMTypewriter, Courier New, monospace"
            >
              {letter.label}
            </text>
            {letter.isSpace && (
              <text
                x={0}
                y={21}
                textAnchor="middle"
                fill={isHovered ? activeAccent : baseInk}
                fillOpacity={isHovered ? 0.9 : 0.52}
                fontSize={8.5}
                fontWeight={700}
                fontFamily="Bitstream Vera Sans Mono, monospace"
                letterSpacing="0.6"
              >
                SPC
              </text>
            )}
          </g>
        );
      })}

      {/* Faceplate sightline + functional world cursor reticle */}
      {cursorWorld && (
        <g>
          {source === 'faceplate' && (
            <line
              x1={lipWorld.x}
              y1={lipWorld.y}
              x2={cursorWorld.x}
              y2={cursorWorld.y}
              stroke={activeAccent}
              strokeOpacity={0.78}
              strokeWidth={1.6}
              strokeDasharray="4 4"
              vectorEffect="non-scaling-stroke"
            />
          )}
          <g
            data-planquette-cursor="true"
            data-planquette-source={source ?? ''}
            transform={`translate(${cursorWorld.x.toFixed(2)}, ${cursorWorld.y.toFixed(2)})`}
          >
            <circle
              r={16}
              fill="none"
              stroke={activeAccent}
              strokeWidth={2}
              strokeOpacity={0.95}
              vectorEffect="non-scaling-stroke"
            />
            <circle r={3.2} fill={activeAccent} />
          </g>
        </g>
      )}
    </g>
  );
};

interface FirstScreenHudOverlayProps {
  stage: IntroStage;
  pan: Point2D;
  zoom: number;
  restLip: Point2D;
  figureCenter: Point2D;
  viewportHeight: number;
  darkMode: boolean;
  evaluation: FaceplateChoiceEvaluation;
  isDraggingFaceplate: boolean;
  hoveredChoice: IntroChoice | null;
  committedName: string | null;
  planquetteName: string;
  hoveredPlanquetteChar?: string | null;
  optimizingStep?: NameOptimizationStep | null;
  onChooseSide: (choice: IntroChoice) => void;
  onSubmitName: (name: string) => void;
  onHoverChoice: (choice: IntroChoice | null) => void;
  onGreetingSequenceComplete: () => void;
  onBeginPosing?: () => void;
  onTypingStateChange?: (isTyping: boolean) => void;
}

export const FirstScreenHudOverlay: React.FC<FirstScreenHudOverlayProps> = ({
  stage,
  pan,
  zoom,
  restLip,
  figureCenter,
  viewportHeight,
  darkMode,
  evaluation,
  hoveredChoice,
  committedName,
  planquetteName,
  hoveredPlanquetteChar,
  optimizingStep,
  onSubmitName,
  onGreetingSequenceComplete,
  onBeginPosing,
  onTypingStateChange,
}) => {
  const [yExclamation] = useState(() => getRandomYExclamation());

  let textToType = '';
  let startDelayMs = 0;
  let targetDurationMs = 1000;

  if (stage === 'greeting_1') {
    textToType = INTRO_GREETING_PART_1;
    startDelayMs = 1000;
    targetDurationMs = 1000;
  } else if (stage === 'greeting_2') {
    textToType = INTRO_GREETING_PART_2;
    startDelayMs = 200;
    targetDurationMs = 1000;
  } else if (stage === 'prompt') {
    textToType = INTRO_GREETING_PART_2;
    startDelayMs = 0;
    targetDurationMs = 0;
  } else if (stage === 'n_response') {
    textToType = `${yExclamation} Tell me your name.`;
    startDelayMs = 100;
    targetDurationMs = 1000;
  } else if (stage === 'input_name') {
    textToType = PLANQUETTE_TITLE;
    startDelayMs = 0;
    targetDurationMs = 0;
  } else if (stage === 'optimizing') {
    textToType = optimizingStep?.text ?? TARGET_OPTIMIZED_NAME;
    startDelayMs = 0;
    targetDurationMs = 0;
  } else if (stage === 'welcomed') {
    textToType = `Welcome, ${committedName || TARGET_OPTIMIZED_NAME}.`;
    startDelayMs = 0;
    targetDurationMs = 0;
  }

  const typed = useTimedTyping(textToType, startDelayMs, targetDurationMs);

  useEffect(() => {
    onTypingStateChange?.(typed.isTyping);
  }, [typed.isTyping, onTypingStateChange]);

  useEffect(() => {
    if (stage === 'greeting_1' && typed.isComplete) {
      const t = window.setTimeout(() => {
        onGreetingSequenceComplete();
      }, 1000);
      return () => window.clearTimeout(t);
    }
    if (stage === 'greeting_2' && typed.isComplete) {
      const t = window.setTimeout(() => {
        onGreetingSequenceComplete();
      }, 500);
      return () => window.clearTimeout(t);
    }
  }, [stage, typed.isComplete, onGreetingSequenceComplete]);

  if (stage === 'complete') return null;

  // Box bottom sits cleanly at world y = INTRO_MARGIN_Y + 65 (429), directly above Y and N
  const marginCenterX = pan.x + restLip.x * zoom;
  const marginBoxBottomY = pan.y + (INTRO_MARGIN_Y + 65) * zoom;

  const figureScreenX = pan.x + figureCenter.x * zoom;
  const secondBoxLineScreenY = pan.y + DOUBLE_LINE_TOP_WORLD_Y * zoom;
  const titleAnchorY = Math.max(76, secondBoxLineScreenY - 4);

  const plaqueTheme = darkMode
    ? 'bg-[#0C0712]/94 border-[#D8B4FE]/35 text-[#FAF6FF]'
    : 'bg-[#F3EFE7]/96 border-[#16001E]/30 text-[#16001E]';

  const titlePlaqueTheme = darkMode
    ? 'bg-[#0C0712]/78 border-[#D8B4FE]/45 text-[#FAF6FF]'
    : 'bg-[#F3EFE7]/82 border-[#16001E]/35 text-[#16001E]';

  const primaryBtnTheme = darkMode
    ? 'border-[#6EE7B7]/60 bg-[#064E3B] text-[#FAF6FF] hover:bg-[#065F46]'
    : 'border-[#16001E] bg-[#16001E] text-[#F7F4EE] hover:bg-[#2E0E3E]';

  if (stage === 'welcomed') {
    return (
      <div
        data-first-screen-overlay="true"
        data-intro-stage={stage}
        data-welcome-title-screen="true"
        className="pointer-events-none absolute inset-0 z-10"
      >
        <div
          className="absolute -translate-x-1/2 -translate-y-full px-4 flex flex-col items-center justify-end text-center"
          style={{
            left: `${Math.round(figureScreenX)}px`,
            top: `${Math.round(titleAnchorY)}px`,
          }}
        >
          <button
            type="button"
            onClick={onBeginPosing}
            className={`pointer-events-auto cursor-pointer px-7 py-3.5 sm:px-12 sm:py-5 rounded-[4px] border shadow-2xl backdrop-blur-[2px] flex flex-col items-center justify-center gap-2 transition-transform hover:scale-[1.01] ${titlePlaqueTheme}`}
          >
            <div className="w-24 h-px bg-current opacity-35" />
            <h1
              aria-live="polite"
              className="font-typewriter font-bold text-2xl sm:text-4xl md:text-5xl tracking-wider whitespace-nowrap"
            >
              {`Welcome, ${committedName || TARGET_OPTIMIZED_NAME}.`}
            </h1>
            <span className="font-vera text-[10.5px] sm:text-xs uppercase tracking-[0.16em] opacity-70">
              Drag any joint or click here to begin posing
            </span>
            <div className="w-24 h-px bg-current opacity-35" />
          </button>
        </div>
      </div>
    );
  }

  if (stage === 'input_name') {
    const doubleLineTopScreenY = pan.y + (DOUBLE_LINE_TOP_WORLD_Y - 14) * zoom;
    const promptBottomPx = Math.max(10, Math.round(viewportHeight - doubleLineTopScreenY));
    const hasNameChars = planquetteName.trim().length > 0;
    const previewLabel =
      hoveredPlanquetteChar !== undefined && hoveredPlanquetteChar !== null
        ? hoveredPlanquetteChar === ' '
          ? '␣'
          : hoveredPlanquetteChar
        : null;

    return (
      <div
        data-first-screen-overlay="true"
        data-intro-stage={stage}
        data-planquette-active="true"
        className="pointer-events-none absolute inset-0 z-10"
      >
        <div
          className="absolute -translate-x-1/2 w-[min(96vw,760px)] px-3 flex flex-col items-center justify-end text-center"
          style={{
            left: `${Math.round(figureScreenX)}px`,
            bottom: `${promptBottomPx}px`,
          }}
        >
          <div
            className={`px-5 py-2.5 sm:px-8 sm:py-3 rounded-[4px] border shadow-xl inline-flex flex-col items-center justify-center max-w-full ${plaqueTheme}`}
          >
            <div className="flex items-center gap-2 mb-1">
              <span className="font-vera text-[10px] font-bold tracking-[0.18em] uppercase opacity-60">
                Step 02 · Planquette
              </span>
            </div>

            <p className="font-typewriter font-bold text-base sm:text-xl tracking-wide leading-tight">
              {PLANQUETTE_TITLE}
            </p>

            <div className="h-2.5 sm:h-3" aria-hidden="true" />

            <p className="animate-warning-flash font-vera font-bold text-xs sm:text-sm tracking-[0.14em] uppercase">
              {PLANQUETTE_WARNING}
            </p>

            <div className="mt-2.5 flex items-center justify-center gap-2.5 w-full max-w-lg pointer-events-auto">
              <div
                aria-live="polite"
                data-planquette-name-display="true"
                className={`flex-1 min-w-[180px] sm:min-w-[260px] min-h-[34px] px-3 py-1 rounded-[2px] border font-typewriter font-bold text-base sm:text-lg tracking-widest flex items-center justify-center whitespace-pre overflow-x-auto ${
                  darkMode
                    ? 'bg-[#050308]/92 border-[#EBE0F5]/35 text-[#FAF6FF]'
                    : 'bg-[#FBF9F4]/96 border-[#16001E]/38 text-[#16001E]'
                }`}
              >
                {planquetteName || previewLabel ? (
                  <>
                    <span>{planquetteName.replace(/ /g, '␣')}</span>
                    {previewLabel && (
                      <span
                        data-planquette-letter-preview="true"
                        className={`ml-0.5 border-b-2 border-dashed ${
                          darkMode
                            ? 'text-[#6EE7B7] border-[#6EE7B7]/70'
                            : 'text-[#0F766E] border-[#0F766E]/70'
                        }`}
                      >
                        {previewLabel}
                      </span>
                    )}
                  </>
                ) : (
                  <span className="opacity-45 text-xs sm:text-sm tracking-normal font-vera">
                    Drag faceplate or either hand along arc
                  </span>
                )}
              </div>

              <button
                type="button"
                disabled={!hasNameChars}
                onClick={() => {
                  if (hasNameChars) {
                    onSubmitName(planquetteName);
                  }
                }}
                className={`px-4 py-1.5 rounded-[2px] border font-vera text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed shadow-sm transition-colors ${primaryBtnTheme}`}
              >
                Claim
              </button>
            </div>

            {hasNameChars && (
              <div className="mt-2 w-full max-w-lg flex flex-col items-center gap-1">
                <div className="w-full h-[3px] rounded-full bg-current/12 overflow-hidden">
                  <div
                    key={`idle-lock-${planquetteName}`}
                    data-planquette-idle-bar="true"
                    className={`h-full w-full origin-left ${
                      darkMode ? 'bg-[#6EE7B7]' : 'bg-[#0F766E]'
                    }`}
                    style={{
                      animation: `planquetteIdleCountdown ${PLANQUETTE_IDLE_COMMIT_MS}ms linear forwards`,
                    }}
                  />
                </div>
                <span className="font-vera text-[10px] tracking-[0.12em] uppercase opacity-65">
                  Locks automatically after 5s unchanged · or click Claim
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (stage === 'optimizing') {
    const stepText = optimizingStep?.text ?? TARGET_OPTIMIZED_NAME;
    const activeIdx = optimizingStep?.activeIndex ?? stepText.length;
    const action = optimizingStep?.action ?? 'done';
    const keyLabel = optimizingStep?.keyLabel;
    const isDone = action === 'done';
    const chars = Array.from(stepText);
    const caretPos = Math.max(
      0,
      Math.min(
        chars.length,
        action === 'backspace' || action === 'init' ? activeIdx : activeIdx + 1
      )
    );

    return (
      <div
        data-first-screen-overlay="true"
        data-intro-stage={stage}
        data-optimizing-name="true"
        className="pointer-events-none absolute inset-0 z-10"
      >
        <div
          className="absolute -translate-x-1/2 -translate-y-full w-[min(94vw,760px)] px-4 flex flex-col items-center justify-end text-center transition-all duration-200"
          style={{
            left: `${Math.round(marginCenterX)}px`,
            top: `${Math.round(marginBoxBottomY)}px`,
          }}
        >
          <div
            className={`px-8 py-5 sm:px-11 sm:py-6 rounded-[4px] border shadow-xl inline-flex flex-col items-center justify-center gap-2.5 max-w-full min-w-[min(92vw,520px)] ${plaqueTheme}`}
          >
            <p
              data-optimizing-banner="true"
              className="animate-optimizing-red font-vera font-bold text-xs sm:text-sm tracking-[0.2em] uppercase"
            >
              {OPTIMIZING_NAME_BANNER}
            </p>

            <div
              aria-live="polite"
              data-optimizing-text="true"
              className={`px-4 py-1.5 rounded-[2px] border font-typewriter font-bold text-2xl sm:text-4xl tracking-widest leading-tight min-h-[46px] flex items-center justify-center ${
                darkMode
                  ? 'bg-[#050308]/88 border-[#EBE0F5]/28'
                  : 'bg-[#FBF9F4]/94 border-[#16001E]/25'
              }`}
            >
              {chars.map((ch, idx) => {
                const isEditedChar = !isDone && idx === activeIdx;
                return (
                  <React.Fragment key={`opt-slot-${idx}`}>
                    {!isDone && idx === caretPos && (
                      <span
                        aria-hidden="true"
                        className="inline-block w-[2px] h-7 sm:h-8 mx-[1px] bg-[#EF4444] animate-pulse"
                      />
                    )}
                    <span
                      className={
                        isEditedChar
                          ? action === 'twist'
                            ? 'text-[#F59E0B] underline decoration-2 underline-offset-4'
                            : 'text-[#EF4444] underline decoration-2 underline-offset-4'
                          : isDone
                          ? darkMode
                            ? 'text-[#6EE7B7]'
                            : 'text-[#0F766E]'
                          : undefined
                      }
                    >
                      {ch === ' ' ? '␣' : ch}
                    </span>
                  </React.Fragment>
                );
              })}
              {!isDone && caretPos >= chars.length && (
                <span
                  aria-hidden="true"
                  className="inline-block w-[2px] h-7 sm:h-8 ml-[2px] bg-[#EF4444] animate-pulse"
                />
              )}
            </div>

            {keyLabel && (
              <div className="flex items-center gap-2 font-vera text-[10px] uppercase tracking-[0.14em] opacity-75">
                <span
                  className={`px-1.5 py-0.5 rounded-[2px] border font-bold ${
                    isDone
                      ? darkMode
                        ? 'border-[#6EE7B7]/60 text-[#6EE7B7]'
                        : 'border-[#0F766E]/60 text-[#0F766E]'
                      : 'border-[#EF4444]/55 text-[#EF4444]'
                  }`}
                >
                  {keyLabel === ' ' ? 'SPC' : keyLabel}
                </span>
                <span>
                  {action === 'twist'
                    ? 'cube twist'
                    : action === 'backspace'
                    ? 'correcting'
                    : action === 'morph'
                    ? 'similar shift'
                    : action === 'done'
                    ? 'locked'
                    : 'typing'}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const activeChoiceCue =
    hoveredChoice === 'Y' || evaluation.choice === 'Y'
      ? 'TARGETING Y · YES, I HAVE NO NAME'
      : hoveredChoice === 'N' || evaluation.choice === 'N'
      ? 'TARGETING N · NO, I HAVE A NAME'
      : null;

  return (
    <div
      data-first-screen-overlay="true"
      data-intro-stage={stage}
      className="pointer-events-none absolute inset-0 z-10"
    >
      {/* Box bottom anchored directly above Y and N targets */}
      <div
        className="absolute -translate-x-1/2 -translate-y-full w-[min(94vw,760px)] px-4 flex flex-col items-center justify-end text-center transition-all duration-300"
        style={{
          left: `${Math.round(marginCenterX)}px`,
          top: `${Math.round(marginBoxBottomY)}px`,
        }}
      >
        <div
          className={`px-8 py-4 sm:px-11 sm:py-6 rounded-[4px] border shadow-xl inline-flex flex-col items-center justify-center max-w-full min-w-[min(92vw,560px)] ${plaqueTheme}`}
        >
          {stage === 'prompt' && (
            <span className="mb-1 font-vera text-[10px] font-bold tracking-[0.18em] uppercase opacity-60">
              Step 01 · Identity
            </span>
          )}
          <p
            aria-live="polite"
            className="font-typewriter font-bold text-lg sm:text-2xl md:text-[26px] tracking-wide leading-relaxed"
          >
            <span>{typed.displayed}</span>
            {!typed.isComplete && (
              <span aria-hidden="true" className="inline-block ml-1 opacity-80 animate-pulse">
                _
              </span>
            )}
          </p>

          {stage === 'prompt' && (
            <p
              className={`mt-2 font-vera text-xs sm:text-sm uppercase tracking-wider ${
                activeChoiceCue
                  ? darkMode
                    ? 'text-[#6EE7B7] font-bold'
                    : 'text-[#0F766E] font-bold'
                  : 'opacity-80'
              }`}
            >
              {activeChoiceCue ?? INTRO_DRAG_OR_HOVER_PROMPT}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
