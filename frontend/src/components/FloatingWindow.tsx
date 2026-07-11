import { useRef, useCallback, useEffect, useMemo, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { PanelRight, X } from "lucide-react";

interface Geom {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Props {
  geom: Geom;
  onChange: (g: Geom) => void;
  onDock: () => void;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}

const MIN_W = 320;
const MIN_H = 240;
const VIEWPORT_MARGIN = 12;

function getViewportBounds() {
  const viewportWidth = window.innerWidth || MIN_W + VIEWPORT_MARGIN * 2;
  const viewportHeight = window.innerHeight || MIN_H + VIEWPORT_MARGIN * 2;
  const availableWidth = Math.max(1, viewportWidth - VIEWPORT_MARGIN * 2);
  const availableHeight = Math.max(1, viewportHeight - VIEWPORT_MARGIN * 2);

  return {
    availableWidth,
    availableHeight,
    minWidth: Math.min(MIN_W, availableWidth),
    minHeight: Math.min(MIN_H, availableHeight),
  };
}

function clampNumber(value: number, min: number, max: number) {
  const finiteValue = Number.isFinite(value) ? value : min;
  return Math.min(Math.max(finiteValue, min), max);
}

function areGeometriesEqual(first: Geom, second: Geom) {
  return (
    first.x === second.x &&
    first.y === second.y &&
    first.w === second.w &&
    first.h === second.h
  );
}

function clampGeom(geom: Geom): Geom {
  const { availableWidth, availableHeight, minWidth, minHeight } = getViewportBounds();
  const width = clampNumber(geom.w, minWidth, availableWidth);
  const height = clampNumber(geom.h, minHeight, availableHeight);
  const maxX = VIEWPORT_MARGIN + availableWidth - width;
  const maxY = VIEWPORT_MARGIN + availableHeight - height;

  return {
    x: clampNumber(geom.x, VIEWPORT_MARGIN, maxX),
    y: clampNumber(geom.y, VIEWPORT_MARGIN, maxY),
    w: width,
    h: height,
  };
}

export function FloatingWindow({ geom, onChange, onDock, onClose, title = "AI Tools", children }: Props) {
  const { t } = useTranslation();
  const dragOrigin = useRef<{ sx: number; sy: number; gx: number; gy: number } | null>(null);
  const resizeOrigin = useRef<{ sx: number; sy: number; gw: number; gh: number } | null>(null);
  const constrainedGeom = useMemo(() => clampGeom(geom), [geom]);

  useEffect(() => {
    if (!areGeometriesEqual(geom, constrainedGeom)) {
      onChange(constrainedGeom);
    }
  }, [constrainedGeom, geom, onChange]);

  useEffect(() => {
    const handleResize = () => {
      const nextGeom = clampGeom(geom);
      if (!areGeometriesEqual(geom, nextGeom)) {
        onChange(nextGeom);
      }
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [geom, onChange]);

  const onDragStart = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault();
      const el = e.currentTarget as HTMLElement;
      el.setPointerCapture?.(e.pointerId);
      dragOrigin.current = { sx: e.clientX, sy: e.clientY, gx: constrainedGeom.x, gy: constrainedGeom.y };

      const onMove = (ev: PointerEvent) => {
        if (!dragOrigin.current) return;
        const dx = ev.clientX - dragOrigin.current.sx;
        const dy = ev.clientY - dragOrigin.current.sy;
        onChange(
          clampGeom({
            ...constrainedGeom,
            x: dragOrigin.current.gx + dx,
            y: dragOrigin.current.gy + dy,
          }),
        );
      };

      const onUp = () => {
        dragOrigin.current = null;
        el.removeEventListener("pointermove", onMove);
        el.removeEventListener("pointerup", onUp);
      };

      el.addEventListener("pointermove", onMove);
      el.addEventListener("pointerup", onUp);
    },
    [constrainedGeom, onChange],
  );

  const onResizeStart = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const el = e.currentTarget as HTMLElement;
      el.setPointerCapture?.(e.pointerId);
      resizeOrigin.current = { sx: e.clientX, sy: e.clientY, gw: constrainedGeom.w, gh: constrainedGeom.h };

      const onMove = (ev: PointerEvent) => {
        if (!resizeOrigin.current) return;
        const dw = ev.clientX - resizeOrigin.current.sx;
        const dh = ev.clientY - resizeOrigin.current.sy;
        onChange(
          clampGeom({
            ...constrainedGeom,
            w: resizeOrigin.current.gw + dw,
            h: resizeOrigin.current.gh + dh,
          }),
        );
      };

      const onUp = () => {
        resizeOrigin.current = null;
        el.removeEventListener("pointermove", onMove);
        el.removeEventListener("pointerup", onUp);
      };

      el.addEventListener("pointermove", onMove);
      el.addEventListener("pointerup", onUp);
    },
    [constrainedGeom, onChange],
  );

  return (
    <div
      className="fixed z-50 flex flex-col overflow-hidden rounded-lg border border-panel-border shadow-2xl"
      role="dialog"
      aria-label={title}
      style={{
        left: constrainedGeom.x,
        top: constrainedGeom.y,
        width: constrainedGeom.w,
        height: constrainedGeom.h,
        background: "rgb(var(--panel-bg))",
      }}
    >
      {/* Drag header */}
      <div
        className="flex shrink-0 cursor-grab items-center justify-between border-b border-panel-border bg-panel-header px-3 py-1.5 active:cursor-grabbing"
        onPointerDown={onDragStart}
      >
        <span className="text-xs font-medium text-panel-muted">{title}</span>
        <div className="flex items-center gap-1">
          <button
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onDock}
            title={t("capture.dockPanel")}
            className="rounded p-1 text-panel-muted hover:bg-panel-border hover:text-panel-text"
          >
            <PanelRight className="h-3.5 w-3.5" />
          </button>
          <button
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onClose}
            title={t("common.close")}
            className="rounded p-1 text-panel-muted hover:bg-panel-error/20 hover:text-panel-error"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden">{children}</div>

      {/* Resize grip */}
      <div
        className="absolute bottom-0 right-0 h-4 w-4 cursor-se-resize"
        onPointerDown={onResizeStart}
        aria-label={t("capture.resizeAiPanel")}
        role="separator"
      >
        <svg
          className="h-full w-full text-panel-muted/40"
          viewBox="0 0 16 16"
          fill="currentColor"
        >
          <circle cx="12" cy="12" r="1.5" />
          <circle cx="8" cy="12" r="1.5" />
          <circle cx="12" cy="8" r="1.5" />
        </svg>
      </div>
    </div>
  );
}
