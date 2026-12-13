import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Lightbulb, Lock } from 'lucide-react'
import api from '../lib/api'
import { getApiErrorMessage } from '../lib/apiHelpers'
import { useAuth } from '../auth/AuthContext'
import { inputClass, outlineButtonClass, primaryButtonClass } from '../lib/styles'
import type { ApiEnvelope, Project } from '../types/api'

export default function NewProject() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const canCreate = user?.role === 'PROJECT_MANAGER'

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = name.trim()
    if (trimmed.length < 3) {
      setError('Nama proyek minimal 3 karakter.')
      return
    }
    setSubmitting(true)
    setError('')
    try {
      const { data } = await api.post<ApiEnvelope<Project>>('/projects', {
        name: trimmed,
        description: description.trim(),
      })
      navigate(`/project/${data.data.id}`)
    } catch (err) {
      setError(getApiErrorMessage(err, 'Gagal membuat proyek.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div>
      <p className="text-[11px] text-neutral-400">
        <Link to="/" className="hover:text-neutral-700">
          Daftar proyek
        </Link>{' '}
        <span className="mx-1">/</span> <span className="text-neutral-700">Proyek baru</span>
      </p>

      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-neutral-950 sm:text-[34px]">Buat Proyek Baru</h1>
      <p className="mt-2 text-xs text-neutral-500">Siapkan ruang kerja untuk tim dan mulai atur tugasnya.</p>

      {!canCreate && (
        <p role="alert" className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          Hanya Project Manager yang dapat membuat proyek baru.
        </p>
      )}

      <div className="mt-7 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="rounded-3xl border border-neutral-200 bg-white p-6 sm:p-8"
        >
          <div className="space-y-6">
            <div>
              <label htmlFor="project-name" className="mb-2 block text-xs font-medium text-neutral-800">
                Nama proyek
              </label>
              <input
                id="project-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={120}
                placeholder="Contoh: Redesain Aplikasi Mobile"
                disabled={!canCreate || submitting}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="project-description" className="mb-2 block text-xs font-medium text-neutral-800">
                Deskripsi
              </label>
              <textarea
                id="project-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={5}
                maxLength={1000}
                placeholder="Jelaskan tujuan, ruang lingkup, dan hasil yang diharapkan."
                disabled={!canCreate || submitting}
                className={`${inputClass} resize-y`}
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
              {error}
            </p>
          )}

          <div className="mt-8 flex flex-wrap items-center justify-end gap-3">
            <Link to="/" className={outlineButtonClass}>
              Batal
            </Link>
            <button type="submit" disabled={!canCreate || submitting} className={primaryButtonClass}>
              {submitting ? 'Membuat…' : 'Buat proyek'}
            </button>
          </div>
        </form>

        <aside className="space-y-4">
          <div className="rounded-3xl bg-[#f6efd9] p-6">
            <Lightbulb className="h-5 w-5 text-neutral-800" aria-hidden="true" />
            <h2 className="mt-3 text-sm font-semibold text-neutral-950">Awali dengan arah yang jelas</h2>
            <p className="mt-2 text-xs leading-5 text-neutral-600">
              Nama yang singkat dan deskripsi tujuan membantu anggota tim langsung paham konteks proyek. Tugas dan
              anggota bisa ditambahkan setelah proyek dibuat.
            </p>
          </div>
          <div className="rounded-3xl border border-neutral-200 bg-white p-6">
            <Lock className="h-5 w-5 text-neutral-800" aria-hidden="true" />
            <h2 className="mt-3 text-sm font-semibold text-neutral-950">Privat secara default</h2>
            <p className="mt-2 text-xs leading-5 text-neutral-600">
              Proyek baru hanya terlihat oleh kamu dan anggota yang kamu tambahkan.
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}
