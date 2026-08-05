import { act, render, screen } from '@testing-library/react';
import AnimatedNumber from '../components/AnimatedNumber';

describe('AnimatedNumber', () => {
  beforeEach(() => {
    window.requestAnimationFrame = (callback) => window.setTimeout(() => callback(performance.now() + 500), 0);
    window.cancelAnimationFrame = (id) => window.clearTimeout(id);
  });

  it('renders a formatted value and animates updates to the target', async () => {
    const { rerender } = render(<AnimatedNumber value={10} formatter={(value) => `${Math.round(value)} items`} />);
    expect(screen.getByText('10 items')).toBeInTheDocument();

    rerender(<AnimatedNumber value={18} formatter={(value) => `${Math.round(value)} items`} />);
    await act(async () => {
      await new Promise((resolve) => window.setTimeout(resolve, 10));
    });

    expect(screen.getByText('18 items')).toBeInTheDocument();
  });

  it('renders a dash for a missing numeric value', () => {
    render(<AnimatedNumber value={null} />);
    expect(screen.getByText('—')).toBeInTheDocument();
  });
});
