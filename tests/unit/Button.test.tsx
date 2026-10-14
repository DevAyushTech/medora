import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { Button } from '../../src/components/ui/Button'

describe('Button', () => {
  it('renders an accessible button and responds to interaction', async () => {
    const user = userEvent.setup()
    const handleClick = vi.fn()

    render(<Button onClick={handleClick}>Save study plan</Button>)

    const button = screen.getByRole('button', { name: 'Save study plan' })
    await user.click(button)

    expect(handleClick).toHaveBeenCalledOnce()
  })

  it('exposes disabled state to assistive technology', () => {
    render(<Button disabled>Authentication unavailable</Button>)

    expect(
      screen.getByRole('button', { name: 'Authentication unavailable' }),
    ).toBeDisabled()
  })
})
