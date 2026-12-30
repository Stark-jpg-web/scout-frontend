export function avatarUrl(path) {
  if (
    typeof path === 'string' &&
    /^https:\/\/res\.cloudinary\.com\/[a-zA-Z0-9_-]+\/image\/upload\/[a-zA-Z0-9_./,-]+\.webp$/.test(
      path
    )
  )
    return path
  if (!path || !/^\/img\/avatars\/[a-f0-9-]+\.webp$/.test(path)) return ''
  const api = import.meta.env.VITE_API_BASE_URL || '/api/v1'
  return new URL(path, new URL(api, window.location.origin)).href
}

export function uploadAvatar(file, crop, onProgress) {
  return new Promise((resolve, reject) => {
    const api = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(
      /\/$/,
      ''
    )
    const request = new XMLHttpRequest()
    request.open('PATCH', `${api}/users/me/avatar?${new URLSearchParams(crop)}`)
    request.withCredentials = true
    request.setRequestHeader('Content-Type', file.type)
    request.upload.onprogress = (event) => {
      if (event.lengthComputable)
        onProgress(Math.round((event.loaded / event.total) * 100))
    }
    request.onload = () => {
      let result
      try {
        result = JSON.parse(request.responseText)
      } catch {
        reject(new Error('Upload failed'))
        return
      }
      if (request.status >= 200 && request.status < 300) resolve(result)
      else reject(new Error(result.message || 'Upload failed'))
    }
    request.onerror = () => reject(new Error('Unable to upload image'))
    request.send(file)
  })
}
