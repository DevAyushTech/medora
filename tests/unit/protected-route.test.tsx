import { render, screen } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'

import { AuthContext, type AuthState } from '../../src/features/auth/context'
import { RequireAuth } from '../../src/features/auth/AuthBoundary'

function renderProtected(state: AuthState) {
  return render(
    <AuthContext.Provider value={state}>
      <MemoryRouter initialEntries={['/app']}>
        <Routes>
          <Route element={<RequireAuth />}>
            <Route
              path="/app"
              element={
                <>
                  <h1>Private dashboard</h1>
                  <Outlet />
                </>
              }
            />
          </Route>
          <Route path="/login" element={<h1>Login</h1>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

describe('protected route boundary', () => {
  it('redirects anonymous users to login', () => {
    renderProtected({ status: 'anonymous', user: null, error: null, recovery: false })
    expect(screen.getByRole('heading', { name: 'Login' })).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: 'Private dashboard' }),
    ).not.toBeInTheDocument()
  })

  it('does not render private content while session restoration is pending', () => {
    renderProtected({ status: 'loading', user: null, error: null, recovery: false })
    expect(screen.getByText('Restoring your session…')).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: 'Private dashboard' }),
    ).not.toBeInTheDocument()
  })
})
