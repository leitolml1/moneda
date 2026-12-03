import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { ApiError } from '../api/client.js';
import { ErrorState } from '../components/common/ErrorState.js';
import { I18nProvider } from '../i18n/I18nProvider.js';

describe('ErrorState', () => {
  beforeEach(() => { localStorage.setItem('moneda-lang', 'en'); });
  it('maps ApiError fields and calls retry', async () => {
    const onRetry = vi.fn();
    const err = new ApiError(500, { code: 'X', message: 'Bad', requestId: 'req1', timestamp: 't', path: '/p' });
    render(<I18nProvider><ErrorState error={err} onRetry={onRetry} /></I18nProvider>);
    expect(screen.getByRole('alert')).toHaveTextContent('X');
    expect(screen.getByText('Bad')).toBeInTheDocument();
    expect(screen.getByText(/request req1/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(onRetry).toHaveBeenCalled();
  });

  it('maps plain Error and unknown values', () => {
    const { rerender } = render(<I18nProvider><ErrorState error={new Error('plain')} /></I18nProvider>);
    expect(screen.getByRole('alert')).toHaveTextContent('plain');
    rerender(<I18nProvider><ErrorState error="oops" /></I18nProvider>);
    expect(screen.getByRole('alert')).toHaveTextContent('Unexpected error');
  });
});
