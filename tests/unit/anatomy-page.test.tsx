import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { mockManifest } = vi.hoisted(() => ({
  mockManifest: {
    count: 1,
    modelScope: 'One adult male reference model',
    systems: [{ id: 'skeletal', label: 'Skeletal system' }],
    structures: [
      {
        id: 'skeletal:Femur.l',
        name: 'Femur',
        modelName: 'Femur.l',
        displayName: 'Left Femur',
        side: 'left',
        system: 'skeletal',
        systemLabel: 'Skeletal system',
        latin: 'Os femoris',
        definition: 'The femur is the thigh bone.',
        sourceUrl: null,
      },
    ],
  },
}))

vi.mock('../../src/features/anatomy/AnatomyCanvas', () => ({
  AnatomyCanvas: ({
    onSelect,
    selectedId,
  }: {
    onSelect: (id: string) => void
    selectedId: string | null
  }) => (
    <div data-testid="anatomy-canvas">
      <span>{selectedId ?? 'No structure selected'}</span>
      <button onClick={() => onSelect('skeletal:Femur.l')} type="button">
        Select model structure
      </button>
    </div>
  ),
}))

import { AnatomyPage } from '../../src/features/anatomy/AnatomyPage'

describe('MEDORA 3D anatomy page', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => mockManifest,
      }),
    )
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('loads the anatomy catalogue and lets a beginner search and select a structure', async () => {
    const user = userEvent.setup()
    render(<AnatomyPage />)

    expect(await screen.findByText('1 named 3D structures')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Structure search'), 'femur')
    await user.click(await screen.findByRole('button', { name: /left femur/i }))

    expect(screen.getByRole('heading', { name: 'Left Femur' })).toBeInTheDocument()
    expect(screen.getByText('Os femoris')).toBeInTheDocument()
    expect(screen.getByText('The femur is the thigh bone.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /isolate selected/i })).toBeEnabled()
  })

  it('selects a structure clicked in the 3D canvas', async () => {
    render(<AnatomyPage />)
    await screen.findByText('1 named 3D structures')
    fireEvent.click(screen.getByRole('button', { name: 'Select model structure' }))

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Left Femur' })).toBeInTheDocument()
    })
  })
})
