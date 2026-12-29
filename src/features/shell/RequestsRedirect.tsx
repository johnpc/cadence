import type { ReactNode } from 'react';
import { Redirect, useLocation } from 'react-router-dom';
import { legacyRedirectTarget } from './legacyRedirect';

/** Redirects a legacy address BEFORE the tab shell mounts. Done above the
 * router outlet on purpose: a Redirect rendered inside an IonRouterOutlet route
 * leaves Ionic holding a duplicate page for the destination. */
export function LegacyRedirectGate({ children }: { children: ReactNode }) {
  const target = legacyRedirectTarget(useLocation());
  return target ? <Redirect to={target} /> : <>{children}</>;
}
