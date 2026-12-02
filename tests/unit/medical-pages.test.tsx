import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import { MedicalToolsPage } from '../../src/features/tools/MedicalToolsPage'
import { ClinicalSkillsPage } from '../../src/features/clinical/ClinicalSkillsPage'
import { SixYearPathwayPage } from '../../src/features/curriculum/SixYearPathwayPage'
import { VisualAtlasPage } from '../../src/features/visuals/VisualAtlasPage'
import { AuthContext } from '../../src/features/auth/context'

describe('MEDORA medical tools', () => {
  it('calculates BMI from labelled units', async () => {
    const user = userEvent.setup()
    render(<MedicalToolsPage />)
    await user.type(screen.getByLabelText('Weight'), '70')
    await user.type(screen.getByLabelText('Height'), '175')
    await user.click(screen.getByRole('button', { name: /calculate/i }))
    expect(screen.getByText(/22\.86/)).toBeInTheDocument()
    expect(screen.getByText('kg/m²')).toBeInTheDocument()
  })

  it('shows validation instead of a result for invalid input', async () => {
    const user = userEvent.setup()
    render(<MedicalToolsPage />)
    await user.type(screen.getByLabelText('Weight'), '0')
    await user.type(screen.getByLabelText('Height'), '175')
    await user.click(screen.getByRole('button', { name: /calculate/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(/positive value/i)
  })
})

describe('MEDORA clinical skills', () => {
  it('lets a beginner work through a safety checklist', async () => {
    const user = userEvent.setup()
    render(
      <AuthContext.Provider
        value={{
          status: 'authenticated',
          user: { id: 'clinical-test-user' } as never,
          error: null,
          recovery: false,
        }}
      >
        <ClinicalSkillsPage />
      </AuthContext.Provider>,
    )
    expect(
      screen.getByRole('heading', { name: /clinical skills & osce/i }),
    ).toBeInTheDocument()
    const firstStep = screen.getAllByRole('checkbox')[0]
    await user.click(firstStep)
    expect(firstStep).toBeChecked()
    expect(screen.getAllByText('1/6').length).toBeGreaterThan(0)
    expect(
      window.localStorage.getItem('medora:clinical-checklist:v1:clinical-test-user'),
    ).toContain('hand-hygiene:0')
  })
})

describe('MEDORA six-year pathway', () => {
  it('navigates through all six years and identifies the roadmap as supplementary', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <SixYearPathwayPage />
      </MemoryRouter>,
    )
    expect(
      screen.getByText(/six years\. one connected way to learn/i),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Select year 6' }))
    expect(
      screen.getByRole('heading', { name: /clinical integration and graduation/i }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/supplementary guidance, not an official chuvsu timetable/i),
    ).toBeInTheDocument()
  })
})

describe('MEDORA visual learning atlas', () => {
  it('embeds histology and pathology resources with source-aware tabs', async () => {
    const user = userEvent.setup()
    render(<VisualAtlasPage />)
    expect(screen.getByTitle(/histology guide/i)).toHaveAttribute(
      'src',
      'https://histologyguide.com/',
    )
    await user.click(screen.getByRole('button', { name: 'Pathology' }))
    expect(screen.getByTitle(/nus pathweb/i)).toHaveAttribute(
      'src',
      'https://medicine.nus.edu.sg/pathweb/virtual-pathology-museum/',
    )
  })
})
