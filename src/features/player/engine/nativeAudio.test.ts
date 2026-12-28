import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createNativeAudioElement,
  nativeAudioAvailable,
  type NativeAudioPlugin,
  type NativeAudioState,
} from './nativeAudio';

/** A fake plugin: records calls, lets tests push `state` events. */
function fakePlugin() {
  const calls: Array<[string, unknown]> = [];
  let state: NativeAudioState = {
    src: '',
    currentTime: 0,
    duration: 0,
    paused: true,
    ended: false,
    readyState: 0,
    rate: 1,
    volume: 1,
  };
  const listeners: Record<string, Array<(e: never) => void>> = {};
  const reply = (name: string, arg?: unknown, patch: Partial<NativeAudioState> = {}) => {
    calls.push([name, arg]);
    state = { ...state, ...patch };
    // Like the Swift side: a nil field is left out of the dictionary entirely.
    for (const k of Object.keys(state) as Array<keyof NativeAudioState>)
      if (state[k] === undefined) delete state[k];
    return Promise.resolve(state);
  };
  const plugin: NativeAudioPlugin = {
    load: (o) =>
      reply('load', o, {
        src: o.src,
        paused: !o.autoplay,
        readyState: 0,
        currentId: o.id,
        error: undefined,
      }),
    play: () => reply('play', undefined, { paused: false, ended: false }),
    pause: () => reply('pause', undefined, { paused: true }),
    seek: (o) => reply('seek', o, { currentTime: o.seconds }),
    setRate: (o) => reply('setRate', o, { rate: o.rate }),
    setVolume: (o) => reply('setVolume', o, { volume: o.volume }),
    unload: () => reply('unload', undefined, { src: '', paused: true, readyState: 0 }),
    getState: () => reply('getState'),
    setSleepTimer: (o) => reply('setSleepTimer', o, { sleepEndsAt: o.endsAt ?? undefined }),
    setQueue: (o) => {
      calls.push(['setQueue', o]);
      return Promise.resolve();
    },
    setReporting: (o) => {
      calls.push(['setReporting', o]);
      return Promise.resolve();
    },
    getEnvironment: () => Promise.resolve({ simulator: false, autoplay: false }),
    drainUnreported: () => Promise.resolve({ plays: [] }),
    addListener: ((event: string, cb: (e: never) => void) => {
      (listeners[event] ??= []).push(cb);
      return Promise.resolve({ remove: () => Promise.resolve() });
    }) as NativeAudioPlugin['addListener'],
  };
  const emit = (patch: Partial<NativeAudioState>, event: string) => {
    state = { ...state, ...patch };
    listeners.state?.forEach((cb) => (cb as (s: NativeAudioState) => void)({ ...state, event }));
  };
  const setState = (patch: Partial<NativeAudioState>) => {
    state = { ...state, ...patch };
  };
  return { plugin, calls, emit, setState, names: () => calls.map(([n]) => n) };
}

const tick = () => new Promise((r) => setTimeout(r, 0));

afterEach(() => {
  vi.restoreAllMocks();
});

describe('nativeAudioAvailable', () => {
  it('is false off the iOS app (jsdom here)', () => {
    expect(nativeAudioAvailable()).toBe(false);
  });
});

describe('createNativeAudioElement', () => {
  it('loads once with autoplay when src and play() land in the same tick', async () => {
    const f = fakePlugin();
    const el = createNativeAudioElement(f.plugin);
    el.src = 'https://jf/a';
    el.currentTime = 0;
    const played = el.play();
    await played;
    await tick();
    expect(f.calls.filter(([n]) => n === 'load')).toEqual([
      ['load', { src: 'https://jf/a', autoplay: true }],
    ]);
    expect(el.paused).toBe(false);
    expect(el.src).toBe('https://jf/a');
  });

  it('a src with no play() loads paused; removeAttribute + load() unloads', async () => {
    const f = fakePlugin();
    const el = createNativeAudioElement(f.plugin);
    el.src = 'https://jf/b';
    await tick();
    expect(f.calls.at(-1)).toEqual(['load', { src: 'https://jf/b', autoplay: false }]);
    el.removeAttribute('src');
    el.load();
    await tick();
    expect(f.names().at(-1)).toBe('unload');
    expect(el.src).toBe('');
  });

  it('re-dispatches native events under the element names and tracks state', async () => {
    const f = fakePlugin();
    const el = createNativeAudioElement(f.plugin);
    await tick();
    const seen: string[] = [];
    for (const t of ['play', 'playing', 'timeupdate', 'loadedmetadata', 'ended', 'error']) {
      el.addEventListener(t, () => seen.push(t));
    }
    f.emit({ paused: false }, 'play');
    f.emit({ readyState: 4 }, 'playing');
    f.emit({ currentTime: 12.5, duration: 200 }, 'timeupdate');
    f.emit({}, 'loadedmetadata');
    f.emit({ ended: true, paused: true }, 'ended');
    f.emit({ error: 2 }, 'error');
    expect(seen).toEqual(['play', 'playing', 'timeupdate', 'loadedmetadata', 'ended', 'error']);
    expect(el.currentTime).toBe(12.5);
    expect(el.duration).toBe(200);
    expect(el.ended).toBe(true);
    expect(el.error).toEqual({ code: 2 });
    expect(el.readyState).toBe(4);
  });

  it('when native advances on its own, the engine follows without restarting the track', async () => {
    const f = fakePlugin();
    const el = createNativeAudioElement(f.plugin);
    await tick();
    const changes: Array<[string, string | undefined]> = [];
    el.onTrackChange((src, id) => changes.push([src, id]));
    el.src = 'https://jf/a';
    void el.play();
    await tick();
    // Native moved to b while the web was suspended, and is playing it at 30 s.
    f.emit({ src: 'https://jf/b', currentId: 'b', paused: false, currentTime: 30 }, 'trackchange');
    expect(changes).toEqual([['https://jf/b', 'b']]);
    const before = f.calls.length;
    // The engine's follow-up load of the same track: no reload, no seek to 0, no second play.
    el.src = 'https://jf/b';
    el.currentTime = 0;
    await el.play();
    await tick();
    expect(f.calls.slice(before)).toEqual([]);
    expect(el.currentTime).toBe(30);
  });

  it('a new src zeroes the mirrored position and drops reports about the track being left', async () => {
    const f = fakePlugin();
    const el = createNativeAudioElement(f.plugin);
    el.src = 'https://jf/a';
    await el.play();
    await tick();
    f.emit({ paused: false, currentTime: 15.2, duration: 69 }, 'timeupdate');
    expect(el.currentTime).toBe(15.2);
    const ticks: number[] = [];
    el.addEventListener('timeupdate', () => ticks.push(el.currentTime));
    // Next: the engine points the element at b and zeroes it, in the same tick.
    el.src = 'https://jf/b';
    el.currentTime = 0;
    void el.play();
    expect(el.currentTime).toBe(0);
    expect(Number.isNaN(el.duration)).toBe(true);
    // Before native answers, its time observer still speaks for a.
    f.emit({ src: 'https://jf/a', currentTime: 15.4 }, 'timeupdate');
    expect(el.currentTime).toBe(0);
    expect(ticks).toEqual([]);
    // Zeroing ahead of the load must not seek the old track natively.
    expect(f.names()).not.toContain('seek');
    await tick(); // the load lands → native holds b
    expect(f.calls.at(-1)).toEqual(['load', { src: 'https://jf/b', autoplay: true }]);
    f.emit({ src: 'https://jf/b', currentTime: 0.3 }, 'timeupdate');
    expect(el.currentTime).toBe(0.3);
    expect(ticks).toEqual([0.3]);
  });

  it('a load superseded before native answered is not read as native advancing', async () => {
    const f = fakePlugin();
    const answers: Array<(s: NativeAudioState) => void> = [];
    const slow: NativeAudioPlugin = {
      ...f.plugin,
      load: (o) =>
        new Promise<NativeAudioState>((resolve) => {
          f.calls.push(['load', o]);
          answers.push((s) => resolve({ ...s, src: o.src, paused: !o.autoplay }));
        }),
    };
    const el = createNativeAudioElement(slow);
    const changes: string[] = [];
    el.onTrackChange((src) => changes.push(src));
    el.src = 'https://jf/a';
    await tick();
    answers.shift()?.(f.plugin as unknown as NativeAudioState); // a is held
    f.setState({ src: 'https://jf/a' });
    await tick();
    // Next, then Previous before native answered the Next.
    el.src = 'https://jf/b';
    await tick();
    el.src = 'https://jf/a';
    await tick();
    expect(
      f.calls.filter(([n]) => n === 'load').map(([, o]) => (o as { src: string }).src),
    ).toEqual(['https://jf/a', 'https://jf/b', 'https://jf/a']);
    // b's late answer and a stray report about b change nothing.
    answers.shift()?.({ ...(await f.plugin.getState()), src: 'https://jf/b' });
    f.emit({ src: 'https://jf/b', currentTime: 0.2 }, 'timeupdate');
    await tick();
    expect(changes).toEqual([]);
    expect(el.currentTime).toBe(0);
    // a's answer is the one that counts.
    answers.shift()?.({ ...(await f.plugin.getState()), src: 'https://jf/a' });
    await tick();
    expect(el.src).toBe('https://jf/a');
    expect(changes).toEqual([]);
  });

  it('resync raises the events the engine missed', async () => {
    const f = fakePlugin();
    const el = createNativeAudioElement(f.plugin);
    await tick();
    const seen: string[] = [];
    for (const t of ['play', 'pause', 'ended', 'timeupdate', 'loadedmetadata'])
      el.addEventListener(t, () => seen.push(t));
    f.setState({ src: 'https://jf/a', paused: false, readyState: 4, currentTime: 42 });
    await el.resync();
    expect(seen).toEqual(['play', 'loadedmetadata', 'timeupdate']);
    f.setState({ paused: true, ended: true });
    await el.resync();
    expect(seen.at(-2)).toBe('ended');
  });

  it('pause, seek, volume and rate go straight to native', async () => {
    const f = fakePlugin();
    const el = createNativeAudioElement(f.plugin);
    el.src = 'https://jf/a';
    await el.play();
    await tick();
    el.pause();
    el.currentTime = 77;
    el.volume = 0.5;
    el.playbackRate = 1.5;
    el.defaultPlaybackRate = 1.5;
    await tick();
    expect(f.names().slice(-5)).toEqual(['pause', 'seek', 'setVolume', 'setRate', 'setRate']);
    expect(el.paused).toBe(true);
    expect(el.currentTime).toBe(77);
    expect(el.volume).toBe(0.5);
    expect(el.playbackRate).toBe(1.5);
    expect(el.defaultPlaybackRate).toBe(1.5);
    expect(Number.isNaN(el.duration)).toBe(true); // unknown until metadata
  });

  it('covers the quiet paths: adopted track already playing, pause while paused, failed resync, play while a load is pending', async () => {
    const f = fakePlugin();
    const el = createNativeAudioElement(f.plugin);
    await tick();
    // play() while the load is still pending folds into that load.
    el.src = 'https://jf/a';
    const p = el.play();
    el.pause(); // a pause before the load lands wins: autoplay false
    await p;
    await tick();
    expect(f.calls.at(-1)).toEqual(['load', { src: 'https://jf/a', autoplay: false }]);
    // pause() while already paused is a no-op (no native call).
    const n = f.calls.length;
    el.pause();
    expect(f.calls.length).toBe(n);
    // Native advanced and is playing: an adopted play() without a pending load is a no-op.
    f.emit({ src: 'https://jf/b', currentId: 'b', paused: false }, 'trackchange');
    await el.play();
    expect(f.calls.length).toBe(n);
    // A failed getState leaves the mirror untouched.
    f.plugin.getState = () => Promise.reject(new Error('gone'));
    const before = el.currentTime;
    await el.resync();
    expect(el.currentTime).toBe(before);
    expect(el.error).toBeNull();
    // Unknown attribute removal and listener removal are harmless.
    el.removeAttribute('preload');
    const fn = () => undefined;
    el.addEventListener('play', fn);
    el.removeEventListener('play', fn);
    el.removeEventListener('never', fn);
  });
  it('forgets a failure once native reports a clean state (no stale hard reload)', async () => {
    const f = fakePlugin();
    const el = createNativeAudioElement(f.plugin);
    el.src = 'https://jf/Audio/a';
    await tick();
    f.emit({ error: 2, paused: true }, 'error');
    expect(el.error).toEqual({ code: 2 });
    // The engine retries the same src: native's reply carries no `error`.
    el.load();
    await tick();
    expect(el.error).toBeNull();
    f.emit({ paused: false, readyState: 2, currentTime: 3 }, 'playing');
    expect(el.error).toBeNull();
  });
});

describe('sleep deadline', () => {
  it('hands the deadline (and a clear) to native, and relays its sleeptimer event', async () => {
    const f = fakePlugin();
    const el = createNativeAudioElement(f.plugin);
    const fired = vi.fn();
    el.addEventListener('sleeptimer', fired);
    el.sleepDeadline?.(1_700_000_000_000, 10);
    el.sleepDeadline?.(null, 10);
    await tick();
    expect(f.calls.filter(([n]) => n === 'setSleepTimer')).toEqual([
      ['setSleepTimer', { endsAt: 1_700_000_000_000, fadeSeconds: 10 }],
      ['setSleepTimer', { endsAt: null, fadeSeconds: 10 }],
    ]);
    f.emit({ paused: true }, 'sleeptimer');
    expect(fired).toHaveBeenCalledOnce();
    expect(el.paused).toBe(true);
  });
});
