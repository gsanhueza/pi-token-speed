import type { Theme, ThemeColor } from "@earendil-works/pi-coding-agent";
import { isValidHex, isValidTheme } from "../settings/items/tiers/validation";

/**
 * Applies a hex color to text using 24-bit truecolor ANSI escape codes.
 *
 * @param text The text to colorize.
 * @param hex The hex color string, e.g. "#abcdef".
 * @returns The colored text, or the original text if hex is invalid.
 */
export function truecolor(text: string, hex: string): string {
  if (!isValidHex(hex)) return text;

  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);

  return `\x1b[38;2;${r};${g};${b}m${text}\x1b[0m`;
}

/**
 * Colorizes text with a config color value: hex uses truecolor escapes,
 * a theme color name resolves against the given theme. Falls back to the
 * hex/truecolor path when no theme is available (theme names stay plain).
 *
 * @param text The text to colorize.
 * @param color Hex (`#RRGGBB`) or a theme color name.
 * @param theme The active theme, when available.
 * @returns The colored text, or the original text if color is invalid.
 */
export function paint(text: string, color: string, theme?: Theme): string {
  if (isValidHex(color)) return truecolor(text, color);
  if (theme && isValidTheme(color)) return theme.fg(color as ThemeColor, text);
  return text;
}
