/**
 * Testable monotonic + UTC clock abstraction for cooling-off deadlines (Task 07).
 *
 * Security invariants:
 * - Uses monotonic elapsed time when bootId matches to resist wall-clock jumps.
 * - Detects wall-clock rollback or bootId change and marks `CLOCK_UNCERTAIN`
 *   so cooldown is NEVER silently shortened.
 */

import type { CooldownState } from './paymentTypes';

export interface ClockSource {
  nowUtcMs(): number;
  monotonicMs(): number;
  bootId(): string;
}

const PROCESS_BOOT_ID = `proc-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
const PERF_AVAILABLE = typeof globalThis.performance?.now === 'function';

export const systemClock: ClockSource = {
  nowUtcMs: () => Date.now(),
  monotonicMs: () => (PERF_AVAILABLE ? globalThis.performance.now() : Date.now()),
  bootId: () => PROCESS_BOOT_ID,
};

export interface CooldownCheckResult {
  status: 'ACTIVE' | 'COMPLETE' | 'CLOCK_UNCERTAIN';
  remainingSeconds: number;
  reason: string | null;
}

export function buildCooldownState(params: {
  draftId: string;
  revision: number;
  draftHash: string;
  assessmentId: string;
  evidenceKey: string;
  durationSeconds: number;
  nowUtcMs: number;
  monotonicMs: number;
  bootId: string;
}): CooldownState {
  const safeDuration = Math.max(0, Math.trunc(params.durationSeconds));
  return {
    draftId: params.draftId,
    revision: params.revision,
    draftHash: params.draftHash,
    assessmentId: params.assessmentId,
    evidenceKey: params.evidenceKey,
    durationSeconds: safeDuration,
    startedAtUtcMs: params.nowUtcMs,
    deadlineUtcMs: params.nowUtcMs + safeDuration * 1000,
    startedMonotonicMs: params.monotonicMs,
    deadlineMonotonicMs: params.monotonicMs + safeDuration * 1000,
    bootId: params.bootId,
    completed: safeDuration === 0,
    clockUncertain: false,
  };
}

/**
 * Evaluates cooling-off state safely.
 * Returns `CLOCK_UNCERTAIN` (never early completion) on rollback or boot mismatch.
 */
export function evaluateCooldown(
  cooldown: CooldownState,
  nowUtcMs: number,
  monotonicMs: number,
  bootId: string,
): CooldownCheckResult {
  if (cooldown.completed) {
    return { status: 'COMPLETE', remainingSeconds: 0, reason: null };
  }

  // Wall-clock moved backwards relative to cooldown start -> untrusted time
  if (nowUtcMs + 2000 < cooldown.startedAtUtcMs) {
    return {
      status: 'CLOCK_UNCERTAIN',
      remainingSeconds: Math.max(
        1,
        Math.ceil((cooldown.deadlineUtcMs - cooldown.startedAtUtcMs) / 1000),
      ),
      reason: 'wall_clock_rollback_detected',
    };
  }

  // Device restarted / process boot changed -> monotonic delta unavailable; fall back conservatively to UTC
  if (bootId !== cooldown.bootId) {
    const utcRemainingMs = cooldown.deadlineUtcMs - nowUtcMs;
    if (utcRemainingMs > 0) {
      return {
        status: 'ACTIVE',
        remainingSeconds: Math.ceil(utcRemainingMs / 1000),
        reason: 'boot_changed_using_utc',
      };
    }
    return {
      status: 'CLOCK_UNCERTAIN',
      remainingSeconds: 0,
      reason: 'boot_changed_requires_review',
    };
  }

  // Same boot: check monotonic rollback and use the more conservative (larger) remaining time
  if (monotonicMs < cooldown.startedMonotonicMs) {
    return {
      status: 'CLOCK_UNCERTAIN',
      remainingSeconds: Math.max(
        1,
        Math.ceil((cooldown.deadlineUtcMs - cooldown.startedAtUtcMs) / 1000),
      ),
      reason: 'monotonic_clock_rollback_detected',
    };
  }

  const monoRemainingMs = cooldown.deadlineMonotonicMs - monotonicMs;
  const utcRemainingMs = cooldown.deadlineUtcMs - nowUtcMs;
  const effectiveRemainingMs = Math.max(monoRemainingMs, utcRemainingMs);

  if (effectiveRemainingMs <= 0) {
    return { status: 'COMPLETE', remainingSeconds: 0, reason: null };
  }
  return {
    status: 'ACTIVE',
    remainingSeconds: Math.ceil(effectiveRemainingMs / 1000),
    reason: null,
  };
}

export function formatCountdownMmSs(totalSeconds: number): string {
  const s = Math.max(0, Math.trunc(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
