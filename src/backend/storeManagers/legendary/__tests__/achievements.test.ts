import axios from 'axios'
import { LegendaryUser } from '../user'
import { getEpicAchievements } from '../achievements'

jest.mock('axios')
jest.mock('../user', () => ({ LegendaryUser: { getAuthToken: jest.fn() } }))

const postMock = jest.mocked(axios.post)
const getAuthTokenMock = jest.spyOn(LegendaryUser, 'getAuthToken')

const definitions = {
  Achievement: {
    productAchievementsRecordBySandbox: {
      productId: 'product',
      achievements: ['A', 'B'].map((name) => ({
        achievement: {
          name,
          hidden: false,
          unlockedDisplayName: `${name} unlocked`,
          unlockedDescription: '',
          lockedDisplayName: `${name} locked`,
          lockedDescription: '',
          unlockedIconLink: '',
          lockedIconLink: '',
          XP: 50,
          rarity: { percent: 36 }
        }
      }))
    }
  }
}
const progress = (productAchievements: unknown) => ({
  PlayerProfile: { playerProfile: { productAchievements } }
})
const success = progress({
  __typename: 'PlayerProductAchievementsResponseSuccess',
  data: {
    playerAchievements: [
      {
        playerAchievement: {
          achievementName: 'A',
          unlocked: true,
          unlockDate: '2026-08-15T10:30:00.000Z'
        }
      },
      {
        playerAchievement: {
          achievementName: 'B',
          unlocked: false,
          unlockDate: null
        }
      }
    ]
  }
})
const refused = progress({ __typename: 'ServiceError' })

const respond = (...responses: unknown[]) =>
  responses.forEach((data) =>
    postMock.mockResolvedValueOnce({ data: { data } })
  )
const authorizationOf = (call: number) =>
  (postMock.mock.calls[call][2]?.headers as Record<string, string>)
    .Authorization

describe('getEpicAchievements', () => {
  beforeEach(() => {
    getAuthTokenMock.mockResolvedValue({
      accessToken: 'token',
      accountId: 'account'
    })
  })

  it('merges definitions and progress, and caches only definitions', async () => {
    respond(definitions, success, success)
    const achievements = await getEpicAchievements('sandbox-1', 'en')

    expect(achievements).toMatchObject([
      {
        achievement_id: 'A',
        name: 'A unlocked',
        date_unlocked: '2026-08-15T10:30:00.000Z',
        rarity: 36
      },
      { achievement_id: 'B', name: 'B locked', date_unlocked: null }
    ])
    expect(authorizationOf(1)).toBeUndefined()

    await getEpicAchievements('sandbox-1', 'en')
    expect(postMock).toHaveBeenCalledTimes(3)
  })

  it('retries with the token if the profile is not public', async () => {
    respond(definitions, refused, success)
    expect(await getEpicAchievements('sandbox-2', 'en')).toHaveLength(2)
    expect(authorizationOf(2)).toBe('Bearer token')
  })

  it('returns null if the progress is not available at all', async () => {
    respond(definitions, refused, refused)
    expect(await getEpicAchievements('sandbox-3', 'en')).toBeNull()
  })

  it('returns an empty list for games without achievements', async () => {
    respond({
      Achievement: {
        productAchievementsRecordBySandbox: {
          productId: null,
          achievements: null
        }
      }
    })
    expect(await getEpicAchievements('sandbox-4', 'en')).toEqual([])
  })
})
