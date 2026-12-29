import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

vi.mock('./bookDiscoverApi', () => ({
  getTrendingBooks: vi.fn(),
  getPopularNewBooks: vi.fn(),
  getBookNewReleases: vi.fn(),
  searchBooks: vi.fn(),
  getDiscoverBook: vi.fn(),
  getEditions: vi.fn(),
  getBookGrabStatus: vi.fn(),
}));
const flags = vi.hoisted(() => ({ bookGrab: true }));
vi.mock('../../flags', () => ({
  isExtensionEnabled: (id: string) => (id === 'bookGrab' ? flags.bookGrab : false),
}));
import * as api from './bookDiscoverApi';
import {
  useBookGrabStatus,
  useBookNewReleases,
  useBookSearch,
  useDiscoverBook,
  useEditions,
  usePopularNewBooks,
  useTrendingBooks,
} from './bookDiscoverQueries';

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

afterEach(() => {
  vi.resetAllMocks();
  flags.bookGrab = true;
});

describe('bookDiscoverQueries', () => {
  it('the shelves fetch their endpoints', async () => {
    vi.mocked(api.getTrendingBooks).mockResolvedValue({ Books: [] });
    vi.mocked(api.getPopularNewBooks).mockResolvedValue({ Books: [] });
    vi.mocked(api.getBookNewReleases).mockResolvedValue({ Books: [], Authors: 2 });
    const t = renderHook(() => useTrendingBooks(), { wrapper });
    const p = renderHook(() => usePopularNewBooks(), { wrapper });
    const n = renderHook(() => useBookNewReleases(), { wrapper });
    await waitFor(() => expect(t.result.current.data).toEqual({ Books: [] }));
    await waitFor(() => expect(p.result.current.data).toEqual({ Books: [] }));
    await waitFor(() => expect(n.result.current.data?.Authors).toBe(2));
  });

  it('search waits for a real query and trims it', async () => {
    vi.mocked(api.searchBooks).mockResolvedValue({ Books: [] });
    renderHook(() => useBookSearch(' a '), { wrapper });
    expect(api.searchBooks).not.toHaveBeenCalled();
    const { result } = renderHook(() => useBookSearch(' dune '), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual({ Books: [] }));
    expect(api.searchBooks).toHaveBeenCalledWith('dune');
  });

  it('a book page fetches by key (never an empty one)', async () => {
    vi.mocked(api.getDiscoverBook).mockResolvedValue({
      Description: 'd',
    } as Awaited<ReturnType<typeof api.getDiscoverBook>>);
    renderHook(() => useDiscoverBook(''), { wrapper });
    expect(api.getDiscoverBook).not.toHaveBeenCalled();
    const { result } = renderHook(() => useDiscoverBook('hc:1'), { wrapper });
    await waitFor(() => expect(result.current.data?.Description).toBe('d'));
    expect(api.getDiscoverBook).toHaveBeenCalledWith('hc:1');
  });

  it('editions load only while the sheet is open for a titled book', async () => {
    vi.mocked(api.getEditions).mockResolvedValue({ Editions: [], Error: null });
    renderHook(() => useEditions('Dune', null, false), { wrapper });
    renderHook(() => useEditions('', null, true), { wrapper });
    expect(api.getEditions).not.toHaveBeenCalled();
    const { result } = renderHook(() => useEditions('Dune', 'Herbert', true), { wrapper });
    await waitFor(() => expect(result.current.data?.Editions).toEqual([]));
    expect(api.getEditions).toHaveBeenCalledWith('Dune', 'Herbert');
  });

  it('BookGrab’s health is asked only where book requests are offered', async () => {
    vi.mocked(api.getBookGrabStatus).mockResolvedValue({ State: 'Ready', Message: '', Hint: null });
    flags.bookGrab = false;
    renderHook(() => useBookGrabStatus(), { wrapper });
    expect(api.getBookGrabStatus).not.toHaveBeenCalled();
    flags.bookGrab = true;
    const { result } = renderHook(() => useBookGrabStatus(), { wrapper });
    await waitFor(() => expect(result.current.data?.State).toBe('Ready'));
  });
});
