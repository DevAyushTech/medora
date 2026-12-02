import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { mockManifest, mockMuscleManifest } = vi.hoisted(() => ({
  mockManifest: {
    count: 2,
    modelScope: 'One adult male reference model',
    systems: [
      { id: 'skeletal', label: 'Skeletal system' },
      { id: 'muscular', label: 'Muscular system' },
    ],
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
      {
        id: 'muscular:Biceps brachii.l',
        name: 'Biceps brachii',
        modelName: 'Biceps brachii.l',
        displayName: 'Biceps brachii',
        side: 'left',
        system: 'muscular',
        systemLabel: 'Muscular system',
        latin: 'Musculus biceps brachii',
        definition: 'A two-headed muscle of the anterior arm.',
        sourceUrl: null,
      },
    ],
  },
  mockMuscleManifest: {
    recordCount: 1,
    attribution: 'CC BY-SA 4.0',
    records: [
      {
        id: 'biceps-brachii',
        name: 'Biceps brachii',
        latin: 'Musculus biceps brachii',
        region: 'Upper limb',
        origin: 'Long head: supraglenoid tubercle; short head: coracoid process.',
        insertion: 'Radial tuberosity and bicipital aponeurosis.',
        action: 'Flexes the elbow and supinates the forearm.',
        innervation: 'Musculocutaneous nerve (C5–C6).',
        bloodSupply: 'Muscular branches of the brachial artery.',
        sourceUrl: 'https://anatomyatlas3d.app/muscles/biceps-brachii/',
        sourceUpdated: null,
        source: 'Anatomy Atlas 3D team; Z-Anatomy',
        license: 'CC BY-SA 4.0',
        contentStatus:
          'source-published; not independently clinically verified by MEDORA',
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
      <button onClick={() => onSelect('muscular:Biceps brachii.l')} type="button">
        Select biceps in model
      </button>
    </div>
  ),
}))

import { AnatomyPage } from '../../src/features/anatomy/AnatomyPage'

describe('MEDORA 3D anatomy page', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: string) => ({
        ok: true,
        json: async () =>
          input.includes('muscle-reference.json') ? mockMuscleManifest : mockManifest,
      })),
    )
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('loads the anatomy catalogue and lets a beginner search and select a structure', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <AnatomyPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText('2 named 3D structures')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Structure search'), 'femur')
    await user.click(await screen.findByRole('button', { name: /left femur/i }))

    expect(screen.getByRole('heading', { name: 'Left Femur' })).toBeInTheDocument()
    expect(screen.getByText('Os femoris')).toBeInTheDocument()
    expect(screen.getByText('The femur is the thigh bone.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /isolate selected/i })).toBeEnabled()
  })

  it('shows source-linked origin, insertion, action and innervation for a selected muscle', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <AnatomyPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText('2 named 3D structures')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Structure search'), 'biceps brachii')
    await user.click(
      (await screen.findAllByRole('button', { name: /biceps brachii/i }))[0],
    )

    expect(screen.getByRole('heading', { name: 'Biceps brachii' })).toBeInTheDocument()
    expect(
      screen.getByText(
        'Long head: supraglenoid tubercle; short head: coracoid process.',
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Radial tuberosity and bicipital aponeurosis.'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Flexes the elbow and supinates the forearm.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Musculocutaneous nerve (C5–C6).')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /view source/i })).toHaveAttribute(
      'href',
      'https://anatomyatlas3d.app/muscles/biceps-brachii/',
    )
  })

  it('opens a muscle card directly from the in-app 136-card muscle index', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <AnatomyPage />
      </MemoryRouter>,
    )

    await screen.findByText('2 named 3D structures')
    await user.type(screen.getByLabelText('Search muscle cards'), 'biceps')
    await user.click(screen.getByRole('button', { name: /biceps brachii/i }))

    expect(screen.getByRole('heading', { name: 'Biceps brachii' })).toBeInTheDocument()
    expect(screen.getByText('Origin · insertion · action')).toBeInTheDocument()
  })

  it('selects a structure clicked in the 3D canvas', async () => {
    render(
      <MemoryRouter>
        <AnatomyPage />
      </MemoryRouter>,
    )
    await screen.findByText('2 named 3D structures')
    fireEvent.click(screen.getByRole('button', { name: 'Select model structure' }))

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Left Femur' })).toBeInTheDocument()
    })
  })

  it('opens the adult female reference atlas inside MEDORA', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <AnatomyPage />
      </MemoryRouter>,
    )
    await screen.findByText('2 named 3D structures')
    await user.click(screen.getByRole('button', { name: /adult female/i }))
    expect(screen.getByTitle(/human atlas adult female/i)).toHaveAttribute(
      'src',
      'https://atlas.taim.best',
    )
    expect(
      screen.getByText(/not a complete representation of every female structure/i),
    ).toBeInTheDocument()
  })
})
