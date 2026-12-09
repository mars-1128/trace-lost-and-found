import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Loader2,
  Lock,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react'
import PageHeader from '../components/ui/PageHeader'
import StatusBadge from '../components/ui/StatusBadge'
import AlertBanner from '../components/ui/AlertBanner'
import AiAnalysisCard from '../components/items/AiAnalysisCard'
import { apiRequest } from '../lib/apiClient'
import { optimizeImageForUpload } from '../utils/imageOptimizer'
import {
  ACCEPTED_IMAGE_TYPES,
  CAMPUS_LOCATIONS,
  ITEM_CATEGORIES,
  MAX_IMAGE_BYTES,
} from '../constants/campusData'

export default function ReportItemPage({ mode = 'lost' }) {
  const isLost = mode === 'lost'

  const [form, setForm] = useState({
    title: '',
    category: ITEM_CATEGORIES[0],
    color: '',
    brand: '',
    location: CAMPUS_LOCATIONS[0],
    date: new Date().toISOString().slice(0, 10),
    description: '',
    secretClue: '',
  })
  const [imageFile, setImageFile] = useState(null)
  const [imageStats, setImageStats] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState(null)

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const handleFileChange = async (e) => {
    setError('')
    const rawFile = e.target.files?.[0]
    if (!rawFile) return

    if (!ACCEPTED_IMAGE_TYPES.includes(rawFile.type)) {
      setError('Unsupported file type. Please upload a JPEG, PNG, or WebP image.')
      return
    }
    if (rawFile.size > MAX_IMAGE_BYTES * 2) {
      setError('Image is larger than 10 MB. Please select a smaller file.')
      return
    }

    const optimized = await optimizeImageForUpload(rawFile)
    if (optimized.file.size > MAX_IMAGE_BYTES) {
      setError('Image exceeds 5 MB limit even after compression. Please choose a smaller photo.')
      return
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setImageFile(optimized.file)
    setImageStats(optimized)
    setPreviewUrl(URL.createObjectURL(optimized.file))
  }

  const clearImage = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setImageFile(null)
    setImageStats(null)
    setPreviewUrl('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setResult(null)

    if (form.title.trim().length < 3) {
      setError('Please enter a clear item title (at least 3 characters).')
      return
    }
    if (form.description.trim().length < 10) {
      setError('Please describe the item in at least 10 characters so AI matching has enough detail.')
      return
    }
    if (!isLost && !imageFile) {
      setError('Found-item reports require a clear photo for Supabase upload & Gemini Vision analysis.')
      return
    }

    setSubmitting(true)
    try {
      const payload = new FormData()
      payload.append('type', mode)
      payload.append('title', form.title.trim())
      payload.append('category', form.category)
      payload.append('color', form.color.trim())
      payload.append('brand', form.brand.trim())
      payload.append('location', form.location)
      payload.append('date', form.date)
      payload.append('description', form.description.trim())
      payload.append('secretClue', form.secretClue.trim())
      if (imageFile) {
        payload.append('image', imageFile)
      }

      const data = await apiRequest('/api/items', {
        method: 'POST',
        body: payload,
      })

      setResult(data)
      setForm({
        title: '',
        category: ITEM_CATEGORIES[0],
        color: '',
        brand: '',
        location: CAMPUS_LOCATIONS[0],
        date: new Date().toISOString().slice(0, 10),
        description: '',
        secretClue: '',
      })
      clearImage()
    } catch (err) {
      setError(err.message || 'Failed to submit report.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        badge={isLost ? 'Agent 1 — Intake (Lost)' : 'Agent 1 — Intake (Found)'}
        title={isLost ? 'Report a Lost Item' : 'Report a Found Item'}
        subtitle={
          isLost
            ? 'Provide details and an optional reference photo. Gemini will analyze features and search found items automatically.'
            : 'Upload a photo to private Supabase Storage. Gemini Vision will extract visual attributes while protecting private identifying marks.'
        }
      />

      <AlertBanner variant="error" message={error} className="mb-5" />

      {result && (
        <div
          role="status"
          aria-live="polite"
          className="mb-6 space-y-4 rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-emerald-800">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden="true" />
              <h2 className="text-base font-bold">
                Report Saved &amp; Analyzed by TRACE AI
              </h2>
            </div>
            <StatusBadge variant="emerald">
              {result.matches?.length || 0} Potential Match(es) Found
            </StatusBadge>
          </div>

          {result.item?.signedImageUrl && (
            <div className="flex items-center gap-4 rounded-xl bg-slate-50 p-3">
              <img
                src={result.item.signedImageUrl}
                alt={result.item.title}
                className="h-20 w-20 rounded-lg object-cover ring-1 ring-slate-200"
              />
              <div className="text-xs text-slate-600">
                <p className="font-semibold text-slate-900">{result.item.title}</p>
                <p className="mt-0.5">
                  Stored privately in Supabase: <code className="text-[11px]">{result.item.imagePath}</code>
                </p>
              </div>
            </div>
          )}

          <AiAnalysisCard analysis={result.item?.aiAnalysis} />

          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              to="/matches"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              View Potential Matches <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link
              to="/listings"
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Browse Board
            </Link>
            <Link
              to="/task-history"
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              View Agent Trace
            </Link>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
      >
        <div>
          <div className="mb-2 flex items-center justify-between">
            <label htmlFor="report-image-input" className="text-sm font-semibold text-slate-900">
              Item Photograph {isLost ? '(Optional reference photo)' : '(Required)'}
            </label>
            <StatusBadge variant="indigo">
              <Lock className="h-3 w-3" aria-hidden="true" /> Private Supabase Bucket
            </StatusBadge>
          </div>

          {!previewUrl ? (
            <label
              htmlFor="report-image-input"
              className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center transition hover:border-indigo-400 hover:bg-indigo-50/40 focus-within:ring-2 focus-within:ring-indigo-500"
            >
              <UploadCloud className="mb-3 h-9 w-9 text-indigo-600" aria-hidden="true" />
              <span className="text-sm font-semibold text-slate-900">
                Click to select an item image
              </span>
              <span className="mt-1 text-xs text-slate-600">
                JPEG, PNG, or WebP • Auto-optimized up to 1440px (max 5 MB) for fast Gemini Vision analysis
              </span>
              <input
                id="report-image-input"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          ) : (
            <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center">
              <img
                src={previewUrl}
                alt="Selected item preview"
                className="h-32 w-32 rounded-xl object-cover ring-1 ring-slate-200"
              />
              <div className="flex-1">
                <p className="text-sm font-semibold text-slate-900">{imageFile?.name}</p>
                <p className="mt-1 text-xs text-slate-600">
                  {(imageFile.size / 1024).toFixed(1)} KB • {imageFile.type}
                  {imageStats?.optimized && (
                    <span className="ml-1.5 font-medium text-emerald-700">
                      (Optimized from {(imageStats.originalSize / 1024).toFixed(0)} KB)
                    </span>
                  )}
                </p>
                <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-indigo-700">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Ready for private Supabase upload &amp; Gemini Vision extraction
                </p>
              </div>
              <button
                type="button"
                onClick={clearImage}
                className="inline-flex items-center gap-1 self-start rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" /> Remove
              </button>
            </div>
          )}
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="report-title" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Item Title
            </label>
            <input
              id="report-title"
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder={
                isLost
                  ? 'e.g., Black Sony WF-1000XM5 earbuds case'
                  : 'e.g., Found dark earbuds case near Library 2nd floor'
              }
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="report-category" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Category
            </label>
            <select
              id="report-category"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            >
              {ITEM_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="report-location" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Campus Location
            </label>
            <select
              id="report-location"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            >
              {CAMPUS_LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="report-color" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Primary Color
            </label>
            <input
              id="report-color"
              type="text"
              value={form.color}
              onChange={(e) => setForm({ ...form, color: e.target.value })}
              placeholder="e.g., Matte Black, Navy Blue"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="report-brand" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Brand / Model (Optional)
            </label>
            <input
              id="report-brand"
              type="text"
              value={form.brand}
              onChange={(e) => setForm({ ...form, brand: e.target.value })}
              placeholder="e.g., Apple, Casio, Wildcraft"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="report-date" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              {isLost ? 'Date Lost' : 'Date Found'}
            </label>
            <input
              id="report-date"
              type="date"
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="report-description" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Description &amp; Visible Details
          </label>
          <textarea
            id="report-description"
            rows={4}
            required
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Describe distinguishing scratches, stickers, case color, nearby landmarks, or condition..."
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
          <label htmlFor="report-secret-clue" className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-amber-900">
            <Lock className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
            Private Ownership Verification Clue (Never shown publicly)
          </label>
          <p className="mb-2.5 text-xs text-amber-800">
            {isLost
              ? 'Enter a detail only you know (e.g., wallpaper image, sticker inside wallet, engraved initials) so Agent 3 can verify you.'
              : 'Enter a hidden detail visible on the item (e.g., name inside book, lock-screen photo, card inside wallet) so only the true owner can claim it.'}
          </p>
          <input
            id="report-secret-clue"
            type="text"
            value={form.secretClue}
            onChange={(e) => setForm({ ...form, secretClue: e.target.value })}
            placeholder="e.g., Blue mountain lockscreen / 'R.K.' engraved on back"
            className="w-full rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
            <Camera className="h-4 w-4 text-indigo-600" aria-hidden="true" />
            Uploads to Supabase → Gemini Vision analysis → Firestore → AI Matching
          </span>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {submitting
              ? 'Analyzing & Matching...'
              : isLost
                ? 'Submit Lost Report'
                : 'Submit Found Report'}
          </button>
        </div>
      </form>
    </div>
  )
}
