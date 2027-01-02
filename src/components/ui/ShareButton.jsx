import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FaShareAlt } from 'react-icons/fa'
import { discussionPath } from '../../hooks/useEpisodeRatings'
import { useSession } from '../../hooks/useSession'

export default function ShareButton({
  media,
  username,
  profileName,
  commentId,
  replyId,
  compact = false,
  iconOnly = false,
}) {
  const { i18n } = useTranslation()
  const ar = i18n.language.startsWith('ar')
  const { data: user } = useSession()
  const [notice, setNotice] = useState('')
  const name =
    user?.firstName || user?.username || (ar ? 'عضو Scout' : 'a Scout member')
  const title = media?.title || media?.name || ''
  const path = media
    ? discussionPath(
        media,
        media.media_type || (media.name && !media.title ? 'tv' : 'movie')
      )
    : `/u/${encodeURIComponent(username)}`
  const destination = new URL(path, window.location.origin)
  if (commentId) destination.searchParams.set('comment', commentId)
  if (replyId) destination.searchParams.set('reply', replyId)
  const url = destination.href
  const text = media
    ? ar
      ? `مرحباً! دعاك ${name} لمراجعة «${title}» على Scout. ما رأيك؟ 🍿`
      : `Hey! ${name} invited you to review ${title} on Scout. What’s your take? 🍿`
    : ar
      ? `اكتشف ذوق ${profileName || username} السينمائي على Scout 🎬`
      : `Explore ${profileName || username}’s cinema corner on Scout 🎬`
  const share = async (event) => {
    event.stopPropagation()
    setNotice('')
    try {
      if (navigator.share)
        await navigator.share({
          title: media ? `${title} — Scout` : 'Scout profile',
          text,
          url,
        })
      else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(`${text}\n${url}`)
        setNotice(ar ? 'تم نسخ الدعوة والرابط' : 'Invitation and link copied')
      } else setNotice(`${text} ${url}`)
    } catch (error) {
      if (error.name !== 'AbortError') setNotice(`${text} ${url}`)
    }
  }
  if (iconOnly) {
    return (
      <span className="profile-share-control">
        <button
          type="button"
          className="profile-share-icon"
          onClick={share}
          aria-label={ar ? 'مشاركة' : 'Share'}
          title={ar ? 'مشاركة' : 'Share'}
        >
          <FaShareAlt aria-hidden="true" />
        </button>
        {notice && (
          <span role="status" className="profile-share-notice">
            {notice}
          </span>
        )}
      </span>
    )
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        className={compact ? 'community-share-small' : 'profile-button'}
        onClick={share}
        aria-label={ar ? 'مشاركة' : 'Share'}
      >
        ↗ {!compact && (ar ? 'مشاركة' : 'Share')}
      </button>
      {notice && (
        <span role="status" className="text-xs text-muted break-all">
          {notice}
        </span>
      )}
    </span>
  )
}
