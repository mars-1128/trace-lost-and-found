import { Eye, Sparkles } from 'lucide-react'
import StatusBadge from '../ui/StatusBadge'

export default function AiAnalysisCard({ analysis, compact = false }) {
  if (!analysis) return null

  return (
    <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/50 p-4">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-900">
          <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
          Gemini {analysis.analyzedWithImage ? 'Vision' : 'Text'} Extraction
        </span>
        <StatusBadge variant={analysis.analyzedWithImage ? 'emerald' : 'cyan'}>
          <Eye className="h-3 w-3" />
          {analysis.analyzedWithImage ? 'Image Analyzed' : 'Text Classified'}
        </StatusBadge>
      </div>

      <p className="text-xs leading-relaxed text-slate-700">{analysis.visualSummary}</p>

      <div className={`mt-3 grid gap-2 text-xs ${compact ? 'grid-cols-2' : 'sm:grid-cols-3'}`}>
        <div className="rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-slate-200/70">
          <span className="block text-[10px] font-semibold uppercase text-slate-400">
            Object Type
          </span>
          <span className="font-medium text-slate-800">{analysis.objectType}</span>
        </div>
        <div className="rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-slate-200/70">
          <span className="block text-[10px] font-semibold uppercase text-slate-400">
            Color(s)
          </span>
          <span className="font-medium text-slate-800">
            {[analysis.primaryColor, ...(analysis.secondaryColors || [])]
              .filter(Boolean)
              .join(', ')}
          </span>
        </div>
        <div className="rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-slate-200/70">
          <span className="block text-[10px] font-semibold uppercase text-slate-400">
            Brand / Model
          </span>
          <span className="font-medium text-slate-800">{analysis.brandOrModel}</span>
        </div>
        {!compact && (
          <>
            <div className="rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-slate-200/70">
              <span className="block text-[10px] font-semibold uppercase text-slate-400">
                Shape &amp; Material
              </span>
              <span className="font-medium text-slate-800">{analysis.shapeAndMaterial}</span>
            </div>
            <div className="rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-slate-200/70">
              <span className="block text-[10px] font-semibold uppercase text-slate-400">
                Visible Text
              </span>
              <span className="font-medium text-slate-800">{analysis.visibleText}</span>
            </div>
            <div className="rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-slate-200/70">
              <span className="block text-[10px] font-semibold uppercase text-slate-400">
                Patterns
              </span>
              <span className="font-medium text-slate-800">{analysis.patterns}</span>
            </div>
          </>
        )}
      </div>

      {analysis.distinctiveFeatures?.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {analysis.distinctiveFeatures.map((feat, i) => (
            <span
              key={i}
              className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200"
            >
              {feat}
            </span>
          ))}
        </div>
      )}

      {!compact && analysis.missingDetails?.length > 0 && (
        <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] text-amber-900">
          <span className="font-semibold">Agent 1 Follow-up Tip:</span>{' '}
          {analysis.missingDetails.join(' • ')}
        </div>
      )}
    </div>
  )
}
