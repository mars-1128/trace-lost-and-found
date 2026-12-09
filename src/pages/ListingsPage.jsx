import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Calendar,
  Compass,
  Filter,
  ImageIcon,
  MapPin,
  Search,
  Trash2,
} from 'lucide-react'
import PageHeader from '../components/ui/PageHeader'
import EmptyState from '../components/ui/EmptyState'
import StatusBadge from '../components/ui/StatusBadge'
import AlertBanner from '../components/ui/AlertBanner'
import LoadingState from '../components/ui/LoadingState'
import AiAnalysisCard from '../components/items/AiAnalysisCard'
import { ITEM_CATEGORIES } from '../constants/campusData'
import { apiRequest } from '../lib/apiClient'
import { useAuth } from '../context/useAuth'

export default function ListingsPage() {
  const { user } = useAuth()
  const [typeFilter, setTypeFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim())
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  useEffect(() => {
    let cancelled = false
    const params = new URLSearchParams({
      type: typeFilter,
      category: categoryFilter,
      q: debouncedSearch,
    })

    apiRequest(`/api/items?${params.toString()}`)
      .then((data) => {
        if (!cancelled) {
          setItems(data.items || [])
          setError('')
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Could not load listings.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [typeFilter, categoryFilter, debouncedSearch])

  const handleDelete = async (item) => {
    try {
      await apiRequest(`/api/items/${item.type}/${item.id}`, { method: 'DELETE' })
      setItems((prev) => prev.filter((x) => x.id !== item.id))
    } catch (err) {
      setError(err.message || 'Could not delete item.')
    }
  }

  return (
    <div>
      <PageHeader
        badge="Campus Directory"
        title="Lost & Found Board"
        subtitle="Browse active campus reports. Images are stored privately in Supabase Storage and served via short-lived signed URLs."
        actions={
          <Link
            to="/report-lost"
            className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            + New Report
          </Link>
        }
      />

      <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400"
            aria-hidden="true"
          />
          <label htmlFor="listings-search" className="sr-only">
            Search campus items
          </label>
          <input
            id="listings-search"
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by title, brand, color, or AI visual tag..."
            className="w-full rounded-xl border border-slate-200 py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Filter by report type" className="inline-flex rounded-xl bg-slate-100 p-1">
            {['all', 'lost', 'found'].map((tab) => (
              <button
                key={tab}
                type="button"
                aria-pressed={typeFilter === tab}
                onClick={() => {
                  setLoading(true)
                  setTypeFilter(tab)
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${
                  typeFilter === tab
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="relative flex items-center">
            <Filter
              className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400"
              aria-hidden="true"
            />
            <label htmlFor="listings-category" className="sr-only">
              Filter by category
            </label>
            <select
              id="listings-category"
              value={categoryFilter}
              onChange={(e) => {
                setLoading(true)
                setCategoryFilter(e.target.value)
              }}
              className="rounded-xl border border-slate-200 bg-white py-2 pr-3 pl-8 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              <option value="All">All Categories</option>
              {ITEM_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <AlertBanner variant="error" message={error} className="mb-5" />

      {loading ? (
        <LoadingState message="Loading Firestore listings & signed Supabase URLs..." />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Compass}
          title="No matching campus items"
          description="Try clearing filters or submit a new lost/found report with a photo."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Link
                to="/report-lost"
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Report Lost Item
              </Link>
              <Link
                to="/report-found"
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Report Found Item
              </Link>
            </div>
          }
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {items.map((item) => {
            const isOwner =
              (item.type === 'lost' ? item.ownerUid : item.finderUid) === user?.uid
            return (
              <article
                key={`${item.type}-${item.id}`}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="space-y-4">
                  <div className="flex items-start gap-4">
                    {item.signedImageUrl ? (
                      <img
                        src={item.signedImageUrl}
                        alt={item.title}
                        loading="lazy"
                        className="h-24 w-24 shrink-0 rounded-xl object-cover ring-1 ring-slate-200"
                      />
                    ) : (
                      <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
                        <ImageIcon className="h-6 w-6" aria-hidden="true" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge
                          variant={item.type === 'lost' ? 'rose' : 'emerald'}
                        >
                          {item.type.toUpperCase()}
                        </StatusBadge>
                        <StatusBadge variant="slate">{item.category}</StatusBadge>
                        {item.status === 'recovered' && (
                          <StatusBadge variant="indigo">Recovered</StatusBadge>
                        )}
                      </div>
                      <h3 className="mt-2 truncate text-base font-bold text-slate-900">
                        {item.title}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                        {item.description}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                          {item.location}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                          {item.date}
                        </span>
                      </div>
                    </div>
                  </div>

                  <AiAnalysisCard analysis={item.aiAnalysis} compact />
                </div>

                {isOwner && (
                  <div className="flex justify-end border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete Report
                    </button>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
