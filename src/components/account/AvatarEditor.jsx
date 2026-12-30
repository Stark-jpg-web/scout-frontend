import { useEffect, useState } from 'react'
import { uploadAvatar } from '../../services/profileApi'

export default function AvatarEditor({
  user,
  label,
  run,
  busy,
  saved,
  onDirty,
}) {
  const [file, setFile] = useState(null)
  const [url, setUrl] = useState('')
  const [zoom, setZoom] = useState(1)
  const [x, setX] = useState(50)
  const [y, setY] = useState(50)
  const [dimensions, setDimensions] = useState({ width: 1, height: 1 })
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')
  useEffect(() => {
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [url])
  const choose = (next) => {
    if (!next || busy) return
    if (
      next.size > 5 * 1024 * 1024 ||
      !['image/jpeg', 'image/png', 'image/webp'].includes(next.type)
    ) {
      setError(label('imageLimit'))
      return
    }
    setError('')
    onDirty()
    setFile(next)
    setUrl(URL.createObjectURL(next))
    setZoom(1)
    setX(50)
    setY(50)
  }
  return (
    <section className="profile-stack">
      <p className="text-muted text-sm">{label('imageLimit')}</p>
      <label
        className="profile-drop"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          choose(e.dataTransfer.files[0])
        }}
      >
        {label('chooseImage')}
        <input
          type="file"
          disabled={busy}
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => choose(e.target.files[0])}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      {url && (
        <>
          <div className="profile-crop">
            <img
              src={url}
              alt={label('preview')}
              onLoad={(e) =>
                setDimensions({
                  width: e.target.naturalWidth,
                  height: e.target.naturalHeight,
                })
              }
              style={{
                width: `${Math.max(1, dimensions.width / dimensions.height) * zoom * 100}%`,
                height: `${Math.max(1, dimensions.height / dimensions.width) * zoom * 100}%`,
                left: `${x}%`,
                top: `${y}%`,
                transform: `translate(-${x}%, -${y}%)`,
              }}
            />
          </div>
          {[
            [label('zoom'), zoom, setZoom, 1, 3, 0.05],
            [label('horizontal'), x, setX, 0, 100, 1],
            [label('vertical'), y, setY, 0, 100, 1],
          ].map(([name, value, setter, min, max, step]) => (
            <label key={name}>
              {name}
              <input
                className="w-full"
                type="range"
                min={min}
                max={max}
                step={step}
                value={value}
                onChange={(e) => setter(Number(e.target.value))}
              />
            </label>
          ))}
          {busy && (
            <progress
              aria-label={label('uploading')}
              value={progress}
              max="100"
              className="w-full"
            />
          )}
          <button
            className="profile-primary"
            disabled={busy}
            onClick={() =>
              run(async () => {
                const result = await uploadAvatar(
                  file,
                  { zoom, x, y },
                  setProgress
                )
                await saved(result)
                setFile(null)
                setUrl('')
              })
            }
          >
            {label('savePicture')}
          </button>
        </>
      )}
      {user.avatar?.url && (
        <button
          className="profile-button"
          disabled={busy}
          onClick={() => run(() => saved(null))}
        >
          {label('removePicture')}
        </button>
      )}
    </section>
  )
}
