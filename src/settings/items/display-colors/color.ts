import type { DisplayColorKey, TokenSpeedConfig } from "../../../config/types";
import {
  SettingsItem,
  type ValidationCheckResult,
  type ValidationResult,
} from "../../base";
import { isColorValue, isValidHex } from "../tiers/validation";

export const DISPLAY_COLOR_LABELS: Record<DisplayColorKey, string> = {
  count: "Count",
  elapsed: "Elapsed",
  ttft: "TTFT",
};

/**
 * Settings item for a single display color (count, elapsed, ttft).
 * Accepts hex (`#RRGGBB`) or theme color names (see `tiers/validation.ts`).
 */
export class DisplayColorSettingsItem extends SettingsItem {
  readonly id: string;
  readonly label: string;
  readonly description: string;

  constructor(key: DisplayColorKey) {
    super();
    this.id = `displayColors.${key}`;
    this.label = DISPLAY_COLOR_LABELS[key];
    this.description = `Color (hex #RRGGBB or theme color name) for the ${key} part of the status bar suffix`;
  }

  /**
   * Formats the current display color value for its key.
   *
   * @param config The current TokenSpeedConfig.
   * @returns The hex color string ("" when unset).
   */
  format(config: TokenSpeedConfig): string {
    const key = this.id.split(".")[1] as DisplayColorKey;
    return config.displayColors?.[key] ?? "";
  }

  /**
   * Validates a raw display color value (hex, theme name, "" = unset).
   *
   * @param value The raw config value to validate.
   * @returns Whether the value is valid.
   */
  validate(value: unknown): ValidationCheckResult {
    if (value === "" || value === undefined) return { valid: true };
    if (typeof value !== "string" || !isColorValue(value)) {
      return { valid: false, errors: [invalidColorMessage(value)] };
    }
    return { valid: true };
  }

  /**
   * Validates and sets a display color for its key.
   *
   * @param _config The current config (unused; validation is value-only).
   * @param value The color string to set ("" to unset).
   * @returns A ValidationResult with the displayColors partial.
   */
  setConfig(_config: TokenSpeedConfig, value: string): ValidationResult {
    if (value !== "" && !isColorValue(value)) {
      return { valid: false, errors: [invalidColorMessage(value)] };
    }
    const key = this.id.split(".")[1] as DisplayColorKey;
    return {
      valid: true,
      config: {
        // Theme names are camelCase; only normalize hex.
        displayColors: {
          [key]:
            value !== "" && isValidHex(value) ? value.toLowerCase() : value,
        },
      } as Partial<TokenSpeedConfig>,
    };
  }
}

/**
 * Builds the validation error message for an invalid color value.
 *
 * @param value The raw (invalid) value.
 * @returns The error message.
 */
function invalidColorMessage(value: unknown): string {
  return `Invalid color "${String(value)}" — expected a hex color (#RRGGBB) or a theme color name (e.g. "success").`;
}
