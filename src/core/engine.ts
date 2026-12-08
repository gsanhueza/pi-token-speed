import type { SettingsProvider, TokenSpeedConfig } from "../config/types";
import {
  COUNT_STRATEGY_DEFAULT,
  type CountStrategy,
} from "../settings/items/count-strategy";
import {
  END_TPS_BEHAVIOR_DEFAULT,
  type EndTpsBehavior,
} from "../settings/items/end-tps-behavior";
import { SLIDING_WINDOW_DEFAULT } from "../settings/items/sliding-window";
import { USE_PROVIDER_TOKENS_DEFAULT } from "../settings/items/use-provider-tokens";
import { SlidingWindow } from "./sliding-window";

const TOKEN_REGEX = /\w+|[^\s\w]/g;

export class TokenSpeedEngine {
  private _isStreaming = false;
  private _isPaused = false;

  private _tokenCount = 0;
  private _startTime = 0;
  private _endTime = 0;

  private _ttftStart = 0;
  private _ttftEnd = 0;

  private _startPause = 0;
  private _pausedMs = 0;

  private _tps = 0;
  private _countedUsageOutput = 0;
  private _fallbackTokens = 0;

  private _slidingWindow: SlidingWindow;
  private _useProviderTokens = USE_PROVIDER_TOKENS_DEFAULT;
  private _countStrategy: CountStrategy = COUNT_STRATEGY_DEFAULT;
  private _endTpsBehavior: EndTpsBehavior = END_TPS_BEHAVIOR_DEFAULT;
  private _providerId: string | undefined;

  constructor(private readonly settings: SettingsProvider) {
    this._slidingWindow = new SlidingWindow(SLIDING_WINDOW_DEFAULT);
  }

  /**
   * Loads configuration.
   * Must be called after `settings.initialize()`.
   */
  initialize(): void {
    this._providerId = undefined;
    this.applyConfig(this.settings.getConfig());
  }

  /**
   * Re-applies provider-dependent configuration for the given provider.
   *
   * Resolves the effective config (base + provider override block) and
   * refreshes the engine-side fields (slidingWindow, useProviderTokens,
   * countStrategy, endTpsBehavior). A no-op when the provider is unchanged
   * or when a stream is active — mid-stream switches are picked up at the
   * next stream start instead, so the sliding window is never reset while
   * a stream is in flight.
   *
   * @param providerId The pi ProviderId (e.g. "anthropic"), or undefined
   *   when no model is active (base config applies).
   */
  applyProvider(providerId?: string): void {
    if (providerId === this._providerId || this._isStreaming) return;
    this._providerId = providerId;
    this.applyConfig(this.settings.resolveConfig(providerId));
  }

  /**
   * Applies engine-side fields from a resolved config (fresh sliding
   * window, counting strategy, provider-token usage, end-of-stream
   * behavior). Shared by `initialize` and `applyProvider`.
   */
  private applyConfig(config: TokenSpeedConfig): void {
    this._slidingWindow = new SlidingWindow(config.slidingWindow);
    this._countStrategy = config.countStrategy;
    this._useProviderTokens = config.useProviderTokens;
    this._endTpsBehavior = config.endTpsBehavior;
  }

  /**
   * Records a streaming delta.
   *
   * Uses provider-reported output-token count when available.
   * Otherwise, falls back to this extension's counter.
   *
   * Counting behavior:
   * - `direct`: Counts 1 token per delta (text, thinking, toolcall)
   * - `estimate`: Approximates tokens from delta text using word-boundary regex
   *
   * @param delta The delta string (text, thinking, or tool-call).
   * @param usageOutput Provider-reported cumulative output-token count (optional).
   */
  recordDelta(delta: string, usageOutput?: number): void {
    if (!this._isStreaming) return;
    if (this._isPaused) this.resume();

    const shouldUseProviderTokens =
      this._useProviderTokens &&
      usageOutput !== undefined &&
      usageOutput > this._countedUsageOutput;

    if (shouldUseProviderTokens) {
      // Reconcile with tokens already counted by the fallback path so the
      // first usage report snaps the total instead of stacking on top of it.
      const providerDelta =
        usageOutput - this._countedUsageOutput - this._fallbackTokens;
      this._fallbackTokens = 0;
      this._countedUsageOutput = usageOutput;
      this.recordTokens(providerDelta);
      return;
    }

    // Fallback: estimate or direct counting
    const tokens =
      this._countStrategy === "estimate" ? this.estimateTokens(delta) : 1;
    this._fallbackTokens += tokens;
    this.recordTokens(tokens);
  }

  /**
   * Snap the total to the authoritative usage so the final average is exact.
   *
   * @param tokens The authoritative token count from the message end event.
   */
  reconcileTotal(tokens: number): void {
    if (tokens > 0) this._tokenCount = tokens;
  }

  /**
   * Whether a streaming session is currently active
   */
  get isStreaming() {
    return this._isStreaming;
  }

  /**
   * Total number of tokens recorded since stream start
   */
  get tokenCount() {
    return this._tokenCount;
  }

  /**
   * Returns elapsed milliseconds since stream start (0 if not started)
   */
  get elapsedMs(): number {
    if (this._startTime === 0) return 0;
    if (this.isStreaming) return this.now() - this._startTime - this._pausedMs;
    return this._endTime - this._startTime - this._pausedMs;
  }

  /** Returns elapsed seconds since stream start (0 if not started). */
  get elapsedSeconds(): number {
    return this.elapsedMs / 1000;
  }

  /**
   * Returns the current time in milliseconds. Overridable for testing.
   */
  protected now(): number {
    return Date.now();
  }

  /**
   * Returns tokens-per-second based on a time-based sliding window while streaming.
   * When streaming has finished, behavior depends on `endTpsBehavior`:
   * - `"average"` (default): returns the overall average TPS for consistency with stats.
   * - `"last"`: returns the last sliding window measurement.
   */
  get tps(): number {
    if (this._isStreaming) return this._tps;
    if (this._endTpsBehavior === "last") return this._tps;
    return this.tpsAvg;
  }

  /**
   * Returns the overall average tokens-per-second for the entire stream.
   * Computed as total tokens / elapsed seconds. Returns 0 if no time has elapsed.
   */
  get tpsAvg(): number {
    if (this.elapsedSeconds <= 0) return 0;
    return this._tokenCount / this.elapsedSeconds;
  }

  /**
   * Returns time to first token in milliseconds
   */
  get ttft(): number {
    return Math.max(this._ttftEnd - this._ttftStart, 0);
  }

  /**
   * Starts a new streaming session.
   */
  start(): void {
    if (this._isStreaming) return;

    this._tokenCount = 0;
    this._isPaused = false;
    this._startPause = 0;
    this._isStreaming = true;
    this._startTime = this.now();
    this._endTime = this.now();
    this._slidingWindow.reset();
    this._countedUsageOutput = 0;
    this._fallbackTokens = 0;
    this._tps = 0;
    this._pausedMs = 0;
    // Note: TTFT fields are deliberately NOT reset here — nor in stop().
    // `startTTFT()` fires on user `message_start` *before* the first
    // `text_start` calls start(), so any reset here would wipe the just-
    // armed measurement. Continuations without a user message correctly
    // keep the turn's first-response TTFT.
  }

  /**
   * Records the start timestamp for TTFT measurement.
   */
  startTTFT(): void {
    this._ttftStart = this.now();
    this._ttftEnd = 0;
  }

  /**
   * Records the end timestamp for TTFT measurement.
   * Only captures once per stream (guarded by _ttftEnd), and only when a
   * measurement was actually started — streams with no user `message_start`
   * (queued follow-up continuations) never call `startTTFT()`, so `_ttftStart`
   * stays 0 and stopping would otherwise report an epoch-sized TTFT.
   */
  stopTTFT(): void {
    if (this._ttftStart === 0 || this._ttftEnd !== 0) return;
    this._ttftEnd = this.now();
  }

  /**
   * Stops streaming.
   */
  stop(): void {
    this._isStreaming = false;
    this._endTime = this.now();
    if (this._isPaused) this._pausedMs += this._endTime - this._startPause;
    this._slidingWindow.reset();
  }

  /**
   * Pauses the timer. Call before a tool call ends to exclude its execution time.
   * The next `recordDelta` will call `resume()`.
   */
  pause(): void {
    this._isPaused = true;
    this._startPause = this.now();
  }

  /**
   * Resumes the timer, updating the paused time.
   */
  private resume(): void {
    this._isPaused = false;
    this._pausedMs += this.now() - this._startPause;
  }

  /**
   * Records a batch of tokens, pushing a timestamped event for TPS calculation.
   *
   * @param tokens The number of tokens to record.
   */
  private recordTokens(tokens: number): void {
    if (!this._isStreaming || tokens <= 0) return;

    this._tokenCount += tokens;
    this._slidingWindow.record(tokens, this.now());
    this._tps = this._slidingWindow.getTps(this.now());
  }

  /**
   * Estimates tokens in a text string using a word-boundary regex.
   * Used as a fallback when the provider doesn't report token counts.
   *
   * @param text The text to estimate token count for.
   * @returns The estimated number of tokens.
   */
  private estimateTokens(text: string): number {
    if (!text) return 0;
    const matches = text.match(TOKEN_REGEX);
    return matches ? matches.length : 0;
  }
}
