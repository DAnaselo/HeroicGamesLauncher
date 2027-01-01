import { app, BrowserWindow, screen } from 'electron'
import { readFile } from 'fs/promises'
import { t } from 'i18next'

import { GameAchievement } from 'common/types'
import { GlobalConfig } from 'backend/config'
import {
  isLinux,
  isMac,
  isSteamDeckGameMode
} from 'backend/constants/environment'
import { achievementSoundPath } from 'backend/constants/paths'
import { notify } from 'backend/dialog/dialog'
import { LogPrefix, logInfo, logWarning } from 'backend/logger'
import {
  buildPopupHtml,
  buildRevealCss,
  POPUP_HEIGHT,
  POPUP_WIDTH
} from './popup_html'

const POPUP_DURATION = 6000
const LOAD_TIMEOUT = 3000
const SCREEN_MARGIN = 16

const queue: GameAchievement[] = []
let showing = false

const sleep = async (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms))

async function getSoundUrl(): Promise<string | undefined> {
  try {
    const sound = await readFile(achievementSoundPath, 'base64')
    return `data:audio/wav;base64,${sound}`
  } catch (error) {
    logWarning(['Could not load achievement sound:', error], LogPrefix.Backend)
    return undefined
  }
}

export function achievementPopupsEnabled(): boolean {
  // Gamescope only composites the game, so neither popups nor notifications
  // can be seen there
  return (
    !isSteamDeckGameMode &&
    GlobalConfig.get().getSettings().achievementPopups !== false
  )
}

/**
 * Wayland does not let clients position their windows or keep them on top, so
 * the desktop's own notifications are used there instead.
 */
function isNativeWayland(): boolean {
  return (
    isLinux &&
    Boolean(process.env.WAYLAND_DISPLAY) &&
    app.commandLine.getSwitchValue('ozone-platform') !== 'x11'
  )
}

async function showPopupWindow(achievement: GameAchievement) {
  // The cursor is the best hint for which display the game is on
  const { workArea } = screen.getDisplayNearestPoint(
    screen.getCursorScreenPoint()
  )

  const window = new BrowserWindow({
    width: POPUP_WIDTH,
    height: POPUP_HEIGHT,
    x: workArea.x + workArea.width - POPUP_WIDTH - SCREEN_MARGIN,
    y: workArea.y + workArea.height - POPUP_HEIGHT - SCREEN_MARGIN,
    show: false,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    // Never take input away from the game
    focusable: false,
    skipTaskbar: true,
    // Lets the window float above fullscreen apps on macOS
    ...(isMac ? { type: 'panel' } : {}),
    webPreferences: {
      javascript: false,
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      partition: 'achievement-popup',
      // The sound plays without the user ever interacting with the popup
      autoplayPolicy: 'no-user-gesture-required'
    }
  })

  try {
    window.setIgnoreMouseEvents(true)
    window.setAlwaysOnTop(true, 'screen-saver')
    if (isMac) {
      window.setVisibleOnAllWorkspaces(true, {
        visibleOnFullScreen: true,
        // Otherwise Heroic's dock icon and windows flicker
        skipTransformProcessType: true
      })
    }

    const html = buildPopupHtml(
      achievement,
      t('notify.achievement.unlocked', 'Achievement unlocked'),
      await getSoundUrl()
    )
    // Loading also waits for the icon; don't let a slow server hold the popup
    await Promise.race([
      window.loadURL(
        `data:text/html;charset=utf-8,${encodeURIComponent(html)}`
      ),
      sleep(LOAD_TIMEOUT)
    ])

    window.showInactive()
    await window.webContents.insertCSS(
      buildRevealCss(
        POPUP_DURATION,
        !GlobalConfig.get().getSettings().disableAnimations
      )
    )
    await sleep(POPUP_DURATION)
  } finally {
    if (!window.isDestroyed()) window.destroy()
  }
}

async function processQueue() {
  if (showing) return
  showing = true

  let achievement: GameAchievement | undefined
  while ((achievement = queue.shift())) {
    try {
      await showPopupWindow(achievement)
    } catch (error) {
      logWarning(
        ['Could not show achievement popup, using a notification:', error],
        LogPrefix.Backend
      )
      notifyAchievement(achievement)
    }
  }

  showing = false
}

function notifyAchievement({ name, description }: GameAchievement) {
  notify({
    title: `${t('notify.achievement.unlocked', 'Achievement unlocked')}: ${name}`,
    body: description
  })
}

/** Announces an unlocked achievement. Popups are shown one after another. */
export function showAchievementPopup(achievement: GameAchievement) {
  if (!achievementPopupsEnabled()) return

  logInfo(`Achievement unlocked: ${achievement.name}`, LogPrefix.Backend)

  if (isNativeWayland()) {
    notifyAchievement(achievement)
    return
  }

  queue.push(achievement)
  void processQueue()
}
