import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

import EmptyState from './EmptyState.jsx';

describe('<EmptyState>', () => {
  it('renders title and description', () => {
    render(
      <EmptyState
        title="Rien ici"
        description="Reviens plus tard"
      />,
    );
    expect(screen.getByText('Rien ici')).toBeInTheDocument();
    expect(screen.getByText('Reviens plus tard')).toBeInTheDocument();
  });

  it('renders the optional action element', () => {
    render(
      <EmptyState
        title="Vide"
        action={<button type="button">Créer</button>}
      />,
    );
    expect(
      screen.getByRole('button', { name: /créer/i }),
    ).toBeInTheDocument();
  });

  it('uses default icon when none provided', () => {
    const { container } = render(<EmptyState title="x" />);
    // Default icon is the 📭 emoji
    expect(container.textContent).toContain('📭');
  });

  it('uses custom icon when provided', () => {
    const { container } = render(<EmptyState icon="🎯" title="x" />);
    expect(container.textContent).toContain('🎯');
  });
});
