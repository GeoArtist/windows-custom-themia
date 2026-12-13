import React, { useEffect, useRef, useState } from "react";
import { clampNumber } from "../../domain/constants";

export { ColorField } from "./ColorPicker";

export const Toggle: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  onLabel?: string;
  offLabel?: string;
}> = ({ checked, onChange, onLabel = "Włączone", offLabel = "Wyłączone" }) => (
  <button type="button" className="st-toggle-wrap" onClick={() => onChange(!checked)}>
    <span className="st-toggle-text">{checked ? onLabel : offLabel}</span>
    <span className={`st-toggle ${checked ? "st-toggle--on" : ""}`}>
      <span className="st-toggle__knob" />
    </span>
  </button>
);

export const Stepper: React.FC<{
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (next: number) => void;
}> = ({ value, min, max, step = 1, unit = "", onChange }) => {
  const [draft, setDraft] = useState(() => String(value));
  const focusedRef = useRef(false);

  useEffect(() => {
    if (!focusedRef.current) {
      setDraft(String(value));
    }
  }, [value]);

  const commitDraft = () => {
    const trimmed = draft.trim();
    if (trimmed === "" || trimmed === "-") {
      setDraft(String(value));
      return;
    }
    const parsed = Number(trimmed);
    if (Number.isFinite(parsed)) {
      const clamped = clampNumber(Math.round(parsed), min, max);
      setDraft(String(clamped));
      if (clamped !== value) onChange(clamped);
    } else {
      setDraft(String(value));
    }
  };

  return (
    <div className="st-stepper">
      <button
        type="button"
        className="st-stepper__btn"
        onClick={() => {
          const next = clampNumber(value - step, min, max);
          setDraft(String(next));
          onChange(next);
        }}
      >
        −
      </button>
      <input
        type="text"
        inputMode="numeric"
        className="st-stepper__input"
        value={draft}
        onFocus={(e) => {
          focusedRef.current = true;
          e.currentTarget.select();
        }}
        onBlur={() => {
          focusedRef.current = false;
          commitDraft();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            commitDraft();
            e.currentTarget.blur();
          } else if (e.key === "Escape") {
            setDraft(String(value));
            e.currentTarget.blur();
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            const next = clampNumber(value + step, min, max);
            setDraft(String(next));
            onChange(next);
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            const next = clampNumber(value - step, min, max);
            setDraft(String(next));
            onChange(next);
          }
        }}
        onChange={(e) => {
          const raw = e.target.value;
          const allowed = min < 0 ? /^-?\d*$/ : /^\d*$/;
          if (!allowed.test(raw)) return;
          setDraft(raw);
          if (raw !== "" && raw !== "-") {
            const n = Number(raw);
            if (Number.isFinite(n) && n >= min && n <= max) {
              onChange(n);
            }
          }
        }}
      />
      {unit && <span className="st-stepper__unit">{unit}</span>}
      <button
        type="button"
        className="st-stepper__btn"
        onClick={() => {
          const next = clampNumber(value + step, min, max);
          setDraft(String(next));
          onChange(next);
        }}
      >
        +
      </button>
    </div>
  );
};

export const SettingRow: React.FC<{
  title: string;
  description?: string;
  children: React.ReactNode;
}> = ({ title, description, children }) => (
  <div className="st-row">
    <div className="st-row__info">
      <div className="st-row__title">{title}</div>
      {description && <div className="st-row__desc">{description}</div>}
    </div>
    <div className="st-row__control">{children}</div>
  </div>
);
