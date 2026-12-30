import { useEffect } from 'react';

/** Dismiss the keyboard when the user starts scrolling the search page while
 * the search box has focus (what Spotify and Apple Music do). While typing, the
 * tab bar and mini-player are gone, so a scroll is the natural "I'm done
 * typing, let me look" gesture; without this the keyboard eats half the results.
 * Listens at the document because ion-content's ionScrollStart bubbles. */
export function useBlurOnScroll(selector = '.search__field input') {
  useEffect(() => {
    const onScrollStart = () => {
      const active = document.activeElement;
      if (active instanceof HTMLElement && active.matches(selector)) active.blur();
    };
    document.addEventListener('ionScrollStart', onScrollStart);
    return () => document.removeEventListener('ionScrollStart', onScrollStart);
  }, [selector]);
}
