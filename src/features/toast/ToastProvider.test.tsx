import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

// Render IonToast's message (and its one button) inline when open so we can
// assert on it (jsdom can't run Ionic's overlay controller).
vi.mock('@ionic/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@ionic/react')>();
  return {
    ...actual,
    IonToast: ({
      isOpen,
      message,
      duration,
      buttons,
      color,
    }: {
      isOpen: boolean;
      message: string;
      duration: number;
      buttons?: { text: string; handler: () => void }[];
      color?: string;
    }) =>
      isOpen ? (
        <div data-testid="app-toast" data-duration={duration} data-color={color}>
          {message}
          {buttons?.map((b) => (
            <button key={b.text} type="button" onClick={b.handler}>
              {b.text}
            </button>
          ))}
        </div>
      ) : null,
  };
});

import { ToastProvider } from './ToastProvider';
import { useToast } from './useToast';

function DangerTrigger() {
  const toast = useToast();
  return (
    <button onClick={() => toast('Couldn’t add it', undefined, 'danger')} type="button">
      fail
    </button>
  );
}

function Trigger({ children, onAction }: { children: ReactNode; onAction?: () => void }) {
  const toast = useToast();
  return (
    <button
      onClick={() =>
        onAction
          ? toast('Bookmarked at 0:42', { label: 'Add note', onPress: onAction })
          : toast('Added to queue')
      }
      type="button"
    >
      {children}
    </button>
  );
}

describe('ToastProvider', () => {
  it('shows a toast message when useToast is called', async () => {
    render(
      <ToastProvider>
        <Trigger>go</Trigger>
      </ToastProvider>,
    );
    expect(screen.queryByTestId('app-toast')).not.toBeInTheDocument();
    await userEvent.click(screen.getByText('go'));
    expect(screen.getByTestId('app-toast')).toHaveTextContent('Added to queue');
    expect(screen.getByTestId('app-toast')).toHaveAttribute('data-duration', '2000');
    expect(screen.queryByRole('button', { name: 'Add note' })).not.toBeInTheDocument();
  });

  it('offers one action button and lingers longer when given an action', async () => {
    const onAction = vi.fn();
    render(
      <ToastProvider>
        <Trigger onAction={onAction}>mark</Trigger>
      </ToastProvider>,
    );
    await userEvent.click(screen.getByText('mark'));
    expect(screen.getByTestId('app-toast')).toHaveTextContent('Bookmarked at 0:42');
    expect(screen.getByTestId('app-toast')).toHaveAttribute('data-duration', '5000');
    await userEvent.click(screen.getByRole('button', { name: 'Add note' }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('a danger toast is coloured and stays as long as one with an action', async () => {
    render(
      <ToastProvider>
        <DangerTrigger />
      </ToastProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'fail' }));
    const toast = screen.getByTestId('app-toast');
    expect(toast).toHaveTextContent('Couldn’t add it');
    expect(toast).toHaveAttribute('data-color', 'danger');
    expect(toast).toHaveAttribute('data-duration', '5000');
  });
});
