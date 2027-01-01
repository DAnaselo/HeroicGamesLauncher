import { GameAchievement } from 'common/types'
import { createCometAchievementListener } from '../comet'
import { achievementPopupsEnabled, showAchievementPopup } from '../popup'

jest.mock('../popup', () => ({
  achievementPopupsEnabled: jest.fn(),
  showAchievementPopup: jest.fn()
}))
jest.mock('backend/logger', () => ({
  logWarning: jest.fn(),
  LogPrefix: {}
}))

const showMock = jest.mocked(showAchievementPopup)
const enabledMock = jest.mocked(achievementPopupsEnabled)

const PREFIX = '[2026-10-28T14:57:30Z INFO  comet::api::handlers::utils] '
const definition = {
  achievement_key: 'ACH_1',
  name: 'Localized name'
} as GameAchievement

const flush = async () => new Promise((resolve) => setImmediate(resolve))

describe('createCometAchievementListener', () => {
  beforeEach(() => enabledMock.mockReturnValue(true))

  it('shows the definition of the unlocked achievement', async () => {
    const listener = createCometAchievementListener(async () =>
      Promise.resolve([definition])
    )
    listener(`${PREFIX}Unlocking achievement ACH_1, First, steps\n`)
    await flush()
    expect(showMock.mock.calls).toEqual([[definition]])
  })

  it('handles lines split across chunks and several lines per chunk', async () => {
    const listener = createCometAchievementListener(async () =>
      Promise.resolve([definition])
    )
    listener(`${PREFIX}Got achievements\n${PREFIX}Unlocking achie`)
    listener(`vement ACH_1, Name\r\n${PREFIX}Uploading new achievements\n`)
    await flush()
    expect(showMock).toHaveBeenCalledTimes(1)
  })

  it('falls back to the logged name if the definitions are unavailable', async () => {
    const listener = createCometAchievementListener(async () =>
      Promise.reject(new Error('offline'))
    )
    listener(`${PREFIX}Unlocking achievement ACH_2, Veni, vidi, vici\n`)
    await flush()
    expect(showMock).toHaveBeenCalledWith(
      expect.objectContaining({
        achievement_key: 'ACH_2',
        name: 'Veni, vidi, vici'
      })
    )
  })

  it('does nothing if popups are disabled', async () => {
    enabledMock.mockReturnValue(false)
    const getAchievements = jest.fn()
    const listener = createCometAchievementListener(getAchievements)
    listener(`${PREFIX}Unlocking achievement ACH_1, Name\n`)
    await flush()
    expect(getAchievements).not.toHaveBeenCalled()
    expect(showMock).not.toHaveBeenCalled()
  })
})
