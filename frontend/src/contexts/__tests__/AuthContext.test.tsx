import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../AuthContext';
import { useAuth } from '../../hooks/useAuth';
import apiClient from '../../api/client';

vi.mock('../../api/client', () => ({
  default: {
    getCurrentUser: vi.fn(),
    login: vi.fn(),
  },
}));

const TestConsumer = () => {
  const { user, isLoading, isAuthenticated, login, logout } = useAuth();

  if (isLoading) {
    return <div>Loading auth...</div>;
  }

  return (
    <div>
      <span data-testid="authenticated">{String(isAuthenticated)}</span>
      <span data-testid="user-email">{user?.email ?? 'none'}</span>
      <button type="button" onClick={() => login('bob@example.com').catch(() => {})}>
        Login
      </button>
      <button type="button" onClick={logout}>
        Logout
      </button>
    </div>
  );
};

describe('AuthProvider & useAuth', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('throws when useAuth is called outside AuthProvider', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => render(<TestConsumer />)).toThrow(
      'useAuth must be used within an AuthProvider'
    );

    consoleSpy.mockRestore();
  });

  it('resolves unauthenticated when localStorage has no stored email', async () => {
    render(
      <AuthProvider>
        <TestConsumer />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('authenticated')).toHaveTextContent('false');
    });
    expect(screen.getByTestId('user-email')).toHaveTextContent('none');
    expect(apiClient.getCurrentUser).not.toHaveBeenCalled();
  });

  it('restores authenticated user when localStorage has a stored email', async () => {
    localStorage.setItem('userEmail', 'alice@example.com');
    vi.mocked(apiClient.getCurrentUser).mockResolvedValueOnce({
      user: { email: 'alice@example.com', createdAt: '2026-01-01T00:00:00Z' },
    });

    render(
      <AuthProvider>
        <TestConsumer />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('authenticated')).toHaveTextContent('true');
    });
    expect(screen.getByTestId('user-email')).toHaveTextContent('alice@example.com');
  });

  it('clears stored email when auth check fails', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    localStorage.setItem('userEmail', 'stale@example.com');
    vi.mocked(apiClient.getCurrentUser).mockRejectedValueOnce(new Error('Unauthorized'));

    render(
      <AuthProvider>
        <TestConsumer />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('authenticated')).toHaveTextContent('false');
    });
    expect(localStorage.getItem('userEmail')).toBeNull();

    consoleSpy.mockRestore();
  });

  it('logs in and logs out a user', async () => {
    const user = userEvent.setup();
    vi.mocked(apiClient.login).mockResolvedValueOnce({
      user: { email: 'bob@example.com', createdAt: '2026-01-01T00:00:00Z' },
    });

    render(
      <AuthProvider>
        <TestConsumer />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('authenticated')).toHaveTextContent('false');
    });

    await user.click(screen.getByRole('button', { name: 'Login' }));

    await waitFor(() => {
      expect(screen.getByTestId('authenticated')).toHaveTextContent('true');
    });
    expect(screen.getByTestId('user-email')).toHaveTextContent('bob@example.com');
    expect(localStorage.getItem('userEmail')).toBe('bob@example.com');

    await user.click(screen.getByRole('button', { name: 'Logout' }));

    expect(screen.getByTestId('authenticated')).toHaveTextContent('false');
    expect(screen.getByTestId('user-email')).toHaveTextContent('none');
    expect(localStorage.getItem('userEmail')).toBeNull();
  });
});
