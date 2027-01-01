import { GameAchievement } from 'common/types'
import { LogPrefix, logWarning } from 'backend/logger'
import { achievementPopupsEnabled, showAchievementPopup } from './popup'

// Logged by Comet as soon as the game unlocks something, for example
// [2026-10-28T14:57:30Z INFO  comet::api::handlers::utils] Unlocking achievement KEY, Name
const UNLOCK_MESSAGE = /\] Unlocking achievement (.+)$/

/**
 * Creates a consumer for Comet's output which announces unlocked achievements.
 * Comet reports unlocks immediately, but uploads them to GOG with a delay, so
 * GOG's API is only used for the texts and icons.
 */
export function createCometAchievementListener(
  getAchievements: () => Promise<GameAchievement[]>
): (data: string) => void {
  if (!achievementPopupsEnabled()) return () => undefined

  const definitions = getAchievements().catch((error) => {
    logWarning(['Could not load GOG achievements:', error], LogPrefix.Gog)
    return []
  })

  const onUnlock = async (message: string) => {
    const known = (await definitions).find(({ achievement_key }) =>
      message.startsWith(`${achievement_key}, `)
    )
    const separator = message.indexOf(', ')

    showAchievementPopup(
      known ?? {
        achievement_id: '',
        achievement_key: message.slice(0, separator),
        visible: true,
        name: message.slice(separator + 2),
        description: '',
        image_url_unlocked: '',
        image_url_locked: '',
        rarity: 0,
        date_unlocked: null,
        rarity_level_description: '',
        rarity_level_slug: ''
      }
    )
  }

  let pending = ''
  return (data) => {
    // A chunk may end in the middle of a line
    const lines = (pending + data).split(/\r?\n/)
    pending = lines.pop() ?? ''

    for (const line of lines) {
      const message = UNLOCK_MESSAGE.exec(line)?.[1]
      if (message?.includes(', ')) void onUnlock(message)
    }
  }
}
