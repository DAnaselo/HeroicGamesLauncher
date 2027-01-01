import axios from 'axios'

import { GameAchievement } from 'common/types'
import { toIntlLocale } from 'common/utils'
import { LegendaryUser } from './user'

interface EpicAchievement {
  name: string
  hidden: boolean
  unlockedDisplayName: string
  unlockedDescription: string
  lockedDisplayName: string
  lockedDescription: string
  unlockedIconLink: string
  lockedIconLink: string
  XP: number
  rarity: { percent: number } | null
}

interface DefinitionsResponse {
  Achievement: {
    productAchievementsRecordBySandbox: {
      productId: string | null
      achievements: { achievement: EpicAchievement }[] | null
    } | null
  }
}

interface ProgressResponse {
  PlayerProfile: {
    playerProfile: {
      productAchievements: {
        __typename: string
        data?: {
          playerAchievements:
            | {
                playerAchievement: {
                  achievementName: string
                  unlocked: boolean
                  unlockDate: string | null
                }
              }[]
            | null
        }
      } | null
    } | null
  }
}

interface Definitions {
  productId: string
  achievements: EpicAchievement[]
}

const DEFINITIONS_QUERY = `query ($sandboxId: String!, $locale: String!) {
  Achievement {
    productAchievementsRecordBySandbox(sandboxId: $sandboxId, locale: $locale) {
      productId
      achievements {
        achievement {
          name
          hidden
          unlockedDisplayName
          unlockedDescription
          lockedDisplayName
          lockedDescription
          unlockedIconLink
          lockedIconLink
          XP
          rarity { percent }
        }
      }
    }
  }
}`

const PROGRESS_QUERY = `query ($accountId: String!, $productId: String!) {
  PlayerProfile {
    playerProfile(epicAccountId: $accountId) {
      productAchievements(productId: $productId) {
        __typename
        ... on PlayerProductAchievementsResponseSuccess {
          data {
            playerAchievements {
              playerAchievement { achievementName unlocked unlockDate }
            }
          }
        }
      }
    }
  }
}`

// These rarely change, unlike the progress, which is always requested anew
const definitionsCache = new Map<string, Definitions | null>()

async function query<T>(
  query: string,
  variables: Record<string, string>,
  accessToken?: string
): Promise<T | undefined> {
  const response = await axios.post<{ data?: T }>(
    'https://launcher.store.epicgames.com/graphql',
    { query, variables },
    {
      headers: {
        'Content-Type': 'application/json',
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) EpicGamesLauncher',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {})
      },
      timeout: 15 * 1000
    }
  )
  return response.data.data
}

async function getDefinitions(
  sandboxId: string,
  language: string
): Promise<Definitions | null> {
  const locale = language === 'zh_Hans' ? 'zh-CN' : toIntlLocale(language)
  const cacheKey = `${sandboxId}:${locale}`
  const cached = definitionsCache.get(cacheKey)
  if (cached !== undefined) return cached

  const data = await query<DefinitionsResponse>(DEFINITIONS_QUERY, {
    sandboxId,
    locale
  })
  if (!data?.Achievement) throw new Error('Epic sent no achievement data')

  const record = data.Achievement.productAchievementsRecordBySandbox
  const definitions =
    record?.productId && record.achievements?.length
      ? {
          productId: record.productId,
          achievements: record.achievements.map((a) => a.achievement)
        }
      : null
  definitionsCache.set(cacheKey, definitions)
  return definitions
}

/** @returns Unlock dates by achievement name, `null` if Epic won't tell */
async function getUnlockDates(
  productId: string,
  accountId: string,
  accessToken?: string
): Promise<Map<string, string> | null> {
  const data = await query<ProgressResponse>(
    PROGRESS_QUERY,
    { accountId, productId },
    accessToken
  )
  const progress = data?.PlayerProfile?.playerProfile?.productAchievements
  if (progress?.__typename !== 'PlayerProductAchievementsResponseSuccess') {
    return null
  }

  return new Map(
    (progress.data?.playerAchievements ?? [])
      .map((a) => a.playerAchievement)
      .filter((a) => a.unlocked)
      .map((a) => [a.achievementName, a.unlockDate ?? ''])
  )
}

/**
 * @returns The game's achievements (empty if it has none), or `null` if the
 * progress is not available. Epic answers the same for private profiles and for
 * players who haven't unlocked anything yet.
 */
export async function getEpicAchievements(
  sandboxId: string,
  language: string
): Promise<GameAchievement[] | null> {
  const definitions = await getDefinitions(sandboxId, language)
  if (!definitions) return []

  const auth = await LegendaryUser.getAuthToken()
  if (!auth) return null

  const { productId, achievements } = definitions
  // Public profiles can be read anonymously. Try that first, as Epic fails
  // the whole request if it doesn't accept the token.
  const unlockDates =
    (await getUnlockDates(productId, auth.accountId)) ??
    (await getUnlockDates(productId, auth.accountId, auth.accessToken))
  if (!unlockDates) return null

  return achievements.map((a) => {
    const unlockDate = unlockDates.get(a.name)
    const isUnlocked = unlockDate !== undefined
    return {
      achievement_id: a.name,
      achievement_key: a.name,
      visible: !a.hidden,
      name: isUnlocked ? a.unlockedDisplayName : a.lockedDisplayName,
      description: isUnlocked ? a.unlockedDescription : a.lockedDescription,
      image_url_unlocked: a.unlockedIconLink,
      image_url_locked: a.lockedIconLink,
      rarity: a.rarity?.percent ?? 0,
      date_unlocked: unlockDate ?? null,
      rarity_level_description: `${a.XP} XP`,
      rarity_level_slug: ''
    }
  })
}
