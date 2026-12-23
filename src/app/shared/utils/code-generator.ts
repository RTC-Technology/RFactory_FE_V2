import { formatDate } from '@angular/common';

/** Default delimiter between code prefix, date stamp, and sequence number. */
export const CODE_SEPARATOR = '-';

export interface NextDatedCodeOptions {
	separator?: string;
	date?: Date;
	dateFormat?: string;
	padLength?: number;
}

function escapeRegExp(value: string): string {
	return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Generates the next sequential document code in the format
 * `{prefix}{separator}{datePart}{separator}{seq}` (e.g. `GD_20261222_001`).
 */
export function nextDatedCode(
	prefix: string,
	existingCodes: ReadonlyArray<string | null | undefined>,
	options: NextDatedCodeOptions = {},
): string {
	const {
		separator = CODE_SEPARATOR,
		date = new Date(),
		dateFormat = 'yyyyMMdd',
		padLength = 3,
	} = options;

	const datePart = formatDate(date, dateFormat, 'en-US');
	const prefixWithDate = `${prefix}${separator}${datePart}${separator}`;
	const pattern = new RegExp(`^${escapeRegExp(prefixWithDate)}(\\d+)$`);

	let maxSeq = 0;
	for (const code of existingCodes) {
		if (!code || !code.startsWith(prefixWithDate)) continue;
		const match = code.match(pattern);
		const num = match ? Number(match[1]) : 0;
		if (num > maxSeq) maxSeq = num;
	}

	return `${prefixWithDate}${String(maxSeq + 1).padStart(padLength, '0')}`;
}
