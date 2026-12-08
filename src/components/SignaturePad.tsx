import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Eraser, PenTool, RotateCcw } from 'lucide-react';

interface Point {
  x: number;
  y: number;
}

interface Stroke {
  color: string;
  points: Point[];
}

interface SignaturePadProps {
  value: string;
  onChange: (dataUrl: string) => void;
  hasError?: boolean;
}

const INK_OPTIONS = [
  { id: 'ink-black', label: 'Preta', color: '#1C1917' },
  { id: 'ink-blue', label: 'Azul', color: '#1E3A8A' },
] as const;

export const SignaturePad: React.FC<SignaturePadProps> = ({ value, onChange, hasError }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<Stroke[]>([]);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const isDrawingRef = useRef(false);

  const [inkColor, setInkColor] = useState<string>('#1C1917');
  const [strokeCount, setStrokeCount] = useState<number>(0);

  // Sync external reset (e.g., when form is cleared)
  useEffect(() => {
    if (!value && strokesRef.current.length > 0) {
      strokesRef.current = [];
      activeStrokeRef.current = null;
      setStrokeCount(0);
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
      }
    }
  }, [value]);

  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const cssWidth = canvas.width / dpr;
    const cssHeight = canvas.height / dpr;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssWidth, cssHeight);

    const allStrokes = activeStrokeRef.current
      ? [...strokesRef.current, activeStrokeRef.current]
      : strokesRef.current;

    for (const stroke of allStrokes) {
      if (stroke.points.length === 0) continue;
      ctx.strokeStyle = stroke.color;
      ctx.fillStyle = stroke.color;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (stroke.points.length === 1) {
        ctx.beginPath();
        ctx.arc(stroke.points[0].x, stroke.points[0].y, 1.3, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }

      ctx.beginPath();
      ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
      for (let i = 1; i < stroke.points.length - 1; i++) {
        const midX = (stroke.points[i].x + stroke.points[i + 1].x) / 2;
        const midY = (stroke.points[i].y + stroke.points[i + 1].y) / 2;
        ctx.quadraticCurveTo(stroke.points[i].x, stroke.points[i].y, midX, midY);
      }
      const last = stroke.points[stroke.points.length - 1];
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
    }
    ctx.restore();
  }, []);

  const exportPngDataUrl = useCallback(() => {
    if (strokesRef.current.length === 0) {
      onChange('');
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Composite onto a crisp white background so PNGs saved in Google Drive are always legible
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = canvas.width;
    exportCanvas.height = canvas.height;
    const eCtx = exportCanvas.getContext('2d');
    if (!eCtx) return;

    eCtx.fillStyle = '#FFFFFF';
    eCtx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
    eCtx.drawImage(canvas, 0, 0);
    onChange(exportCanvas.toDataURL('image/png'));
  }, [onChange]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width === 0) return;
      const dpr = window.devicePixelRatio || 1;
      const targetHeight = 200;
      canvas.width = Math.floor(rect.width * dpr);
      canvas.height = Math.floor(targetHeight * dpr);
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${targetHeight}px`;
      redrawCanvas();
    };

    resize();
    const observer = new ResizeObserver(() => resize());
    observer.observe(container);
    return () => observer.disconnect();
  }, [redrawCanvas]);

  const getRelativePoint = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(rect.width, e.clientX - rect.left)),
      y: Math.max(0, Math.min(rect.height, e.clientY - rect.top)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    activeStrokeRef.current = {
      color: inkColor,
      points: [getRelativePoint(e)],
    };
    redrawCanvas();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    const pt = getRelativePoint(e);
    const pts = activeStrokeRef.current.points;
    const prev = pts[pts.length - 1];
    if (prev && Math.hypot(pt.x - prev.x, pt.y - prev.y) < 1.5) return;
    pts.push(pt);
    redrawCanvas();
  };

  const finishStroke = () => {
    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    isDrawingRef.current = false;
    strokesRef.current = [...strokesRef.current, activeStrokeRef.current];
    activeStrokeRef.current = null;
    setStrokeCount(strokesRef.current.length);
    redrawCanvas();
    exportPngDataUrl();
  };

  const handleUndo = () => {
    if (strokesRef.current.length === 0) return;
    strokesRef.current = strokesRef.current.slice(0, -1);
    setStrokeCount(strokesRef.current.length);
    redrawCanvas();
    exportPngDataUrl();
  };

  const handleClear = () => {
    strokesRef.current = [];
    activeStrokeRef.current = null;
    setStrokeCount(0);
    redrawCanvas();
    onChange('');
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-stone-600">
          <PenTool className="w-3.5 h-3.5 text-[#14532D]" aria-hidden="true" />
          <span>Desenhe sua assinatura com o dedo, caneta ou mouse no quadro abaixo</span>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-stone-100 rounded-lg border border-stone-200">
            {INK_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setInkColor(opt.color)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  inkColor === opt.color
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full inline-block"
                  style={{ backgroundColor: opt.color }}
                  aria-hidden="true"
                />
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleUndo}
            disabled={strokeCount === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-stone-700 bg-white border border-stone-300 rounded-lg hover:bg-stone-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Desfazer
          </button>

          <button
            type="button"
            onClick={handleClear}
            disabled={strokeCount === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-stone-700 bg-white border border-stone-300 rounded-lg hover:bg-stone-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
          >
            <Eraser className="w-3.5 h-3.5" aria-hidden="true" />
            Limpar
          </button>
        </div>
      </div>

      <div
        ref={containerRef}
        className={`relative w-full h-[200px] bg-white rounded-xl border transition-colors overflow-hidden ${
          hasError
            ? 'border-red-500 ring-2 ring-red-500/15'
            : strokeCount > 0
            ? 'border-[#14532D]/40'
            : 'border-stone-300'
        }`}
      >
        {/* Signature guide baseline */}
        <div
          className="pointer-events-none absolute inset-x-8 bottom-10 border-b border-dashed border-stone-300 flex items-end justify-between pb-1"
          aria-hidden="true"
        >
          <span className="text-[11px] font-serif italic text-stone-400">Assinatura do responsável legal</span>
        </div>

        {strokeCount === 0 && (
          <div
            className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-stone-400 select-none"
            aria-hidden="true"
          >
            Toque ou arraste aqui para assinar
          </div>
        )}

        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          className="relative z-10 block w-full h-full cursor-crosshair touch-none"
          aria-label="Quadro para desenho da assinatura do responsável legal"
        />
      </div>

      <div className="flex items-center justify-between text-xs text-stone-500">
        <span>
          {strokeCount > 0
            ? 'Assinatura capturada em imagem PNG para arquivamento junto ao termo.'
            : 'A assinatura desenhada é obrigatória para validade do documento.'}
        </span>
        <span className="font-mono tabular-nums">{strokeCount} {strokeCount === 1 ? 'traço' : 'traços'}</span>
      </div>
    </div>
  );
};
