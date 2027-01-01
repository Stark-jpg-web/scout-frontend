import { useTranslation } from 'react-i18next'
import './Badges.css'

export default function BadgePill({ badge }) {
  const { i18n } = useTranslation()
  if (!badge) return null
  const lang = i18n.language.startsWith('ar') ? 'ar' : 'en'
  const name = badge.name?.[lang] || badge.name?.en || ''
  const edition = badge.editionNumber
    ? ` #${String(badge.editionNumber).padStart(2, '0')}/50`
    : ''
  return (
    <span
      className="scout-badge"
      data-rarity={badge.rarity}
      title={badge.description?.[lang]}
    >
      <span aria-hidden="true">
        {badge.key === 'scout' ? (
          <img
            src="/scout-mark.webp"
            alt=""
            width="18"
            height="18"
            className="rounded-full"
          />
        ) : (
          badge.icon
        )}
      </span>
      <span>
        {name}
        {edition}
        <small>{badge.description?.[lang]}</small>
      </span>
    </span>
  )
}
