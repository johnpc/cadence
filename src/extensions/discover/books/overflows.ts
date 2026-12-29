/** Pure: does an element hold more than it shows (a clamped paragraph)? */
export function overflows(el: { scrollHeight: number; clientHeight: number }): boolean {
  return el.scrollHeight > el.clientHeight + 1;
}
