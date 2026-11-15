import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { CoupleGlobe } from '../../src/features/birthday/CoupleGlobe'

describe('Pooja × Ayush globe', () => {
  it('renders the rotating globe with both cities and the calculated distance', () => {
    render(<CoupleGlobe distanceKm={5234} />)
    expect(screen.getByRole('img', { name: /rotating 3d globe/i })).toBeInTheDocument()
    expect(screen.getByText(/Kolkata · Ayush/)).toBeInTheDocument()
    expect(screen.getByText(/Moscow · Pooja/)).toBeInTheDocument()
    expect(screen.getByText(/5,234 km apart/)).toBeInTheDocument()
  })
})
