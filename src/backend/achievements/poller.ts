import { GameAchievement } from 'common/types'
import { LogPrefix, logDebug } from 'backend/logger'
import { showAchievementPopup } from './popup'

const POLL_INTERVAL = 30 * 1000
// Tolerated difference between our clock and the store's
const CLOCK_TOLERANCE = 60 * 1000

/**
 * Announces achievements unlocked while a game is running, for stores which
 * don't tell us about unlocks.
 *
 * @param getAchievements Returns the achievements with the player's current
 * progress, `null` if the progress is not available (yet), or an empty list if
 * the game has none
 * @returns Stops polling after checking a last time
 */
export function pollAchievements(
  getAchievements: () => Promise<GameAchievement[] | null>
): () => Promise<void> {
  const startTime = Date.now() - CLOCK_TOLERANCE
  let known: Set<string> | undefined
  let stopped = false
  let timer: NodeJS.Timeout | undefined

  const check = async () => {
    let achievements: GameAchievement[] | null
    try {
      achievements = await getAchievements()
    } catch (error) {
      logDebug(['Could not check achievements:', error], LogPrefix.Backend)
      return
    }
    if (!achievements) return
    if (!achievements.length) {
      stopped = true
      return
    }

    const unlocked = achievements.filter((a) => a.date_unlocked !== null)
    for (const achievement of unlocked) {
      // Without an earlier result to compare to, only the date can tell
      // whether this was unlocked in this session
      const isNew = known
        ? !known.has(achievement.achievement_id)
        : Date.parse(achievement.date_unlocked!) >= startTime
      if (isNew) showAchievementPopup(achievement)
    }
    known = new Set([
      ...(known ?? []),
      ...unlocked.map((a) => a.achievement_id)
    ])
  }

  let running = Promise.resolve()
  const run = async () => {
    running = check()
    await running
    if (!stopped) timer = setTimeout(() => void run(), POLL_INTERVAL)
  }
  void run()

  return async () => {
    if (stopped) return
    stopped = true
    clearTimeout(timer)
    await running
    await check()
  }
}
