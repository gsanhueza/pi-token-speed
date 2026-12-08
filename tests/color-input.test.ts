import { beforeEach, describe, expect, it } from "vitest";

import { ColorInput } from "../src/ui/color-input";
import { makeTheme } from "./mocks/theme";

/** Testable subclass that exposes the protected `isColorCharacterInsert` method. */
class TestableColorInput extends ColorInput {
  public testIsColorCharacterInsert(data: string): boolean {
    return this.isColorCharacterInsert(data);
  }
}

describe("ColorInput", () => {
  let input: TestableColorInput;

  beforeEach(() => {
    input = new TestableColorInput();
  });

  // ── isColorCharacterInsert ─────────────────────────────────────────────

  describe("isColorCharacterInsert", () => {
    it.each(["#a", "#AABBCC", "#123456", "#ff00ff", "#000000", "#FFFFFF"])(
      "accepts valid hex %s",
      (data) => {
        expect(input.testIsColorCharacterInsert(data)).toBe(true);
      },
    );

    it.each(["#", "abc", "#abc", "succ", "success", "borderAccent"])(
      "accepts hex fragments and theme name characters %s",
      (data) => {
        expect(input.testIsColorCharacterInsert(data)).toBe(true);
      },
    );

    it.each([
      "\x1b[A", // escape sequence
      "\x1b[200~", // bracketed paste
      "\n", // newline
      "\r", // carriage return
      "\t", // tab
      "\u0000", // null
      "\u007f", // delete
      "\u0080", // C1 control
      "\u009f", // C1 control
    ])("rejects control characters and escape sequences %s", (data) => {
      expect(input.testIsColorCharacterInsert(data)).toBe(false);
    });

    it.each(["!", "@", " ", "-", "_", "#ff0000;"])(
      "rejects non-color characters %s",
      (data) => {
        expect(input.testIsColorCharacterInsert(data)).toBe(false);
      },
    );

    it("accepts a mix of uppercase and lowercase hex", () => {
      expect(input.testIsColorCharacterInsert("#aAbBcC")).toBe(true);
    });
  });

  // ── handleInput character restriction ─────────────────────────────────

  describe("handleInput", () => {
    it("accepts alphanumerics and # (theme names and hex)", () => {
      for (const ch of "success#0aF") input.handleInput(ch);
      expect(input.getValue()).toBe("success#0aF");
    });

    it("rejects characters outside the color alphabet", () => {
      input.handleInput("a");
      input.handleInput("!");
      input.handleInput("-");
      expect(input.getValue()).toBe("a");
    });

    it("passes control/escape input through to the editor (no insert)", () => {
      input.setValue("abc");
      input.handleInput("\x1b[D"); // left arrow — must not insert
      expect(input.getValue()).toBe("abc");
    });

    it("allows values longer than the old 7-char hex cap (theme names)", () => {
      for (const ch of "customMessageLabel") input.handleInput(ch);
      expect(input.getValue()).toBe("customMessageLabel");
    });
  });

  // ── live preview ───────────────────────────────────────────────────────

  describe("render live preview", () => {
    it("paints the text once the value is a complete valid hex", () => {
      input.setValue("#aabbcc");
      const [line] = input.render(80);
      expect(line).toContain("\x1b[38;2;170;187;204m");
    });

    it("does not paint an incomplete hex", () => {
      input.setValue("#aabb");
      const [line] = input.render(80);
      expect(line).not.toContain("\x1b[38;2;");
    });

    it("paints a valid theme color name using the theme", () => {
      const theme = makeTheme();
      theme.fg = (_name: string, text: string) => `«${text}»`;
      const themedInput = new ColorInput({ theme });
      themedInput.setValue("success");
      const [line] = themedInput.render(80);
      expect(line).toContain("«");
      expect(line).not.toContain("success«");
    });

    it("does not paint an unknown name", () => {
      const themedInput = new ColorInput({ theme: makeTheme() });
      themedInput.setValue("bogus");
      const [line] = themedInput.render(80);
      expect(line).not.toContain("\x1b[");
    });

    it("does not paint a theme name without a theme", () => {
      const [line] = input.render(80);
      input.setValue("success");
      expect(line).not.toContain("\x1b[");
    });
  });
});
