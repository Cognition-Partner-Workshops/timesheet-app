import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Layout from '../Layout';
import { AuthContext, type AuthContextType } from '../../contexts/AuthContextValue';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

interface RenderLayoutOptions {
  initialRoute?: string;
  authOverrides?: Partial<AuthContextType>;
  children?: React.ReactNode;
}

function renderLayout({
  initialRoute = '/dashboard',
  authOverrides = {},
  children = <div>Page Content</div>,
}: RenderLayoutOptions = {}) {
  const logout = vi.fn();
  const authValue: AuthContextType = {
    user: {
      email: 'alice@example.com',
      createdAt: '2026-01-01T00:00:00Z',
    },
    login: vi.fn(),
    logout,
    isLoading: false,
    isAuthenticated: true,
    ...authOverrides,
  };

  const result = render(
    <AuthContext.Provider value={authValue}>
      <MemoryRouter initialEntries={[initialRoute]}>
        <Routes>
          <Route path="*" element={<Layout>{children}</Layout>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );

  return { ...result, logout };
}

describe('Layout', () => {
  beforeEach(() => {
    mockNavigate.mockReset();
  });

  it('renders children, user email, and avatar initial', () => {
    renderLayout({ children: <p>Dashboard Body</p> });

    expect(screen.getByText('Dashboard Body')).toBeInTheDocument();
    expect(screen.getByText('alice@example.com')).toBeInTheDocument();
    expect(screen.getByText('A')).toBeInTheDocument();
  });

  it('renders without crashing when user is null', () => {
    renderLayout({
      authOverrides: { user: null, isAuthenticated: false },
      children: <p>Guest View</p>,
    });

    expect(screen.getByText('Guest View')).toBeInTheDocument();
    expect(screen.queryByText('alice@example.com')).not.toBeInTheDocument();
  });

  it.each([
    ['/dashboard', 'Dashboard'],
    ['/clients', 'Clients'],
    ['/work-entries', 'Work Entries'],
    ['/reports', 'Reports'],
    ['/unknown-route', 'Time Tracker'],
  ])('displays "%s" route title as "%s" in the app bar', (route, expectedTitle) => {
    renderLayout({ initialRoute: route });

    const banner = screen.getByRole('banner');
    expect(within(banner).getByText(expectedTitle)).toBeInTheDocument();
  });

  it('marks the active route menu item as selected', () => {
    renderLayout({ initialRoute: '/clients' });

    const clientButtons = screen.getAllByRole('button', { name: 'Clients' });
    expect(clientButtons.length).toBeGreaterThan(0);
    clientButtons.forEach((button) => {
      expect(button).toHaveClass('Mui-selected');
    });

    const dashboardButtons = screen.getAllByRole('button', { name: 'Dashboard' });
    dashboardButtons.forEach((button) => {
      expect(button).not.toHaveClass('Mui-selected');
    });
  });

  it('navigates when clicking sidebar menu items', async () => {
    const user = userEvent.setup();
    renderLayout({ initialRoute: '/dashboard' });

    await user.click(screen.getAllByRole('button', { name: 'Clients' })[0]);
    expect(mockNavigate).toHaveBeenCalledWith('/clients');

    await user.click(screen.getAllByRole('button', { name: 'Work Entries' })[0]);
    expect(mockNavigate).toHaveBeenCalledWith('/work-entries');

    await user.click(screen.getAllByRole('button', { name: 'Reports' })[0]);
    expect(mockNavigate).toHaveBeenCalledWith('/reports');

    await user.click(screen.getAllByRole('button', { name: 'Dashboard' })[0]);
    expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
  });

  it('calls logout when clicking the Logout button', async () => {
    const user = userEvent.setup();
    const { logout } = renderLayout();

    await user.click(screen.getByRole('button', { name: /logout/i }));
    expect(logout).toHaveBeenCalledTimes(1);
  });

  it('toggles the mobile drawer when clicking the menu icon button', async () => {
    renderLayout();

    const menuButton = screen.getByLabelText('open drawer');
    const modalRoot = document.querySelector('.MuiDrawer-modal');
    expect(modalRoot).toHaveClass('MuiModal-hidden');

    fireEvent.click(menuButton);
    expect(modalRoot).not.toHaveClass('MuiModal-hidden');

    fireEvent.click(menuButton);
    await waitFor(() => {
      expect(modalRoot).toHaveClass('MuiModal-hidden');
    });
  });
});
