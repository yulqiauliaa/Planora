import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { LayoutGrid, List, Plus, Search } from 'lucide-react'
import api from '../lib/api'
import { getApiErrorMessage } from '../lib/apiHelpers'
import { useAuth } from '../auth/AuthContext'
import ProjectCard from '../components/ProjectCard'
import { getProjectStatus } from '../lib/projectStatus'
import { inputClass, primaryButtonClass } from '../lib/styles'
import type { ApiEnvelope, ApiListMeta, DashboardStats, Project } from '../types/api'

type Filter = 'all' | 'Berjalan' | 'Selesai'
type Sort = 'updated' | 'name' | 'progress'
type Layout = 'grid' | 'list'

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Semua proyek' },
  { value: 'Berjalan', label: 'Berjalan' },
  { value: 'Selesai', label: 'Selesai' },
]

const SORTS: { value: Sort; label: string }[] = [
  { value: 'updated', label: 'Terakhir diperbarui' },
  { value: 'name', label: 'Nama A–Z' },
  { value: 'progress', label: 'Progres tertinggi' },
]

interface ProjectsResponse extends ApiEnvelope<Project[]> {
  meta?: ApiListMeta
}

interface DashboardResponse {
  data: { stats: DashboardStats }
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="text-[11px] text-neutral-700">{label}</p>
      <p className="mt-1 text-3xl font-semibold tracking-tight text-neutral-950">{value}</p>
    </div>
  )
}

export default function Dashboard() {
  const { user } = useAuth()
  const [projects, setProjects] = useState<Project[]>([])
  const [total, setTotal] = useState(0)
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [sort, setSort] = useState<Sort>('updated')
  const [layout, setLayout] = useState<Layout>('grid')
  const [query, setQuery] = useState('')

  useEffect(() => {
    let cancelled = false
    Promise.all([
      api.get<ProjectsResponse>('/projects', { params: { limit: 100 } }),
      api.get<DashboardResponse>('/dashboard'),
    ])
      .then(([projectsRes, dashboardRes]) => {
        if (cancelled) return
        setProjects(projectsRes.data.data)
        setTotal(projectsRes.data.meta?.total ?? projectsRes.data.data.length)
        setStats(dashboardRes.data.data.stats)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(getApiErrorMessage(err, 'Gagal memuat daftar proyek.'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const counts = useMemo(() => {
    const running = projects.filter((p) => getProjectStatus(p) === 'Berjalan').length
    return { all: projects.length, Berjalan: running, Selesai: projects.length - running }
  }, [projects])

  const visible = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    const list = projects.filter((p) => {
      if (filter !== 'all' && getProjectStatus(p) !== filter) return false
      if (!keyword) return true
      return p.name.toLowerCase().includes(keyword) || (p.description ?? '').toLowerCase().includes(keyword)
    })
    return [...list].sort((a, b) => {
      if (sort === 'name') return a.name.localeCompare(b.name, 'id')
      if (sort === 'progress') return b.progress - a.progress
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    })
  }, [projects, filter, sort, query])

  const memberTotal = projects.reduce((sum, p) => sum + p._count.members, 0)
  const canCreate = user?.role === 'PROJECT_MANAGER'

  return (
    <div>
      <p className="text-[11px] text-neutral-400">
        <span>Planora</span> <span className="mx-1">/</span> <span className="text-neutral-700">Daftar proyek</span>
      </p>

      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-neutral-950 sm:text-[34px]">Daftar Proyek</h1>
          <p className="mt-2 text-xs text-neutral-500">Pantau proyek yang kamu ikuti dan lihat perkembangannya.</p>
        </div>
        {canCreate && (
          <Link to="/project/new" className={primaryButtonClass}>
            <Plus className="h-4 w-4" aria-hidden="true" /> Proyek Baru
          </Link>
        )}
      </div>

      <section
        aria-label="Ringkasan"
        className="mt-6 grid grid-cols-2 gap-6 rounded-3xl bg-lime-card p-6 sm:p-7 md:grid-cols-4"
      >
        <Stat label="Total proyek" value={stats?.totalProjects ?? projects.length} />
        <Stat label="Sedang berjalan" value={counts.Berjalan} />
        <Stat label="Tugas selesai" value={stats?.completedTasks ?? 0} />
        <Stat label="Anggota tim" value={memberTotal} />
      </section>

      <div className="mt-7 flex flex-wrap items-center justify-between gap-4">
        <div role="tablist" aria-label="Filter status" className="flex flex-wrap gap-2">
          {FILTERS.map((item) => {
            const active = filter === item.value
            return (
              <button
                key={item.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(item.value)}
                className={`cursor-pointer rounded-full px-4 py-2 text-xs font-medium transition ${
                  active
                    ? 'bg-ink text-white'
                    : 'border border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50'
                }`}
              >
                {item.label} <span className={active ? 'text-white/70' : 'text-neutral-400'}>{counts[item.value]}</span>
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="relative block w-full sm:w-64">
            <span className="sr-only">Cari proyek</span>
            <Search
              className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-neutral-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari proyek"
              className={`${inputClass} !rounded-full !py-2.5 pl-10`}
            />
          </label>
          <label>
            <span className="sr-only">Urutkan</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              className={`${inputClass} !w-auto cursor-pointer !rounded-full !py-2.5`}
            >
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <div className="flex rounded-full border border-neutral-200 bg-white p-1" role="group" aria-label="Tampilan">
            {(
              [
                { value: 'grid', label: 'Tampilan kotak', Icon: LayoutGrid },
                { value: 'list', label: 'Tampilan daftar', Icon: List },
              ] as const
            ).map(({ value, label, Icon }) => (
              <button
                key={value}
                type="button"
                aria-label={label}
                aria-pressed={layout === value}
                onClick={() => setLayout(value)}
                className={`cursor-pointer rounded-full p-2 transition ${
                  layout === value ? 'bg-ink text-white' : 'text-neutral-500 hover:text-neutral-900'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-6">
        {loading && <p className="py-16 text-center text-xs text-neutral-500">Memuat proyek…</p>}

        {!loading && error && (
          <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
            {error}
          </p>
        )}

        {!loading && !error && visible.length === 0 && (
          <div className="rounded-3xl border border-dashed border-neutral-200 py-16 text-center">
            <p className="text-sm font-medium text-neutral-800">
              {projects.length === 0 ? 'Belum ada proyek' : 'Tidak ada proyek yang cocok'}
            </p>
            <p className="mt-1 text-xs text-neutral-500">
              {projects.length === 0
                ? canCreate
                  ? 'Mulai dengan membuat proyek pertamamu.'
                  : 'Kamu akan melihat proyek di sini setelah ditambahkan ke sebuah proyek.'
                : 'Coba ubah kata kunci atau filter status.'}
            </p>
          </div>
        )}

        {!loading && !error && visible.length > 0 && (
          <div className={layout === 'grid' ? 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3' : 'flex flex-col gap-3'}>
            {visible.map((project) => (
              <ProjectCard key={project.id} project={project} layout={layout} />
            ))}
          </div>
        )}

        {!loading && !error && projects.length > 0 && (
          <p className="mt-6 text-center text-[11px] text-neutral-400">
            Ditampilkan {visible.length} dari {total} proyek
          </p>
        )}
      </div>
    </div>
  )
}
