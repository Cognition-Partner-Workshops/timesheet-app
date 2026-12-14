import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import Layout from '../Layout';
import { AuthContext, type AuthContextType } from '../../contexts/AuthContextValue';

const LocationDisplay = () => {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
};

const renderLayout = (
  {
    path = '/dashboard',
    auth = {},
  }: { path?: string; auth?: Partial<AuthContextType> } = {},
) => {
  const authValue: AuthContextType = {
    user: { email: 'jane@example.com', createdAt: '2024-01-01T00:00:00Z' },
    login: vi.fn(),
    logout: vi.fn(),
    isLoading: false,
    isAuthenticated: true,
    ...auth,
  };

  render(
    <AuthContext.Provider value={authValue}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route
            path="*"
            element={
              <Layout>
                <div>Page content</div>
                <LocationDisplay />
              </Layout>
            }
          />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );

  return authValue;
};

const getBanner = () => screen.getByRole('banner');

// The closed mobile drawer is visibility-hidden, so role queries cannot see it; query by label text.
const getMenuButtons = (name: string) =>
  screen
    .getAllByText(name, { selector: '.MuiListItemText-primary' })
    .map((label) => label.closest('.MuiListItemButton-root'));

describe('Layout', () => {
  it('renders children inside the main content area', () => {
    renderLayout();

    expect(within(screen.getByRole('main')).getByText('Page content')).toBeInTheDocument();
  });

  it('renders every navigation item in both drawers', () => {
    renderLayout();

    for (const label of ['Dashboard', 'Clients', 'Work Entries', 'Reports']) {
      expect(getMenuButtons(label)).toHaveLength(2);
    }
    expect(screen.getAllByText('Time Tracker')).toHaveLength(2);
  });

  it.each([
    ['/dashboard', 'Dashboard'],
    ['/clients', 'Clients'],
    ['/work-entries', 'Work Entries'],
    ['/reports', 'Reports'],
  ])('shows the page title and highlights the menu item for %s', (path, title) => {
    renderLayout({ path });

    expect(within(getBanner()).getByText(title)).toBeInTheDocument();
    for (const item of getMenuButtons(title)) {
      expect(item).toHaveClass('Mui-selected');
    }
  });

  it('falls back to the app name as title on an unknown route', () => {
    renderLayout({ path: '/unknown' });

    expect(within(getBanner()).getByText('Time Tracker')).toBeInTheDocument();
    expect(document.querySelectorAll('.Mui-selected')).toHaveLength(0);
  });

  it('navigates when a menu item is clicked', async () => {
    const user = userEvent.setup();
    renderLayout({ path: '/dashboard' });

    await user.click(screen.getAllByRole('button', { name: 'Clients' })[0]);

    expect(screen.getByTestId('location')).toHaveTextContent('/clients');
    expect(within(getBanner()).getByText('Clients')).toBeInTheDocument();
  });

  it('shows the signed-in user email and avatar initial', () => {
    renderLayout();

    const banner = getBanner();
    expect(within(banner).getByText('jane@example.com')).toBeInTheDocument();
    expect(within(banner).getByText('J')).toBeInTheDocument();
  });

  it('renders without user details when no user is signed in', () => {
    renderLayout({ auth: { user: null, isAuthenticated: false } });

    const banner = getBanner();
    expect(within(banner).queryByText('jane@example.com')).not.toBeInTheDocument();
    expect(within(banner).queryByText('J')).not.toBeInTheDocument();
    expect(within(banner).getByRole('button', { name: 'Logout' })).toBeInTheDocument();
  });

  it('calls logout when the logout button is clicked', async () => {
    const user = userEvent.setup();
    const { logout } = renderLayout();

    await user.click(screen.getByRole('button', { name: 'Logout' }));

    expect(logout).toHaveBeenCalledTimes(1);
  });

  it('opens and closes the mobile drawer with the menu toggle', async () => {
    const user = userEvent.setup();
    renderLayout();

    const mobileDrawerPaper = () =>
      document.querySelector('.MuiDrawer-modal .MuiDrawer-paper') as HTMLElement;

    expect(mobileDrawerPaper()).not.toBeVisible();

    await user.click(screen.getByRole('button', { name: 'open drawer' }));
    expect(mobileDrawerPaper()).toBeVisible();

    await user.keyboard('{Escape}');
    await waitFor(() => expect(mobileDrawerPaper()).not.toBeVisible());
  });
});
