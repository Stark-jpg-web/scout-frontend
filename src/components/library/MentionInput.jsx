import { useId, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useDebounce } from '../../hooks/useDebounce'
import { useSession } from '../../hooks/useSession'
import { scoutRequest } from '../../services/scoutApi'
import UserIdentity from '../account/UserIdentity'
import { Link } from 'react-router-dom'

export function MentionText({ content, mentions = [] }) {
  const source = String(content || '')
  const parts = []
  let start = 0
  for (const match of source.matchAll(
    /(^|[^\p{L}\p{N}_@])@([a-z0-9_]{3,30})(?![a-z0-9_@])/giu
  )) {
    const recipient = mentions.find(
      (m) => m.username === match[2].toLowerCase()
    )
    if (!recipient) continue
    const index = match.index + match[1].length
    parts.push(source.slice(start, index))
    parts.push(
      <Link
        key={index}
        className="text-primary underline"
        to={'/u/' + encodeURIComponent(recipient.user)}
      >
        {'@' + match[2]}
      </Link>
    )
    start = index + match[2].length + 1
  }
  parts.push(source.slice(start))
  return parts
}
export default function MentionInput({
  value,
  onChange,
  ar,
  inputRef,
  listId,
  ...props
}) {
  const ownRef = useRef(null),
    ref = inputRef || ownRef
  const id = useId()
  const { data: user } = useSession()
  const [cursor, setCursor] = useState(0)
  const [focused, setFocused] = useState(false)
  const [selected, setSelected] = useState(0)
  const token =
    value
      .slice(0, cursor)
      .match(/(^|[^\p{L}\p{N}_@])@([\p{L}\p{N}_]{0,40})$/iu)?.[2] ?? null
  const debounced = useDebounce(token?.toLowerCase() ?? '', 240)
  const results = useQuery({
    queryKey: ['account', user?._id, 'mention-search', listId || '', debounced],
    queryFn: ({ signal }) =>
      scoutRequest(
        '/discussions/mentions?q=' +
          encodeURIComponent(debounced) +
          (listId ? '&list=' + encodeURIComponent(listId) : ''),
        {
          signal,
        }
      ).then((r) => r.data.users),
    enabled:
      !!user && focused && token !== null && debounced === token.toLowerCase(),
    staleTime: 30000,
  })
  const candidates =
    focused && token !== null && debounced === token.toLowerCase()
      ? results.data || []
      : []
  const select = (person) => {
    const start = cursor - token.length - 1
    const end =
      cursor + (value.slice(cursor).match(/^[\p{L}\p{N}_]*/u)?.[0].length || 0)
    const next = '@' + person.username + ' '
    onChange(value.slice(0, start) + next + value.slice(end))
    setCursor(start + next.length)
    setSelected(0)
    requestAnimationFrame(() => {
      ref.current?.focus()
      ref.current?.setSelectionRange(start + next.length, start + next.length)
    })
  }
  return (
    <div className="relative min-w-0">
      <textarea
        {...props}
        ref={ref}
        value={value}
        onFocus={(e) => {
          setFocused(true)
          setCursor(e.target.selectionStart)
        }}
        onBlur={() => setFocused(false)}
        onSelect={(e) => setCursor(e.target.selectionStart)}
        onChange={(e) => {
          onChange(e.target.value)
          setCursor(e.target.selectionStart)
          setSelected(0)
        }}
        aria-autocomplete="list"
        aria-controls={candidates.length ? id : undefined}
        aria-activedescendant={
          candidates.length
            ? id + '-' + Math.min(selected, candidates.length - 1)
            : undefined
        }
        onKeyDown={(e) => {
          if (!candidates.length) return
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            setSelected(
              (i) =>
                (i + (e.key === 'ArrowDown' ? 1 : -1) + candidates.length) %
                candidates.length
            )
          } else if (e.key === 'Enter') {
            e.preventDefault()
            select(candidates[Math.min(selected, candidates.length - 1)])
          } else if (e.key === 'Escape') {
            e.stopPropagation()
            setFocused(false)
          }
        }}
        className="w-full"
      />
      {candidates.length > 0 && (
        <div
          id={id}
          role="listbox"
          aria-label={ar ? 'اقتراحات الإشارة' : 'Mention suggestions'}
          className="absolute z-20 start-0 end-0 max-h-60 overflow-auto rounded-xl border border-border bg-surface shadow-xl"
        >
          {candidates.map((person, i) => (
            <button
              type="button"
              role="option"
              id={id + '-' + i}
              aria-selected={selected === i}
              key={person._id}
              className={
                'w-full text-start p-2 ' +
                (selected === i ? 'bg-surface-elevated' : '')
              }
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => select(person)}
            >
              <UserIdentity user={person} />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
