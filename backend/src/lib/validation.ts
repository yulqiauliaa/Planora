import { badRequest } from './errors';

export function requiredString(value: unknown, field: string, maxLength = 200): string {
  if (typeof value !== 'string' || value.trim().length === 0 || value.trim().length > maxLength) {
    throw badRequest(`${field} wajib diisi dan maksimal ${maxLength} karakter.`);
  }

  return value.trim();
}

export function optionalString(value: unknown, field: string, maxLength = 5000): string | null {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || value.trim().length > maxLength) {
    throw badRequest(`${field} maksimal ${maxLength} karakter.`);
  }
  return value.trim();
}

export function parseDate(value: unknown, field: string): Date | null {
  if (value === undefined || value === null || value === '') return null;
  const isUtcIso = typeof value === 'string'
    && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value);
  if (!isUtcIso || !Number.isFinite(Date.parse(value))) {
    throw badRequest(`${field} harus berupa tanggal ISO 8601 yang valid.`);
  }
  return new Date(value);
}

export function pagination(query: Record<string, unknown>) {
  const page = query.page === undefined ? 1 : Number(query.page);
  const limit = query.limit === undefined ? 20 : Number(query.limit);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw badRequest('Parameter page harus positif dan limit harus antara 1 sampai 100.');
  }
  return { page, limit, skip: (page - 1) * limit };
}

export function enumValue<T extends string>(
  value: unknown,
  values: readonly T[],
  field: string,
): T {
  if (typeof value !== 'string' || !values.includes(value as T)) {
    throw badRequest(`${field} tidak valid.`);
  }
  return value as T;
}
