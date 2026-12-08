import type { Thresholds } from "../../../config/types";

/** Character class for valid hex color characters (`#` and `0-9A-Fa-f`). */
export const HEX_CHAR = "[#0-9A-Fa-f]";

/**
 * Foreground theme color token names recognized by Pi's theme system.
 * Pi only exports the `ThemeColor` type, not a runtime list, so this is
 * mirrored from THEME_TOKENS (foreground slots) in pi's
 * packages/coding-agent/src/modes/interactive/theme/theme-tokens.ts.
 */
export const THEME_COLOR_NAMES: readonly string[] = [
  "accent",
  "border",
  "borderAccent",
  "borderMuted",
  "success",
  "error",
  "warning",
  "muted",
  "dim",
  "text",
  "thinkingText",
  "scrollbarTrack",
  "scrollbarThumb",
  "searchMatchText",
  "userMessageText",
  "customMessageText",
  "customMessageLabel",
  "toolTitle",
  "toolOutput",
  "mdHeading",
  "mdLink",
  "mdLinkUrl",
  "mdCode",
  "mdCodeBlock",
  "mdCodeBlockBorder",
  "mdQuote",
  "mdQuoteBorder",
  "mdHr",
  "mdListBullet",
  "toolDiffAdded",
  "toolDiffRemoved",
  "toolDiffContext",
  "syntaxComment",
  "syntaxKeyword",
  "syntaxFunction",
  "syntaxVariable",
  "syntaxString",
  "syntaxNumber",
  "syntaxType",
  "syntaxOperator",
  "syntaxPunctuation",
  "thinkingOff",
  "thinkingMinimal",
  "thinkingLow",
  "thinkingMedium",
  "thinkingHigh",
  "thinkingXhigh",
  "thinkingMax",
  "bashMode",
];

/**
 * Validates that a string is a valid 24-bit truecolor hex string.
 */
export function isValidHex(s: string): boolean {
  return new RegExp(`^#${HEX_CHAR}{6}$`).test(s);
}

/**
 * Validates that a string is a recognized foreground theme color name.
 */
export function isValidTheme(s: string): boolean {
  return THEME_COLOR_NAMES.includes(s);
}

/**
 * Validates a color config value: hex (`#RRGGBB`) or theme color name.
 */
export function isColorValue(s: string): boolean {
  return isValidHex(s) || isValidTheme(s);
}

/**
 * Validates that TPS thresholds are in strict ascending order:
 * slow < medium < fast < blazing.
 */
export function isAscendingThresholds(thresholds: Thresholds): boolean {
  return (
    thresholds.slow < thresholds.medium &&
    thresholds.medium < thresholds.fast &&
    thresholds.fast < thresholds.blazing
  );
}

/**
 * Returns errors if thresholds are not in ascending order.
 */
export function validateAscending(thresholds: Thresholds): string[] {
  if (isAscendingThresholds(thresholds)) return [];
  return [
    "- TPS thresholds must be in ascending order.",
    `  Found: ${thresholds.slow} < ${thresholds.medium} < ${thresholds.fast} < ${thresholds.blazing}.`,
  ];
}
