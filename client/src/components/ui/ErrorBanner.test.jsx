import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import ErrorBanner from './ErrorBanner.jsx';

describe('<ErrorBanner>', () => {
  it('shows the message', () => {
    render(<ErrorBanner message="Quelque chose a échoué" />);
    expect(
      screen.getByText('Quelque chose a échoué'),
    ).toBeInTheDocument();
  });

  it('shows a retry button when onRetry is given', () => {
    const onRetry = vi.fn();
    render(<ErrorBanner message="x" onRetry={onRetry} />);
    const btn = screen.getByRole('button', { name: /réessayer/i });
    fireEvent.click(btn);
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('hides the retry button when onRetry not given', () => {
    render(<ErrorBanner message="x" />);
    expect(
      screen.queryByRole('button', { name: /réessayer/i }),
    ).toBeNull();
  });

  it('exposes role=alert for screen readers', () => {
    render(<ErrorBanner message="x" />);
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });
});
