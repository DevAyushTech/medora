import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'

import { AppShell } from '../../src/components/layout/AppShell'
import { DataState } from '../../src/components/ui/DataState'

vi.mock('../../src/features/auth/service', () => ({
  authService: { signOut: vi.fn() },
}))

describe('workspace shell and data states', () => {
  it('keeps existing content visible while a refresh fails', async () => {
    const retry = vi.fn()
    const user = userEvent.setup()
    render(
      <DataState error="The latest update could not be loaded." loading onRetry={retry}>
        <p>Existing study content</p>
      </DataState>,
    )

    expect(screen.getByText('Existing study content')).toBeInTheDocument()
    expect(
      screen.getByText('The latest update could not be loaded.'),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retry loading study data' }))
    expect(retry).toHaveBeenCalledOnce()
  })

  it('uses a compact mobile navigation menu instead of a horizontal destination strip', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/app']}>
        <Routes>
          <Route path="/app" element={<AppShell />}>
            <Route index element={<p>Dashboard content</p>} />
            <Route path="curriculum" element={<p>Curriculum content</p>} />
            <Route path="*" element={<Outlet />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    )

    const mobileHeader = screen.getByRole('banner')
    expect(within(mobileHeader).queryByRole('link', { name: 'Curriculum' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Open navigation' }))
    expect(
      within(mobileHeader).getByRole('link', { name: 'Curriculum' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content')
  })
})
