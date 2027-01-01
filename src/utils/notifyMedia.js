export function notifyMedia(message, media, tone = 'success', userId) {
  window.dispatchEvent(
    new CustomEvent('scout-media-notice', {
      detail: {
        message,
        title:
          media?.title ||
          media?.name ||
          media?.original_title ||
          media?.original_name ||
          '',
        tone,
        userId,
      },
    })
  )
}
