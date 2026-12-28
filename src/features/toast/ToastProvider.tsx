import { IonToast } from '@ionic/react';
import { useCallback, useState, type ReactNode } from 'react';
import { ToastContext, type ToastAction } from './ToastContext';

/** How long a toast stays: a plain confirmation is glanced at; one carrying an
 * action needs time to be read and tapped. */
const PLAIN_MS = 2000;
const ACTION_MS = 5000;

/** Provides `useToast()` and renders a single bottom toast for brief action
 * confirmations (added to queue/playlist, saved, etc.), with an optional
 * follow-up button ("Add note"). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState('');
  const [action, setAction] = useState<ToastAction | null>(null);
  const [open, setOpen] = useState(false);

  const show = useCallback((msg: string, next?: ToastAction) => {
    setMessage(msg);
    setAction(next ?? null);
    setOpen(true);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <IonToast
        isOpen={open}
        message={message}
        duration={action ? ACTION_MS : PLAIN_MS}
        position="bottom"
        data-testid="app-toast"
        buttons={action ? [{ text: action.label, handler: action.onPress }] : undefined}
        onDidDismiss={() => setOpen(false)}
      />
    </ToastContext.Provider>
  );
}
