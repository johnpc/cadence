/** Where a legacy shell address goes now, or null when the location is current.
 * `/requests` was the Requests tab; Discover replaced it, and the Search tab's
 * old "request this" deep link carried the query in `?q=`, which rides along. */
export function legacyRedirectTarget(location: {
  pathname: string;
  search: string;
}): { pathname: string; search: string } | null {
  if (location.pathname.replace(/\/+$/, '') !== '/requests') return null;
  return { pathname: '/discover', search: location.search };
}
