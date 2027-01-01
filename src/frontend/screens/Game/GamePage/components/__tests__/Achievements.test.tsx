/**
 * @jest-environment jsdom
 */
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { GameAchievement } from 'common/types'
import Achievements from '../Achievements'

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: string) => fallback ?? key
  })
}))

const makeAchievement = (
  overrides: Partial<GameAchievement> = {}
): GameAchievement => ({
  achievement_id: '1',
  achievement_key: 'KEY',
  visible: false,
  name: 'Secret name',
  description: 'Secret description',
  image_url_unlocked: 'unlocked.png',
  image_url_locked: 'locked.png',
  rarity: 5,
  date_unlocked: null,
  rarity_level_description: 'Rare',
  rarity_level_slug: 'rare',
  ...overrides
})

describe('Achievements', () => {
  it('conceals hidden achievements until they are clicked', async () => {
    const user = userEvent.setup()
    render(<Achievements achievements={[makeAchievement()]} />)

    const card = screen.getByRole('button', { name: /Hidden achievement/ })
    expect(card.textContent).toContain('Click to reveal')
    expect(screen.queryByText(/Secret/)).toBeNull()

    await user.click(card)
    expect(screen.getByText('Secret name')).toBeTruthy()
    expect(screen.getByText('Secret description')).toBeTruthy()
    expect(card.getAttribute('aria-expanded')).toBe('true')

    await user.click(card)
    expect(screen.queryByText(/Secret/)).toBeNull()
  })

  it('can be revealed with the keyboard', async () => {
    const user = userEvent.setup()
    render(<Achievements achievements={[makeAchievement()]} />)
    await user.tab()
    await user.keyboard('{Enter}')
    expect(screen.getByText('Secret name')).toBeTruthy()
  })

  it('only reveals the clicked achievement', async () => {
    const user = userEvent.setup()
    render(
      <Achievements
        achievements={[
          makeAchievement({ achievement_id: '1', name: 'First', rarity: 9 }),
          makeAchievement({ achievement_id: '2', name: 'Second', rarity: 1 })
        ]}
      />
    )
    await user.click(screen.getAllByRole('button')[0])
    expect(screen.getByText('First')).toBeTruthy()
    expect(screen.queryByText('Second')).toBeNull()
  })

  it('explains a missing description', async () => {
    const user = userEvent.setup()
    render(
      <Achievements achievements={[makeAchievement({ description: '' })]} />
    )
    await user.click(screen.getByRole('button'))
    expect(
      screen.getByText('The store does not provide a description')
    ).toBeTruthy()
  })

  it.each([
    ['visible', { visible: true }],
    ['unlocked', { date_unlocked: '2026-01-01T00:00:00+0000' }]
  ])('shows %s achievements right away', (_, overrides) => {
    render(<Achievements achievements={[makeAchievement(overrides)]} />)
    expect(screen.getByText('Secret name')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })
})
