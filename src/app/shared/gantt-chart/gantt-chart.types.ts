export type GanttViewMode = 'day' | 'week' | 'month';

export type GanttDefaultTaskStatus = 'planned' | 'in_progress' | 'completed' | 'delayed';

export type GanttTaskStatus = GanttDefaultTaskStatus | (string & {}) | number;

export interface GanttStatusOption {
	value: GanttTaskStatus;
	label: string;
	color?: string;
}

export interface GanttTask<T = unknown> {
	id: string;
	code?: string;
	title: string;
	groupId: string;
	startDate: string; // ISO YYYY-MM-DD
	endDate: string;   // ISO YYYY-MM-DD
	progress: number;  // 0 - 100
	status: GanttTaskStatus;
	assignee?: string;
	color?: string;
	isMilestone?: boolean;
	dependencies?: string[];
	note?: string;
	/** Optional payload attached by the consumer */
	data?: T;
}

export interface GanttGroup<T = unknown> {
	id: string;
	title: string;
	subtitle?: string;
	collapsed?: boolean;
	/** Optional payload attached by the consumer */
	data?: T;
}

export interface GanttLabels {
	searchPlaceholder: string;
	leftHeaderTitle: string;
	leftHeaderMeta: string;
	todayButton: string;
	todayTag: string;
	emptyMessage: string;
	milestoneLegend: string;
	viewModes: Record<GanttViewMode, string>;
	statuses: Record<GanttDefaultTaskStatus | 'all', string>;
}

export interface GanttConfig {
	rowHeight: number;
	headerHeight: number;
	sidebarWidth: number;
	maxHeight: number | null;
	showToolbar: boolean;
	showSearch: boolean;
	showStatusFilter: boolean;
	showLegend: boolean;
	showTodayLine: boolean;
	showDependencies: boolean;
	editable: boolean;
	defaultViewMode: GanttViewMode;
	dayColumnWidth: number;
	weekColumnWidth: number;
	monthColumnWidth: number;
	tooltipWidth: string | number | null;
	tooltipMaxWidth: string | number | null;
	tooltipStyleClass: string | null;
	statusColors: Record<GanttDefaultTaskStatus, string>;
	labels: GanttLabels;
}

export type PartialGanttConfig = Partial<Omit<GanttConfig, 'labels' | 'statusColors'>> & {
	labels?: Partial<Omit<GanttLabels, 'viewModes' | 'statuses'>> & {
		viewModes?: Partial<Record<GanttViewMode, string>>;
		statuses?: Partial<Record<GanttDefaultTaskStatus | 'all', string>>;
	};
	statusColors?: Partial<Record<GanttDefaultTaskStatus, string>>;
};

export const DEFAULT_GANTT_CONFIG: GanttConfig = {
	rowHeight: 42,
	headerHeight: 56,
	sidebarWidth: 340,
	maxHeight: 540,
	showToolbar: true,
	showSearch: true,
	showStatusFilter: true,
	showLegend: true,
	showTodayLine: true,
	showDependencies: true,
	editable: true,
	defaultViewMode: 'day',
	dayColumnWidth: 40,
	weekColumnWidth: 112,
	monthColumnWidth: 160,
	tooltipWidth: null,
	tooltipMaxWidth: null,
	tooltipStyleClass: null,
	statusColors: {
		completed: '#10b981',
		in_progress: '#6366f1',
		delayed: '#ef4444',
		planned: '#64748b',
	},
	labels: {
		searchPlaceholder: 'Tìm công đoạn, mã lệnh, phụ trách...',
		leftHeaderTitle: 'Công việc / Nhóm',
		leftHeaderMeta: 'Tiến độ',
		todayButton: 'Hôm nay',
		todayTag: 'Hôm nay',
		emptyMessage: 'Không có công việc nào phù hợp với bộ lọc hiện tại.',
		milestoneLegend: 'Mốc (Milestone)',
		viewModes: {
			day: 'Ngày',
			week: 'Tuần',
			month: 'Tháng',
		},
		statuses: {
			all: 'Tất cả',
			in_progress: 'Đang thực hiện',
			planned: 'Kế hoạch',
			completed: 'Hoàn thành',
			delayed: 'Trễ hạn',
		},
	},
};

export interface GanttGroupToggleEvent {
	groupId: string;
	collapsed: boolean;
}

export type GanttTaskChangeAction = 'move' | 'resize-start' | 'resize-end' | 'edit';

export interface GanttTaskChangeEvent<T = unknown> {
	task: GanttTask<T>;
	previousTask: GanttTask<T>;
	action: GanttTaskChangeAction;
}

export interface GanttTaskReorderEvent<T = unknown> {
	sourceTask: GanttTask<T>;
	targetTask: GanttTask<T>;
	tasks: GanttTask<T>[];
}
