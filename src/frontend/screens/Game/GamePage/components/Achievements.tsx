import { GameAchievement } from 'common/types'
import classNames from 'classnames'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

interface Props {
  achievements: GameAchievement[]
}

const rarityFormatter = new Intl.NumberFormat(undefined, {
  style: 'percent',
  maximumFractionDigits: 2
})

const Achievement = ({ achievement }: { achievement: GameAchievement }) => {
  const { t } = useTranslation('gamepage')
  const [isRevealed, setIsRevealed] = useState(false)

  const isUnlocked = Boolean(achievement.date_unlocked)
  const isSecret = !isUnlocked && !achievement.visible
  const isConcealed = isSecret && !isRevealed

  const name = isConcealed
    ? t('game.hiddenAchievement.title', 'Hidden achievement')
    : achievement.name

  let description = achievement.description
  if (isConcealed) {
    description = t('game.hiddenAchievement.reveal', 'Click to reveal')
  } else if (isSecret && !description) {
    description = t(
      'game.hiddenAchievement.noDescription',
      'The store does not provide a description'
    )
  }

  // Spans rather than divs, as buttons can't contain block elements
  const content = (
    <>
      <span
        className={`achievement-icon rarity-${achievement.rarity_level_slug}`}
      >
        <img
          src={
            isUnlocked
              ? achievement.image_url_unlocked
              : achievement.image_url_locked
          }
          alt=""
        />
      </span>
      <span className="achievement-text">
        <span className="achievement-title">{name}</span>
        <span className="achievement-desc">{description}</span>
        <span className="achievement-rarity">
          {achievement.rarity_level_description} ·{' '}
          {rarityFormatter.format(achievement.rarity / 100)}
        </span>
      </span>
    </>
  )

  const className = classNames('achievement-item', {
    unlocked: isUnlocked,
    locked: !isUnlocked,
    'hidden-achievement': isConcealed
  })

  // Only achievements the store keeps secret can be toggled
  return isSecret ? (
    <button
      type="button"
      className={className}
      aria-expanded={isRevealed}
      onClick={() => setIsRevealed(!isRevealed)}
    >
      {content}
    </button>
  ) : (
    <div className={className}>{content}</div>
  )
}

const Achievements = ({ achievements }: Props) => {
  const sortedAchievements = useMemo(() => {
    const unlocked = achievements
      .filter((x) => x.date_unlocked !== null)
      .sort(
        (a, b) =>
          new Date(b.date_unlocked || '').getTime() -
          new Date(a.date_unlocked || '').getTime()
      )
    const locked = achievements
      .filter((x) => x.date_unlocked === null)
      .sort((a, b) => b.rarity - a.rarity)

    return [...unlocked, ...locked]
  }, [achievements])

  return (
    <div className="achievement-container">
      {sortedAchievements.map((x) => (
        <Achievement achievement={x} key={x.achievement_id} />
      ))}
    </div>
  )
}

export default Achievements
