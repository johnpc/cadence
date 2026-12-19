import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { attachLockScreenHandoff, HANDOFF_DELAY_MS } from './lockScreenHandoff';
import { startedEngine, track } from '../../../test/engineHarness';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** A started engine playing one track, with a controllable "hidden" flag. */
function rig(opts: { enabled?: boolean } = {}) {
  const h = startedEngine();
  const env = { hidden: false, enabled: opts.enabled ?? true };
  const off = attachLockScreenHandoff(h.engine, {
    hidden: () => env.hidden,
    enabled: () => env.enabled,
  });
  h.engine.playQueue([track('a'), track('b')], 0);
  const hide = () => {
    env.hidden = true;
    document.dispatchEvent(new Event('visibilitychange'));
  };
  const show = () => {
    env.hidden = false;
    document.dispatchEvent(new Event('visibilitychange'));
  };
  return { ...h, env, off, hide, show };
}

describe('attachLockScreenHandoff', () => {
  it('releases the element once paused AND hidden for the delay', () => {
    const r = rig();
    r.audio.tick(42);
    r.hide();
    vi.advanceTimersByTime(HANDOFF_DELAY_MS + 10);
    expect(r.engine.state.get().health).toBe('ok'); // still playing: nothing to hand off
    r.engine.pause();
    vi.advanceTimersByTime(HANDOFF_DELAY_MS - 10);
    expect(r.engine.state.get().health).toBe('ok');
    vi.advanceTimersByTime(20);
    expect(r.engine.state.get().health).toBe('released');
    expect(r.audio.src).toBe('');
    expect(r.engine.progress.get().position).toBe(42); // the place survives
    r.off();
  });

  it('a quick resume, or coming back to the foreground, cancels the handoff', () => {
    const r = rig();
    r.hide();
    r.engine.pause();
    vi.advanceTimersByTime(HANDOFF_DELAY_MS / 2);
    r.engine.play();
    vi.advanceTimersByTime(HANDOFF_DELAY_MS);
    expect(r.engine.state.get().health).toBe('ok');

    r.engine.pause();
    vi.advanceTimersByTime(HANDOFF_DELAY_MS / 2);
    r.show();
    vi.advanceTimersByTime(HANDOFF_DELAY_MS);
    expect(r.engine.state.get().health).toBe('ok');
    r.off();
  });

  it('never fires in the foreground, when switched off, or after detach', () => {
    const r = rig();
    r.engine.pause();
    vi.advanceTimersByTime(HANDOFF_DELAY_MS * 2);
    expect(r.engine.state.get().health).toBe('ok');

    r.env.enabled = false;
    r.hide();
    vi.advanceTimersByTime(HANDOFF_DELAY_MS * 2);
    expect(r.engine.state.get().health).toBe('ok');

    r.env.enabled = true;
    r.off();
    r.show();
    r.hide();
    vi.advanceTimersByTime(HANDOFF_DELAY_MS * 2);
    expect(r.engine.state.get().health).toBe('ok');
  });
});
