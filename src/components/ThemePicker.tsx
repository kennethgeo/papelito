"use client";

import type { ReactNode } from "react";
import type { ThemeKey } from "@/types";
import { availableThemeKeys, THEME_CONFIG } from "@/lib/theme";
import "@/app/themes-tokens.css";
import "@/app/themes-app.css";
import { ThemeMiniPreview } from "./themes";

interface ThemePickerProps {
  value: ThemeKey;
  onChange: (theme: ThemeKey) => void;
  legend: string;
  labelMode?: "short" | "full";
  extraThemesEnabled?: boolean;
  disabled?: boolean;
  help?: ReactNode;
}

export function ThemePicker({
  value,
  onChange,
  legend,
  labelMode = "full",
  extraThemesEnabled = false,
  disabled = false,
  help,
}: ThemePickerProps) {
  const keys = availableThemeKeys(extraThemesEnabled);
  return (
    <fieldset className={`theme-picker${labelMode === "full" ? " theme-picker--full" : " theme-picker--compact"}`}>
      <legend>{legend}</legend>
      <div className="theme-picker-grid">
        {keys.map((key) => {
          const meta = THEME_CONFIG[key];
          return (
            <button
              key={key}
              type="button"
              aria-pressed={value === key}
              disabled={disabled}
              data-theme-option={key}
              className={`theme-choice theme-choice--rich occasion-${key} theme-variant-0`}
              onClick={() => onChange(key)}
            >
              <span className="theme-mini" aria-hidden="true">
                <ThemeMiniPreview theme={key} variant={0} />
              </span>
              <span className="theme-choice-text">
                {labelMode === "full" ? meta.label : meta.shortLabel}
              </span>
            </button>
          );
        })}
      </div>
      {help && <p className="field-help">{help}</p>}
    </fieldset>
  );
}
