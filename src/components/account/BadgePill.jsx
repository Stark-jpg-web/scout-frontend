import { useTranslation } from 'react-i18next'
import {
  FaAward,
  FaCompass,
  FaFilm,
  FaHeart,
  FaPenNib,
  FaShieldAlt,
  FaStar,
  FaSun,
  FaTicketAlt,
  FaTrophy,
  FaTv,
} from 'react-icons/fa'
import './Badges.css'

const BADGE_ICONS = {
  'scouts-family': FaHeart,
  'early-bird': FaSun,
  admin: FaShieldAlt,
  'first-take': FaFilm,
  'movie-buff': FaTicketAlt,
  'binge-watcher': FaTv,
  critic: FaPenNib,
  collector: FaTicketAlt,
  explorer: FaCompass,
  cinephile: FaTrophy,
  veteran: FaStar,
}

export default function BadgePill({ badge }) {
  const { i18n } = useTranslation()
  if (!badge) return null
  const lang = i18n.language.startsWith('ar') ? 'ar' : 'en'
  const name = badge.name?.[lang] || badge.name?.en || ''
  const edition = badge.editionNumber
    ? ` #${String(badge.editionNumber).padStart(2, '0')}/50`
    : ''
  const Icon = BADGE_ICONS[badge.key] || FaAward
  return (
    <span
      className="scout-badge"
      data-rarity={badge.rarity}
      title={badge.description?.[lang]}
    >
      <span className="scout-badge-symbol" aria-hidden="true">
        {badge.key === 'scout' ? (
          <img src="/scout-mark.webp" alt="" width="18" height="18" />
        ) : (
          <Icon />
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
