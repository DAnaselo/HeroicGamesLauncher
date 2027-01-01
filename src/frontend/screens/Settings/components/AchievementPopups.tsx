import { useContext } from 'react'
import { useTranslation } from 'react-i18next'
import { ToggleSwitch } from 'frontend/components/UI'
import useSetting from 'frontend/hooks/useSetting'
import SettingsContext from '../SettingsContext'

const AchievementPopups = () => {
  const { t } = useTranslation()
  const { isDefault } = useContext(SettingsContext)
  const [achievementPopups, setAchievementPopups] = useSetting(
    'achievementPopups',
    true
  )

  if (!isDefault) {
    return <></>
  }

  return (
    <ToggleSwitch
      htmlId="achievementPopups"
      value={achievementPopups}
      handleChange={() => setAchievementPopups(!achievementPopups)}
      title={t('setting.achievementPopups.title', 'Show achievement pop-ups')}
      description={t(
        'setting.achievementPopups.description',
        'Show a pop-up when you unlock an achievement in a GOG or Epic game'
      )}
    />
  )
}

export default AchievementPopups
