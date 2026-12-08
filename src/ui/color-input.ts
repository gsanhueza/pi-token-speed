import { Input, visibleWidth } from "@earendil-works/pi-tui";
import type { Theme, ThemeColor } from "@earendil-works/pi-coding-agent";
import { isValidHex, isValidTheme } from "../settings/items/tiers/validation";

/**
 * Single-line input that live-previews color values: the moment the typed
 * value forms a valid `#RRGGBB` hex string or a theme color name, the text
 * is rendered in that color — no Enter required.
 */
export class ColorInput extends Input {
  private readonly promptText: string;
  /** Active theme for live preview of theme color names (optional). */
  private readonly theme?: Theme;

  constructor(options?: { prompt?: string; theme?: Theme }) {
    super(options);
    // Kept locally because `Input`'s `prompt` field is private and the
    // rendered-line splicing below needs its plain-text extent. Note:
    // the prompt must be a plain (escape-free) string for this to work.
    this.promptText = options?.prompt ?? "> ";
    this.theme = options?.theme;
  }

  /**
   * Returns true when `data` consists solely of characters valid for a
   * color input (`#` and alphanumerics, for hex and theme color names),
   * rejecting control sequences and other printable characters.
   */
  protected isColorCharacterInsert(data: string): boolean {
    if (data.startsWith("\x1b")) return false;
    if (
      [...data].some((ch) => {
        const code = ch.charCodeAt(0);
        return code < 32 || code === 0x7f || (code >= 0x80 && code <= 0x9f);
      })
    )
      return false;
    return /^[#0-9A-Za-z]+$/.test(data);
  }

  /**
   * Override to restrict input to valid color characters (`#` and
   * `0-9A-Za-z`, covering both hex strings and theme color names).
   * Navigation, deletion, undo, paste, and other editor commands pass
   * through (the parent class handles keybindings before rejecting
   * stray control characters).
   */
  override handleInput(data: string): void {
    if (data.startsWith("\x1b")) {
      super.handleInput(data);
      return;
    }
    if (
      [...data].some((ch) => {
        const code = ch.charCodeAt(0);
        return code < 32 || code === 0x7f || (code >= 0x80 && code <= 0x9f);
      })
    ) {
      super.handleInput(data);
      return;
    }
    if (!this.isColorCharacterInsert(data)) return;
    super.handleInput(data);
  }

  /**
   * Returns true when the value is a complete, paintable color (valid hex,
   * or a theme color name with a theme available for resolution).
   *
   * @param value The current input value.
   * @returns Whether live preview can paint the value.
   */
  private isPaintable(value: string): boolean {
    if (isValidHex(value)) return true;
    return this.theme !== undefined && isValidTheme(value);
  }

  /**
   * Renders the input with live color preview: when the value forms a
   * valid hex string or theme color name, the text is rendered in that
   * color.
   *
   * @param width The available terminal width.
   * @returns An array of rendered text lines.
   */
  override render(width: number): string[] {
    const lines = super.render(width);
    const value = this.getValue();
    if (!this.isPaintable(value)) return lines;

    // Skip colorization when the value is horizontally scrolled/clipped —
    // splicing escapes into a scrolled render would misalign the escapes
    // (equivalent to pi-tui's private `renderedStartColumn === 0` check,
    // without touching private state).
    if (visibleWidth(this.promptText) + value.length > width) return lines;

    const line = lines[0];

    // The line is `prompt + textWithCursor + padding`, where the padding is
    // a trailing run of spaces. The value region itself never ends with a
    // raw space (a cursor parked at the end is wrapped in `\x1b[27m`), so
    // scanning back over spaces reliably finds the end of the text region.
    let textEnd = line.length;
    while (textEnd > this.promptText.length && line[textEnd - 1] === " ") {
      textEnd--;
    }

    // Wrap the whole text region (including the cursor) in the color: hex
    // uses raw truecolor escapes; theme names are resolved by the theme,
    // which appends its own reset escape.
    const region = line.slice(this.promptText.length, textEnd);
    const colored = isValidHex(value)
      ? `\x1b[38;2;${parseInt(value.slice(1, 3), 16)};${parseInt(value.slice(3, 5), 16)};${parseInt(value.slice(5, 7), 16)}m${region}\x1b[0m`
      : this.theme!.fg(value as ThemeColor, region);

    return [
      line.slice(0, this.promptText.length) + colored + line.slice(textEnd),
    ];
  }
}
