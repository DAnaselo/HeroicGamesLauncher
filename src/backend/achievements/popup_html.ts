import { GameAchievement } from 'common/types'

export const POPUP_WIDTH = 380
export const POPUP_HEIGHT = 104

const escapeHtml = (text: string) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')

/**
 * Builds the popup document. All texts come from the stores' servers, so they
 * are escaped, and the CSP only allows inline styles, https images and the
 * embedded sound.
 */
export function buildPopupHtml(
  achievement: Pick<
    GameAchievement,
    'name' | 'description' | 'image_url_unlocked'
  >,
  heading: string,
  soundUrl?: string
): string {
  const icon = achievement.image_url_unlocked.startsWith('https://')
    ? `<img src="${escapeHtml(achievement.image_url_unlocked)}" alt="">`
    : '<span class="trophy">🏆</span>'

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https:; media-src data:; style-src 'unsafe-inline'">
<style>
  * { box-sizing: border-box; margin: 0; }
  html, body { height: 100%; overflow: hidden; background: transparent; }
  body { padding: 8px; font-family: system-ui, sans-serif; }
  .popup {
    display: flex; align-items: center; gap: 14px;
    height: 100%; padding: 12px 16px 12px 12px;
    color: #f5f6fa; background: #14161df2;
    border: 1px solid #ffffff24; border-radius: 12px;
    opacity: 0;
  }
  .icon {
    flex: none; display: grid; place-items: center;
    width: 62px; height: 62px; overflow: hidden;
    background: #ffffff14; border-radius: 8px;
  }
  .icon img { width: 100%; height: 100%; object-fit: cover; }
  .trophy { font-size: 32px; }
  .text { min-width: 0; flex: 1; }
  .text > * {
    overflow: hidden; white-space: nowrap; text-overflow: ellipsis;
  }
  .heading { font-size: 12px; color: #ffc857; }
  .name { font-size: 16px; font-weight: 600; line-height: 1.5; }
  .description { font-size: 13px; color: #b9bdc9; }
</style>
</head>
<body>
<div class="popup">
  <div class="icon">${icon}</div>
  <div class="text">
    <div class="heading" dir="auto">${escapeHtml(heading)}</div>
    <div class="name" dir="auto">${escapeHtml(achievement.name)}</div>
    <div class="description" dir="auto">${escapeHtml(achievement.description)}</div>
  </div>
</div>
${soundUrl ? `<audio src="${escapeHtml(soundUrl)}" autoplay></audio>` : ''}
</body>
</html>`
}

/** Applied once the window is on screen, so the entrance is actually seen. */
export function buildRevealCss(durationMs: number, animate: boolean): string {
  if (!animate) return '.popup { opacity: 1 !important; }'

  return `
    @keyframes in { from { opacity: 0; transform: translateY(24px); } to { opacity: 1; transform: none; } }
    @keyframes out { from { opacity: 1; } to { opacity: 0; } }
    .popup {
      animation: in 250ms ease-out both,
        out 250ms ease-in ${durationMs - 250}ms forwards;
    }`
}
