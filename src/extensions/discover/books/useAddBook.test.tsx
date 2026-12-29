import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

vi.mock('./bookDiscoverApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./bookDiscoverApi')>();
  return { ...actual, grabBook: vi.fn() };
});
const toast = vi.hoisted(() => vi.fn());
vi.mock('../../../features/toast/useToast', () => ({ useToast: () => toast }));
import { GrabError, grabBook } from './bookDiscoverApi';
import { discoverOverrides, resetDiscoverOverrides } from '../discoverOverrides';
import { grabFailureMessage, useAddBook } from './useAddBook';
import { M4B, SALT_ROAD } from './testBooks';

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

afterEach(() => {
  vi.resetAllMocks();
  resetDiscoverOverrides();
});

describe('useAddBook', () => {
  it('opens the sheet for a book, picks an edition, toasts, flips the book and closes', async () => {
    vi.mocked(grabBook).mockResolvedValue({ Duplicate: false, Message: 'Queued' });
    const { result } = renderHook(() => useAddBook(), { wrapper });
    expect(result.current.sheet).toBeNull();
    act(() => result.current.open(SALT_ROAD));
    expect(result.current.sheet?.Title).toBe('The Salt Road');
    await act(() => result.current.pick(M4B));
    expect(grabBook).toHaveBeenCalledWith({
      TorrentLink: 'https://mam/t/1',
      Title: 'The Salt Road',
      Author: 'Mira Castellan',
    });
    expect(toast).toHaveBeenCalledWith('Adding The Salt Road to Cadence — Ines Varga, m4b');
    expect(discoverOverrides.get().addingBooks['the salt road|mira castellan']).toBe(true);
    expect(result.current.sheet).toBeNull();
    expect(result.current.grab).toEqual({ kind: 'idle' });
  });

  it('a duplicate grab says so; an unknown author falls back to the edition’s', async () => {
    vi.mocked(grabBook).mockResolvedValue({ Duplicate: true, Message: 'dup' });
    const { result } = renderHook(() => useAddBook(), { wrapper });
    act(() => result.current.open({ ...SALT_ROAD, Author: null }));
    await act(() => result.current.pick(M4B));
    expect(vi.mocked(grabBook).mock.calls[0][0].Author).toBe('Mira Castellan');
    expect(toast).toHaveBeenCalledWith('Already being added');
  });

  it('is busy on the picked row while BookGrab answers', async () => {
    let finish: (v: { Duplicate: boolean; Message: string }) => void = () => {};
    vi.mocked(grabBook).mockReturnValue(
      new Promise((r) => {
        finish = r;
      }),
    );
    const { result } = renderHook(() => useAddBook(), { wrapper });
    act(() => result.current.open(SALT_ROAD));
    let pending: Promise<void> = Promise.resolve();
    act(() => {
      pending = result.current.pick(M4B);
    });
    expect(result.current.grab).toEqual({ kind: 'busy', editionId: 'e1' });
    await act(async () => {
      finish({ Duplicate: false, Message: 'ok' });
      await pending;
    });
    expect(result.current.grab).toEqual({ kind: 'idle' });
  });

  it('a refused grab keeps the sheet open, marks the row Failed, toasts in red, no flip', async () => {
    vi.mocked(grabBook).mockRejectedValue(
      new GrabError({
        Error: 'BookGrab isn’t reachable right now',
        Code: 'UNREACHABLE',
        Hint: null,
      }),
    );
    const { result } = renderHook(() => useAddBook(), { wrapper });
    act(() => result.current.open(SALT_ROAD));
    await act(() => result.current.pick(M4B));
    expect(result.current.sheet?.Title).toBe('The Salt Road');
    expect(result.current.grab).toEqual({
      kind: 'failed',
      editionId: 'e1',
      message: 'BookGrab isn’t reachable right now',
    });
    expect(toast).toHaveBeenCalledWith(
      'Couldn’t add The Salt Road — BookGrab isn’t reachable right now',
      undefined,
      'danger',
    );
    expect(discoverOverrides.get().addingBooks).toEqual({});
    act(() => result.current.close());
    expect(result.current.sheet).toBeNull();
    expect(result.current.grab).toEqual({ kind: 'idle' });
  });

  it('picking with no sheet open is a no-op; failure messages come from any throwable', async () => {
    const { result } = renderHook(() => useAddBook(), { wrapper });
    await act(() => result.current.pick(M4B));
    expect(grabBook).not.toHaveBeenCalled();
    expect(grabFailureMessage(new Error('boom'))).toBe('boom');
    expect(grabFailureMessage('weird')).toBe('BookGrab didn’t answer');
  });
});
