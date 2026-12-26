import { useEffect, useRef } from 'react'
import { AlertCircle } from 'lucide-react'

export default function DraftConfirmModal({
  isOpen,
  title = 'Replace your current draft?',
  ideaLabel = '',
  onKeepDraft,
  onReplaceDraft,
}) {
  const keepBtnRef = useRef(null)

  useEffect(() => {
    if (!isOpen) return
    keepBtnRef.current?.focus()
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onKeepDraft?.()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, onKeepDraft])

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="draft-confirm-title"
      onClick={onKeepDraft}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-[#101214] border border-white/[0.14] p-6 shadow-[0_24px_70px_rgba(0,0,0,0.85)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-[#D4FF39]/15 border border-[#D4FF39]/35 flex items-center justify-center shrink-0">
            <AlertCircle className="w-5 h-5 text-[#D4FF39]" />
          </div>
          <div>
            <h3 id="draft-confirm-title" className="text-base font-bold text-[#FAFBF6]">
              {title}
            </h3>
            <p className="text-sm text-[#CDCDCF] mt-1 leading-relaxed">
              You have an unsaved draft in Caption Studio. Keep it, or replace it with{' '}
              <span className="text-[#FAFBF6] font-semibold">
                {ideaLabel || 'this idea'}
              </span>
              .
            </p>
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2">
          <button
            ref={keepBtnRef}
            type="button"
            onClick={onKeepDraft}
            className="ov-focus min-h-[44px] px-4 rounded-full border border-white/[0.16] text-sm font-semibold text-[#FAFBF6] hover:bg-white/[0.08] transition-colors cursor-pointer"
          >
            Keep my draft
          </button>
          <button
            type="button"
            onClick={onReplaceDraft}
            className="ov-cta min-h-[44px] px-5 text-sm cursor-pointer"
          >
            Replace draft
          </button>
        </div>
      </div>
    </div>
  )
}
