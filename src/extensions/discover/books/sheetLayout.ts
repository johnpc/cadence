/** The editions sheet is a bottom sheet on a phone and a centred dialog on a
 * desktop window. Ionic decides sheet-vs-dialog from props, not CSS, so the
 * choice is read from the viewport once per render. */
export const PHONE_MAX_WIDTH = 899;

/** Is this window phone-sized? (No matchMedia — jsdom — counts as desktop.) */
export function isPhoneViewport(
  match: ((query: string) => { matches: boolean }) | undefined = globalThis.matchMedia,
): boolean {
  return typeof match === 'function' && match(`(max-width: ${PHONE_MAX_WIDTH}px)`).matches;
}

/** The IonModal props that make it a bottom sheet (phone) or a dialog (desktop). */
export function sheetModalProps(phone: boolean): {
  initialBreakpoint?: number;
  breakpoints?: number[];
} {
  return phone ? { initialBreakpoint: 1, breakpoints: [0, 1] } : {};
}
