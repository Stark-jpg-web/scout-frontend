// TMDB IDs are unique within a media type. Saved TV snapshots also have a title.
export function getMediaType(media, fallback = 'movie') {
  if (media?.media_type) return media.media_type
  if (media?.title || media?.original_title) return 'movie'
  if (media?.name || media?.original_name || media?.first_air_date) return 'tv'
  return fallback
}

export function mediaKey(media) {
  return media?.id ? `${getMediaType(media)}:${media.id}` : null
}
