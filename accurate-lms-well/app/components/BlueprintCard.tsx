'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Crosshair, MoveUpRight } from 'lucide-react';

export default function BlueprintCard() {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [pointer, setPointer] = useState({ x: 58, y: 44 });
  const [canvasSize, setCanvasSize] = useState({ w: 320, h: 230 });
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;

    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setCanvasSize({ w: rect.width, h: rect.height });
      }
    };
    measure();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(measure);
      observer.observe(el);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  function updatePointer(event: React.PointerEvent<HTMLDivElement>) {
    const el = canvasRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    setCanvasSize({ w: rect.width, h: rect.height });
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
    setPointer({ x: Math.max(12, Math.min(88, x)), y: Math.max(15, Math.min(82, y)) });
  }

  const tolerance = (0.012 + (pointer.x / 100) * 0.006).toFixed(3);
  const offset = Math.round((pointer.y - 50) * 0.14);
  const reticleDeltaX = ((pointer.x - 58) / 100) * canvasSize.w;
  const reticleDeltaY = ((pointer.y - 44) / 100) * canvasSize.h;

  return (
    <div
      onPointerDown={updatePointer}
      onPointerMove={updatePointer}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse') {
          setPointer({ x: 58, y: 44 });
        }
      }}
      className="relative min-h-[340px] sm:min-h-[420px] overflow-hidden rounded-2xl border border-slate-700/70 bg-[#14161A] p-5 sm:p-6 text-white shadow-sm select-none touch-pan-y"
      aria-label="Interactive CAD blueprint showing a precision gauge housing"
    >
      <div className="pointer-events-none absolute inset-0 blueprint-grid opacity-30" />

      <div className="relative z-10 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-base font-semibold tracking-tight text-white">
            Gauge housing, section A
          </h3>
        </div>
      </div>

      <div ref={canvasRef} className="relative z-10 mt-4 h-[240px] sm:h-[310px]">
        <svg
          viewBox="0 0 560 360"
          className="absolute inset-x-0 top-4 h-[196px] sm:inset-0 sm:h-full w-full overflow-visible"
          role="img"
          aria-label="Precision gauge engineering drawing"
          shapeRendering="geometricPrecision"
        >
          <g fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1">
            <path d="M82 70H466M82 90H466M82 270H466M82 290H466" strokeDasharray="4 8" />
            <path d="M108 42V315M130 42V315M430 42V315M452 42V315" strokeDasharray="4 8" />
          </g>
          <g fill="none" stroke="#C81E2B" strokeWidth="2">
            <path d="M168 118L202 82H357L392 118V237L357 274H202L168 237Z" />
            <path d="M202 82V237M357 82V237M168 118H392M168 237H392" />
            <ellipse cx="279.5" cy="178" rx="77" ry="64" />
            <ellipse cx="279.5" cy="178" rx="56" ry="46" strokeDasharray="5 5" />
            <path d="M223 178H336M279.5 132V224" stroke="#fff" strokeWidth="1" strokeDasharray="3 5" />
          </g>
          <g fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="1">
            <path d="M168 108V52M392 108V52M168 62H392" />
            <path d="M157 118H104M157 237H104M114 118V237" />
            <path d="M357 274V326M202 274V326M212 316H347" />
          </g>
          <g fill="white" fontFamily="ui-monospace, monospace" fontSize="10.5" fontWeight="500" letterSpacing="0.03em">
            <text x="245" y="55">Ø 82.00 ± 0.012</text>
            <text x="70" y="182" transform="rotate(-90 70 182)">42.00 ± 0.008</text>
            <text x="226" y="340">155.00 DATUM A</text>
            <text x="410" y="112" fill="#C81E2B">A</text>
            <text x="410" y="238" fill="#C81E2B">B</text>
          </g>
          <motion.g
            animate={reduceMotion ? {} : { x: (pointer.x - 58) * 0.16, y: (pointer.y - 44) * 0.14 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          >
            <circle cx="279.5" cy="178" r="10" fill="none" stroke="#fff" strokeWidth="1" strokeDasharray="2 3" />
            <path d="M279.5 150V206M251 178H308" stroke="#fff" strokeWidth="1" opacity=".8" />
          </motion.g>
        </svg>

        <motion.div
          initial={false}
          style={{ left: '58%', top: '44%' }}
          className="pointer-events-none absolute -ml-3.5 -mt-3.5 h-7 w-7 rounded-full border border-white/85 bg-[#C81E2B]/35"
          animate={reduceMotion ? { x: 0, y: 0 } : { x: reticleDeltaX, y: reticleDeltaY }}
          transition={reduceMotion ? { duration: 0.01 } : { duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
        >
          <Crosshair className="h-full w-full p-1.5 text-white" strokeWidth={1.5} />
        </motion.div>

        <motion.div
          className="pointer-events-none absolute right-2 top-0 sm:right-3 sm:top-[12%] rounded-lg border border-white/15 bg-[#14161A]/95 px-3 py-1.5"
          animate={reduceMotion ? {} : { y: offset }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="text-[11px] text-white/65">Tolerance</div>
          <div className="mt-0.5 font-mono text-xs sm:text-sm font-semibold text-white tabular-nums">
            ± {tolerance} mm
          </div>
        </motion.div>

        <motion.div
          className="pointer-events-none absolute bottom-1 left-2 sm:bottom-3 sm:left-3 flex items-center gap-2 rounded-lg border border-white/15 bg-[#14161A]/95 px-3 py-1.5"
          animate={reduceMotion ? {} : { x: (pointer.x - 58) * 0.16 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        >
          <MoveUpRight className="h-3.5 w-3.5 text-[#C81E2B]" strokeWidth={1.5} />
          <div>
            <div className="text-[11px] text-white/65">Datum offset</div>
            <div className="font-mono text-xs font-medium text-white tabular-nums">
              X {pointer.x.toFixed(0)} / Y {pointer.y.toFixed(0)}
            </div>
          </div>
        </motion.div>
      </div>

      <div className="relative z-10 mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs text-white/65">
        <span>Drag crosshair to inspect tolerance</span>
        <span className="font-mono text-[11px] text-white/75">ASME Y14.5-2018</span>
      </div>
    </div>
  );
}
