import { formatDate } from '@angular/common';
import { Lang } from '../../core/i18n/translations';

export const DATE_FORMATS: Record<Lang, string> = {
	vi: 'dd/MM/yyyy',
	en: 'dd MMM yyyy',
};

export const DATETIME_FORMATS: Record<Lang, string> = {
	vi: 'dd/MM/yyyy HH:mm',
	en: 'dd MMM yyyy hh:mm a',
};

/**
 * Formats a date value using the active language's display format (`dd/MM/yyyy` for `vi`,
 * `yyyy-MM-dd` for `en`), returning `fallback` when the value is empty or invalid.
 */
export function formatLocalizedDate(
	value: string | number | Date | null | undefined,
	lang: Lang,
	includeTime = false,
	fallback = '—',
): string {
	if (value == null || value === '') return fallback;
	const format = includeTime ? DATETIME_FORMATS[lang] : DATE_FORMATS[lang];
	try {
		return formatDate(value, format, 'en-US');
	} catch {
		return fallback;
	}
}
