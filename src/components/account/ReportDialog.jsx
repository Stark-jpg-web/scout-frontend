import { useState } from 'react'
import { scoutRequest } from '../../services/scoutApi'
import { notifyMedia } from '../../utils/notifyMedia'
import { useSession } from '../../hooks/useSession'
import ProfileDialog from './ProfileDialog'

const MAX_WORDS = 200

const COMMENT_REASONS = [
  ['spoilers', 'Unmarked spoilers', 'حرق غير معلن للأحداث'],
  ['harassment', 'Harassment or abuse', 'مضايقة أو إساءة'],
  ['hate_speech', 'Hate speech', 'خطاب كراهية'],
  ['spam', 'Spam or self-promotion', 'محتوى مزعج أو ترويج'],
  ['off_topic', 'Off-topic', 'خارج عن الموضوع'],
  ['other', 'Other', 'سبب آخر'],
]

const USER_REASONS = [
  ['impersonation', 'Impersonation', 'انتحال شخصية'],
  ['harassment', 'Harassment or abuse', 'مضايقة أو إساءة'],
  ['spam', 'Spam or scam', 'حساب مزعج أو احتيالي'],
  [
    'inappropriate_profile',
    'Inappropriate profile content',
    'محتوى غير لائق في الملف الشخصي',
  ],
  ['other', 'Other', 'سبب آخر'],
]

const countWords = (value) =>
  String(value || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length

export default function ReportDialog({
  kind,
  targetId,
  targetLabel = '',
  ar,
  onClose,
}) {
  const { data: user } = useSession()
  const [step, setStep] = useState(0)
  const [category, setCategory] = useState('')
  const [details, setDetails] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const isUser = kind === 'users'
  const isMessage = kind === 'messages'
  const options = isUser
    ? USER_REASONS
    : isMessage
      ? COMMENT_REASONS.filter(([key]) =>
          ['harassment', 'hate_speech', 'spam', 'other'].includes(key)
        )
      : COMMENT_REASONS
  const selected = options.find(([key]) => key === category)
  const wordCount = countWords(details)
  const overLimit = wordCount > MAX_WORDS

  const title = isUser
    ? ar
      ? 'الإبلاغ عن حساب'
      : 'Report account'
    : isMessage
      ? ar
        ? 'الإبلاغ عن رسالة'
        : 'Report message'
      : ar
        ? 'الإبلاغ عن تعليق'
        : 'Report comment'

  async function submit() {
    if (busy || !category || overLimit) return
    setBusy(true)
    setError('')
    try {
      await scoutRequest(`/community/reports/${kind}/${targetId}`, {
        method: 'POST',
        body: {
          category,
          details: details.trim(),
        },
      })
      notifyMedia(
        'reportSubmitted',
        { title: targetLabel },
        'success',
        user?._id
      )
      onClose()
    } catch (err) {
      const msg = ar ? 'تعذر إرسال البلاغ. حاول مجدداً.' : err.message
      setError(msg)
      notifyMedia('reportFailed', { title: targetLabel }, 'error', user?._id)
    } finally {
      setBusy(false)
    }
  }

  return (
    <ProfileDialog
      title={title}
      dirty={!!category || !!details.trim()}
      discardLabel={ar ? 'إلغاء هذا البلاغ؟' : 'Discard this report?'}
      onClose={() => {
        if (!busy) onClose()
      }}
    >
      <div className="profile-stack" dir={ar ? 'rtl' : 'ltr'}>
        <div>
          <p className="text-xs font-semibold text-primary">
            {ar ? `الخطوة ${step + 1} من 3` : `Step ${step + 1} of 3`}
          </p>
          <progress
            value={step + 1}
            max="3"
            aria-label={ar ? 'تقدم البلاغ' : 'Report progress'}
            className="mt-2 h-1 w-full accent-primary"
          />
        </div>

        {step === 0 && (
          <div className="profile-stack">
            <p className="text-sm text-muted">
              {isUser
                ? ar
                  ? `لماذا تبلغ عن ${targetLabel || 'هذا الحساب'}؟`
                  : `What’s the issue with ${targetLabel || 'this account'}?`
                : ar
                  ? 'اختر السبب الأقرب لهذا البلاغ:'
                  : 'Choose the reason that best describes this report:'}
            </p>
            <div className="grid gap-2" role="radiogroup" aria-label={title}>
              {options.map(([key, en, arabic]) => {
                const active = category === key
                return (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => {
                      setCategory(key)
                      setError('')
                    }}
                    className={`rounded-xl border px-4 py-3 text-start text-sm transition ${
                      active
                        ? 'border-primary bg-primary/15 text-foreground font-semibold'
                        : 'border-border bg-background text-foreground hover:border-primary/60'
                    }`}
                  >
                    {ar ? arabic : en}
                  </button>
                )
              })}
            </div>
            <div className="flex flex-wrap gap-3 justify-end">
              <button
                type="button"
                className="profile-button"
                onClick={onClose}
              >
                {ar ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                className="profile-primary"
                disabled={!category}
                onClick={() => setStep(1)}
              >
                {ar ? 'التالي' : 'Next'}
              </button>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="profile-stack">
            <label className="profile-field">
              <span>
                {ar
                  ? 'تفاصيل إضافية (اختياري — بحد أقصى 200 كلمة)'
                  : 'Additional details (optional — up to 200 words)'}
              </span>
              <textarea
                rows={5}
                value={details}
                onChange={(e) => {
                  setDetails(e.target.value)
                  setError('')
                }}
                placeholder={
                  ar
                    ? 'اكتب أي سياق يساعد المشرفين على مراجعة البلاغ…'
                    : 'Share any helpful context for our moderators…'
                }
              />
            </label>
            <p
              className={`text-xs ${overLimit ? 'text-red-500 font-semibold' : 'text-muted'}`}
            >
              {ar
                ? `${wordCount} / ${MAX_WORDS} كلمة`
                : `${wordCount} / ${MAX_WORDS} words`}
            </p>
            <div className="flex flex-wrap gap-3 justify-between">
              <button
                type="button"
                className="profile-button"
                onClick={() => setStep(0)}
              >
                {ar ? 'السابق' : 'Back'}
              </button>
              <button
                type="button"
                className="profile-primary"
                disabled={overLimit}
                onClick={() => setStep(2)}
              >
                {ar ? 'مراجعة' : 'Review'}
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="profile-stack">
            <div className="rounded-xl border border-border bg-background p-4 space-y-2 text-sm">
              {targetLabel && (
                <p>
                  <span className="text-muted">
                    {isUser
                      ? ar
                        ? 'الحساب: '
                        : 'Account: '
                      : isMessage
                        ? ar
                          ? 'الرسالة: '
                          : 'Message: '
                        : ar
                          ? 'التعليق: '
                          : 'Comment: '}
                  </span>
                  <strong>{targetLabel}</strong>
                </p>
              )}
              <p>
                <span className="text-muted">
                  {ar ? 'السبب: ' : 'Reason: '}
                </span>
                <strong>
                  {selected ? (ar ? selected[2] : selected[1]) : category}
                </strong>
              </p>
              {details.trim() && (
                <p className="whitespace-pre-wrap text-muted" dir="auto">
                  {details.trim()}
                </p>
              )}
            </div>
            {isMessage && (
              <p className="text-sm text-muted">
                {ar
                  ? 'ستشارك الرسالة المُبلغ عنها مع المشرفين لمراجعتها.'
                  : 'The reported message will be shared with moderators for review.'}
              </p>
            )}
            <p className="text-xs text-muted">
              {ar
                ? 'تصل البلاغات فقط للمشرفين والإدارة لمراجعتها بسرية.'
                : 'Reports are sent privately to moderators, admins, and the owner for review.'}
            </p>
            {error && (
              <p role="alert" className="profile-feedback">
                {error}
              </p>
            )}
            <div className="flex flex-wrap gap-3 justify-between">
              <button
                type="button"
                className="profile-button"
                disabled={busy}
                onClick={() => setStep(1)}
              >
                {ar ? 'السابق' : 'Back'}
              </button>
              <button
                type="button"
                className="profile-primary"
                disabled={busy || overLimit}
                onClick={submit}
              >
                {busy
                  ? ar
                    ? 'جارٍ الإرسال…'
                    : 'Submitting…'
                  : ar
                    ? 'إرسال البلاغ'
                    : 'Submit report'}
              </button>
            </div>
          </div>
        )}
      </div>
    </ProfileDialog>
  )
}
