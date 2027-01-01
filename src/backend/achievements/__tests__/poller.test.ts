import { GameAchievement } from 'common/types'
import { pollAchievements } from '../poller'
import { showAchievementPopup } from '../popup'

jest.mock('../popup', () => ({ showAchievementPopup: jest.fn() }))
jest.mock('backend/logger', () => ({ logDebug: jest.fn(), LogPrefix: {} }))

const showMock = jest.mocked(showAchievementPopup)
const shownIds = () => showMock.mock.calls.map(([a]) => a.achievement_id)

const achievement = (id: string, date: string | null = null) =>
  ({ achievement_id: id, date_unlocked: date }) as GameAchievement

const OLD = '2026-01-01T00:00:00.000Z'
const START = '2027-01-01T12:00:00.000Z'
const DURING = '2027-01-01T12:10:00.000Z'

describe('pollAchievements', () => {
  const get = jest.fn<Promise<GameAchievement[] | null>, []>()
  const nextPoll = async () => jest.advanceTimersByTimeAsync(30_000)

  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(START) })
  })
  afterEach(() => jest.useRealTimers())

  it('only shows achievements unlocked since the game started, once', async () => {
    get.mockResolvedValue([achievement('a', OLD), achievement('b')])
    const stop = pollAchievements(get)
    await nextPoll()
    expect(shownIds()).toEqual([])

    get.mockResolvedValue([achievement('a', OLD), achievement('b', DURING)])
    await nextPoll()
    await nextPoll()
    expect(shownIds()).toEqual(['b'])
    await stop()
    expect(shownIds()).toEqual(['b'])
  })

  it('shows the first unlock when there was no progress before', async () => {
    get.mockResolvedValue(null)
    const stop = pollAchievements(get)
    await nextPoll()
    get.mockResolvedValue([achievement('a', OLD), achievement('b', DURING)])
    await nextPoll()
    expect(shownIds()).toEqual(['b'])
    await stop()
  })

  it('keeps going after a failed request', async () => {
    get.mockResolvedValueOnce([achievement('a')])
    get.mockRejectedValueOnce(new Error('timeout'))
    get.mockResolvedValue([achievement('a', DURING)])
    const stop = pollAchievements(get)
    await nextPoll()
    await nextPoll()
    expect(shownIds()).toEqual(['a'])
    await stop()
  })

  it('checks a last time when stopped, then never again', async () => {
    get.mockResolvedValueOnce([achievement('a')])
    get.mockResolvedValue([achievement('a', DURING)])
    const stop = pollAchievements(get)
    await stop()
    expect(shownIds()).toEqual(['a'])
    await jest.advanceTimersByTimeAsync(300_000)
    expect(get).toHaveBeenCalledTimes(2)
  })

  it('stops if the game has no achievements', async () => {
    get.mockResolvedValue([])
    const stop = pollAchievements(get)
    await jest.advanceTimersByTimeAsync(300_000)
    await stop()
    expect(get).toHaveBeenCalledTimes(1)
  })
})
