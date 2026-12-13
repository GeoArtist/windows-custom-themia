import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Pipette } from "lucide-react";
import {
  hexToRgb,
  hsvToRgb,
  normalizeHexInput,
  QUICK_COLOR_SWATCHES,
  rgbToHex,
  rgbToHsv,
} from "../../domain/color";
import { clampNumber } from "../../domain/constants";
import { tauriBackend } from "../../services/backend";

export const ColorField: React.FC<{
  value: string;
  onChange: (hex: string) => void;
  onReset?: () => void;
}> = ({ value, onChange, onReset }) => {
  const [open, setOpen] = useState(false);
  const [picking, setPicking] = useState(false);
  const [previewHex, setPreviewHex] = useState<string | null>(null);
  const [hexDraft, setHexDraft] = useState(value);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const [hsv, setHsv] = useState(() => {
    const rgb = hexToRgb(value);
    return rgbToHsv(rgb.r, rgb.g, rgb.b);
  });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const svBoxRef = useRef<HTMLDivElement>(null);
  const hueBarRef = useRef<HTMLDivElement>(null);
  const hexFocusedRef = useRef(false);
  const draggingRef = useRef(false);

  const activeHex = picking && previewHex ? previewHex : value;
  const activeRgb = hexToRgb(activeHex);

  useEffect(() => {
    if (!hexFocusedRef.current) {
      setHexDraft(activeHex);
    }
    if (!draggingRef.current) {
      const rgb = hexToRgb(activeHex);
      const next = rgbToHsv(rgb.r, rgb.g, rgb.b);
      setHsv((prev) => ({
        h: next.s === 0 ? prev.h : next.h,
        s: next.s,
        v: next.v,
      }));
    }
  }, [activeHex]);

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const popW = 264;
    const popH = 310;
    let left = rect.right - popW;
    if (left < 10) left = 10;
    if (left + popW > window.innerWidth - 10) {
      left = Math.max(10, window.innerWidth - popW - 10);
    }
    let top = rect.bottom + 8;
    if (top + popH > window.innerHeight - 10) {
      top = Math.max(10, rect.top - popH - 8);
    }
    setPos({ top, left });
  }, [open]);

  useEffect(() => {
    if (!open || picking) return;
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (popoverRef.current?.contains(target) || triggerRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onMouseDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, picking]);

  useEffect(() => {
    if (!picking) return;
    const unlistenPromise = tauriBackend.listen<string | null>("eyedropper-preview", (payload) => {
      setPreviewHex(payload);
    });
    return () => {
      unlistenPromise.then((fn) => fn()).catch(() => {});
    };
  }, [picking]);

  const emitHsv = (h: number, s: number, v: number) => {
    setHsv({ h, s, v });
    const rgb = hsvToRgb(h, s, v);
    const hex = rgbToHex(rgb.r, rgb.g, rgb.b);
    setHexDraft(hex);
    onChange(hex);
  };

  const startPointerTrack = (
    e: React.MouseEvent,
    apply: (clientX: number, clientY: number) => void,
  ) => {
    e.preventDefault();
    draggingRef.current = true;
    apply(e.clientX, e.clientY);

    const onMove = (ev: MouseEvent) => apply(ev.clientX, ev.clientY);
    const onUp = () => {
      draggingRef.current = false;
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const startSvDrag = (e: React.MouseEvent) => {
    const currentH = hsv.h;
    startPointerTrack(e, (clientX, clientY) => {
      const box = svBoxRef.current;
      if (!box) return;
      const r = box.getBoundingClientRect();
      emitHsv(
        currentH,
        clampNumber((clientX - r.left) / r.width, 0, 1),
        clampNumber(1 - (clientY - r.top) / r.height, 0, 1),
      );
    });
  };

  const startHueDrag = (e: React.MouseEvent) => {
    const { s, v } = hsv;
    startPointerTrack(e, (clientX) => {
      const bar = hueBarRef.current;
      if (!bar) return;
      const r = bar.getBoundingClientRect();
      emitHsv(clampNumber((clientX - r.left) / r.width, 0, 1) * 360, s, v);
    });
  };

  const handleStartEyedropper = async () => {
    if (picking) return;
    setPicking(true);
    setPreviewHex(value);
    try {
      const picked = await tauriBackend.invoke<string | null>("pick_screen_color");
      const normalized = picked ? normalizeHexInput(picked) : null;
      if (normalized) {
        setHexDraft(normalized);
        onChange(normalized);
      }
    } catch {
      // Ignore outside Tauri
    } finally {
      setPicking(false);
      setPreviewHex(null);
    }
  };

  const commitHex = () => {
    const normalized = normalizeHexInput(hexDraft);
    if (normalized) {
      setHexDraft(normalized);
      if (normalized !== value.toLowerCase()) onChange(normalized);
    } else {
      setHexDraft(value);
    }
  };

  const updateRgbChannel = (channel: "r" | "g" | "b", raw: string) => {
    if (!/^\d*$/.test(raw) || raw === "") return;
    const n = clampNumber(parseInt(raw, 10), 0, 255);
    const nextRgb = { ...activeRgb, [channel]: n };
    const hex = rgbToHex(nextRgb.r, nextRgb.g, nextRgb.b);
    setHexDraft(hex);
    onChange(hex);
  };

  const hueRgb = hsvToRgb(hsv.h, 1, 1);
  const hueBg = rgbToHex(hueRgb.r, hueRgb.g, hueRgb.b);

  return (
    <div className="st-color-row">
      {onReset && (
        <button type="button" className="st-btn st-btn--ghost" onClick={onReset}>
          Resetuj
        </button>
      )}
      <button
        ref={triggerRef}
        type="button"
        className="st-color-swatch"
        style={{ backgroundColor: activeHex }}
        title="Wybierz kolor"
        onClick={() => setOpen((prev) => !prev)}
      />

      {open &&
        createPortal(
          <div
            ref={popoverRef}
            className="cp-popover"
            style={{ top: `${pos.top}px`, left: `${pos.left}px` }}
          >
            <div
              ref={svBoxRef}
              className="cp-sv-box"
              style={{ backgroundColor: hueBg }}
              onMouseDown={startSvDrag}
            >
              <div className="cp-sv-white" />
              <div className="cp-sv-black" />
              <div
                className="cp-sv-thumb"
                style={{
                  left: `${hsv.s * 100}%`,
                  top: `${(1 - hsv.v) * 100}%`,
                }}
              />
            </div>

            <div className="cp-controls">
              <button
                type="button"
                className={`cp-pipette-btn ${picking ? "cp-pipette-btn--active" : ""}`}
                title="Pipeta — pobierz kolor z dowolnego miejsca na ekranie (LPM / Spacja zatwierdza, PPM / Esc anuluje)"
                onClick={handleStartEyedropper}
              >
                <Pipette size={15} />
              </button>

              <div className="cp-preview-dot" style={{ backgroundColor: activeHex }} />

              <div ref={hueBarRef} className="cp-hue-bar" onMouseDown={startHueDrag}>
                <div className="cp-hue-thumb" style={{ left: `${(hsv.h / 360) * 100}%` }} />
              </div>
            </div>

            {picking && (
              <div className="cp-picking-hint">
                Kliknij dowolny piksel na ekranie (PPM / Esc anuluje)
              </div>
            )}

            <div className="cp-inputs">
              <label className="cp-field cp-field--hex">
                <input
                  type="text"
                  value={picking && previewHex ? previewHex : hexDraft}
                  readOnly={picking}
                  maxLength={7}
                  onFocus={(e) => {
                    hexFocusedRef.current = true;
                    e.currentTarget.select();
                  }}
                  onBlur={() => {
                    hexFocusedRef.current = false;
                    commitHex();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      commitHex();
                      e.currentTarget.blur();
                    } else if (e.key === "Escape") {
                      setHexDraft(value);
                      e.currentTarget.blur();
                    }
                  }}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setHexDraft(raw);
                    const full = raw.startsWith("#") ? raw : `#${raw}`;
                    if (/^#[0-9a-fA-F]{6}$/.test(full)) {
                      onChange(full.toLowerCase());
                    }
                  }}
                />
                <span>HEX</span>
              </label>

              <label className="cp-field">
                <input
                  type="text"
                  inputMode="numeric"
                  value={activeRgb.r}
                  readOnly={picking}
                  onChange={(e) => updateRgbChannel("r", e.target.value)}
                />
                <span>R</span>
              </label>

              <label className="cp-field">
                <input
                  type="text"
                  inputMode="numeric"
                  value={activeRgb.g}
                  readOnly={picking}
                  onChange={(e) => updateRgbChannel("g", e.target.value)}
                />
                <span>G</span>
              </label>

              <label className="cp-field">
                <input
                  type="text"
                  inputMode="numeric"
                  value={activeRgb.b}
                  readOnly={picking}
                  onChange={(e) => updateRgbChannel("b", e.target.value)}
                />
                <span>B</span>
              </label>
            </div>

            <div className="cp-swatches">
              {QUICK_COLOR_SWATCHES.map((sw) => (
                <button
                  key={sw}
                  type="button"
                  className={`cp-swatch-dot ${
                    activeHex.toLowerCase() === sw ? "cp-swatch-dot--active" : ""
                  }`}
                  style={{ backgroundColor: sw }}
                  title={sw}
                  onClick={() => {
                    setHexDraft(sw);
                    onChange(sw);
                  }}
                />
              ))}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};
