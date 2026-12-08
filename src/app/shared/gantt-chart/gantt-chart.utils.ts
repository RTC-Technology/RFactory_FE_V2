import {
	DEFAULT_GANTT_CONFIG,
	GanttConfig,
	GanttTask,
	PartialGanttConfig,
} from './gantt-chart.types';

export const GANTT_DAY_MS = 86_400_000;

export function parseIsoDateMs(iso: string): number {
	const [y, m, d] = iso.split('-').map(Number);
	return Date.UTC(y, (m || 1) - 1, d || 1);
}

export function toIsoDate(d: Date): string {
	const y = d.getUTCFullYear();
	const m = String(d.getUTCMonth() + 1).padStart(2, '0');
	const day = String(d.getUTCDate()).padStart(2, '0');
	return `${y}-${m}-${day}`;
}

export function getTaskDurationDays(task: Pick<GanttTask, 'startDate' | 'endDate'>): number {
	const s = parseIsoDateMs(task.startDate);
	const e = parseIsoDateMs(task.endDate);
	return Math.max(1, Math.round((e - s) / GANTT_DAY_MS) + 1);
}

export function getIsoWeek(d: Date): number {
	const temp = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
	const dayNum = temp.getUTCDay() || 7;
	temp.setUTCDate(temp.getUTCDate() + 4 - dayNum);
	const yearStart = new Date(Date.UTC(temp.getUTCFullYear(), 0, 1));
	return Math.ceil(((temp.getTime() - yearStart.getTime()) / GANTT_DAY_MS + 1) / 7);
}

export function mergeGanttConfig(override?: PartialGanttConfig): GanttConfig {
	if (!override) return DEFAULT_GANTT_CONFIG;
	return {
		...DEFAULT_GANTT_CONFIG,
		...override,
		statusColors: {
			...DEFAULT_GANTT_CONFIG.statusColors,
			...override.statusColors,
		},
		labels: {
			...DEFAULT_GANTT_CONFIG.labels,
			...override.labels,
			viewModes: {
				...DEFAULT_GANTT_CONFIG.labels.viewModes,
				...override.labels?.viewModes,
			},
			statuses: {
				...DEFAULT_GANTT_CONFIG.labels.statuses,
				...override.labels?.statuses,
			},
		},
	};
}
