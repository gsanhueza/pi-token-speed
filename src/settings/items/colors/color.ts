import type { TierName, TokenSpeedConfig } from "../../../config/types";
import type { ValidationCheckResult, ValidationResult } from "../../base";
import { TIERS } from "../../options";
import { TierSettingsItem } from "../tiers/base";
import { isColorValue, isValidHex } from "../tiers/validation";

export const COLOR_SLOW = "#ff4444";
export const COLOR_MEDIUM = "#ffaa00";
export const COLOR_FAST = "#00ff88";
export const COLOR_BLAZING = "#44ddff";

export class ColorItem extends TierSettingsItem {
  constructor(tier: TierName) {
    super("colors", tier);
  }

  readonly label = TIERS.find((t) => t.key === this.tier)!.label;
  readonly description = `Color (hex #RRGGBB or theme color name) for the ${this.tier} tier`;

  /**
   * Formats the current color value for the tier.
   *
   * @param config The current TokenSpeedConfig.
   * @returns The hex color string for this tier.
   */
  format(config: TokenSpeedConfig): string {
    const colors = config.colors as unknown as Record<string, string>;
    return colors[this.tier];
  }

  /**
   * Validates a raw color value (hex string or theme color name).
   *
   * @param value The raw config value to validate.
   * @returns Whether the value is valid.
   */
  validate(value: unknown): ValidationCheckResult {
    if (value === undefined) return { valid: true };
    if (typeof value !== "string" || !isColorValue(value)) {
      return { valid: false, errors: [invalidColorMessage(value)] };
    }
    return { valid: true };
  }

  /**
   * Validates and sets a color (hex or theme color name) for this tier.
   *
   * @param _config The current config (unused; validation is value-only).
   * @param value The color string to set.
   * @returns A ValidationResult with the color partial.
   */
  setConfig(_config: TokenSpeedConfig, value: string): ValidationResult {
    if (!isColorValue(value)) {
      return { valid: false, errors: [invalidColorMessage(value)] };
    }
    return {
      valid: true,
      config: {
        // Theme names are camelCase; only normalize hex.
        colors: {
          [this.tier]: isValidHex(value) ? value.toLowerCase() : value,
        },
      } as unknown as Partial<TokenSpeedConfig>,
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
