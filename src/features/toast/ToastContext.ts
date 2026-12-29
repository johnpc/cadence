import { createContext } from 'react';

/** An optional button on a toast — one follow-up the message invites ("Add
 * note" after a bookmark), run when tapped. */
export interface ToastAction {
  label: string;
  onPress: () => void;
}

/** How a toast reads: a plain confirmation, or a failure the user must notice
 * (danger colour, and it stays as long as a toast with an action). */
export type ToastTone = 'plain' | 'danger';

/** Shows a brief confirmation message (e.g. "Added to queue"), optionally with
 * one action button; a toast with an action stays a little longer. */
export type ShowToast = (message: string, action?: ToastAction, tone?: ToastTone) => void;

export const ToastContext = createContext<ShowToast>(() => {});
