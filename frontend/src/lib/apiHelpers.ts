import { isAxiosError } from 'axios'
import type { ApiErrorBody } from '../types/api'

export function getApiErrorMessage(
  error: unknown,
  fallback = 'Permintaan gagal. Coba lagi.',
): string {
  if (isAxiosError<ApiErrorBody>(error)) {
    return error.response?.data?.error?.message || fallback
  }
  return fallback
}

export function formatDate(value?: string | null): string {
  if (!value) return '—'
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T12:00:00.000Z`)
    : new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}

export function toDateInput(value?: string | null): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toISOString().slice(0, 10)
}
