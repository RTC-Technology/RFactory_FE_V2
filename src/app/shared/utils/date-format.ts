import { formatDate } from '@angular/common';
import { Lang } from '../../core/i18n/translations';

export const DATE_FORMATS: Record<Lang, string> = {
	vi: 'dd/MM/yyyy',
	en: 'dd MMM yyyy',
};

export const TIME_FORMATS: Record<Lang, string> = {
	vi: 'HH:mm',
	en: 'hh:mm a',
};

export const DATETIME_FORMATS: Record<Lang, string> = {
	vi: 'dd/MM/yyyy HH:mm',
	en: 'dd MMM yyyy hh:mm a',
};

/**
 * Formats a date value using the active language's display format (`dd/MM/yyyy` for `vi`,
 * `dd MMM yyyy` for `en`), returning `fallback` when the value is empty or invalid.
 * When `includeTime` is true, joins date and time with `\n` so containers with
 * `white-space: pre-line` (e.g. `.cell-clamp`) place the time on a second line.
 */
export function formatLocalizedDate(
	value: string | number | Date | null | undefined,
	lang: Lang,
	includeTime = false,
	fallback = '—',
): string {
	if (value == null || value === '') return fallback;
	try {
		const datePart = formatDate(value, DATE_FORMATS[lang], 'en-US');
		if (!includeTime) return datePart;
		const timePart = formatDate(value, TIME_FORMATS[lang], 'en-US');
		return `${datePart}\n${timePart}`;
	} catch {
		return fallback;
	}
}
