import {
	Component,
	ElementRef,
	OnDestroy,
	TemplateRef,
	ViewChild,
	computed,
	contentChild,
	effect,
	inject,
	input,
	output,
	signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TooltipModule } from 'primeng/tooltip';
import { I18nService } from '../../core/services/i18n.service';
import {
	GanttDefaultTaskStatus,
	GanttGroup,
	GanttGroupToggleEvent,
	GanttStatusOption,
	GanttTask,
	GanttTaskChangeAction,
	GanttTaskChangeEvent,
	GanttTaskReorderEvent,
	GanttTaskStatus,
	GanttViewMode,
	PartialGanttConfig,
} from './gantt-chart.types';
import {
	GANTT_DAY_MS,
	getIsoWeek,
	getTaskDurationDays,
	mergeGanttConfig,
	parseIsoDateMs,
	toIsoDate,
} from './gantt-chart.utils';

interface TimelineColumn {
	key: string;
	label: string;
	subLabel?: string;
	startMs: number;
	endMs: number;
	widthPx: number;
	isWeekend?: boolean;
	isToday?: boolean;
}

interface TimelineTopGroup {
	key: string;
	label: string;
	widthPx: number;
}

interface RenderedRow {
	type: 'group' | 'task';
	key: string;
	group?: GanttGroup;
	task?: GanttTask;
	groupTaskCount?: number;
	groupProgress?: number;
	barLeftPx: number;
	barWidthPx: number;
	barColor: string;
	rowIndex: number;
}

interface DependencyLine {
	id: string;
	path: string;
	isDelayed: boolean;
}

interface DragState {
	task: GanttTask;
	action: GanttTaskChangeAction;
	startClientX: number;
	startClientY: number;
	origStartMs: number;
	origEndMs: number;
	origRowIndex: number;
	previewStartDate: string;
	previewEndDate: string;
	previewGroupId: string;
	hasMoved: boolean;
}

@Component({
	selector: 'app-gantt-chart',
	standalone: true,
	imports: [CommonModule, FormsModule, TooltipModule],
	templateUrl: './gantt-chart.component.html',
	styleUrl: './gantt-chart.component.scss',
})
export class GanttChartComponent implements OnDestroy {
	readonly groups = input<GanttGroup[]>([]);
	readonly tasks = input<GanttTask[]>([]);
	readonly referenceDate = input<string>(toIsoDate(new Date()));
	readonly selectedTaskId = input<string | null>(null);
	readonly statuses = input<GanttStatusOption[] | null>(null);
	readonly config = input<PartialGanttConfig>({});

	readonly taskSelected = output<GanttTask>();
	readonly taskDoubleClicked = output<GanttTask>();
	readonly taskChanged = output<GanttTaskChangeEvent>();
	readonly taskReordered = output<GanttTaskReorderEvent>();
	readonly viewModeChanged = output<GanttViewMode>();
	readonly groupToggled = output<GanttGroupToggleEvent>();

	readonly taskRowTemplate = contentChild<TemplateRef<{ $implicit: GanttTask }>>('taskRowTemplate');
	readonly taskBarTemplate = contentChild<TemplateRef<{ $implicit: GanttTask }>>('taskBarTemplate');
	readonly taskTooltipTemplate = contentChild<TemplateRef<{ $implicit: GanttTask }>>('taskTooltipTemplate');

	@ViewChild('timelineScroll') timelineScrollRef?: ElementRef<HTMLDivElement>;

	readonly i18n = inject(I18nService);

	readonly resolvedConfig = computed(() => {
		const i18nDefaults: PartialGanttConfig = {
			labels: {
				searchPlaceholder: this.i18n.t('gantt.searchPlaceholder'),
				leftHeaderTitle: this.i18n.t('gantt.leftHeaderTitle'),
				leftHeaderMeta: this.i18n.t('gantt.leftHeaderMeta'),
				todayButton: this.i18n.t('gantt.todayButton'),
				todayTag: this.i18n.t('gantt.todayTag'),
				emptyMessage: this.i18n.t('gantt.emptyMessage'),
				milestoneLegend: this.i18n.t('gantt.milestoneLegend'),
				viewModes: {
					day: this.i18n.t('gantt.viewMode.day'),
					week: this.i18n.t('gantt.viewMode.week'),
					month: this.i18n.t('gantt.viewMode.month'),
				},
				statuses: {
					all: this.i18n.t('gantt.status.all'),
					in_progress: this.i18n.t('gantt.status.in_progress'),
					planned: this.i18n.t('gantt.status.planned'),
					completed: this.i18n.t('gantt.status.completed'),
					delayed: this.i18n.t('gantt.status.delayed'),
				},
			},
		};
		const base = mergeGanttConfig(i18nDefaults);
		const override = this.config();
		if (!override) return base;
		return {
			...base,
			...override,
			statusColors: {
				...base.statusColors,
				...override.statusColors,
			},
			labels: {
				...base.labels,
				...override.labels,
				viewModes: {
					...base.labels.viewModes,
					...override.labels?.viewModes,
				},
				statuses: {
					...base.labels.statuses,
					...override.labels?.statuses,
				},
			},
		};
	});

	readonly viewMode = signal<GanttViewMode>('day');
	readonly searchQuery = signal<string>('');
	readonly statusFilter = signal<GanttTaskStatus | 'all'>('all');
	readonly collapsedGroupIds = signal<Set<string>>(new Set());
	readonly dragState = signal<DragState | null>(null);

	// Reorder (swap) state on left sidebar
	readonly reorderSourceId = signal<string | null>(null);
	readonly reorderTargetId = signal<string | null>(null);

	// Inline edit state
	readonly editingTaskId = signal<string | null>(null);
	readonly editTitle = signal<string>('');
	readonly editProgress = signal<number>(0);

	private initializedDefaultView = false;
	private initializedCollapsedGroups = false;
	private suppressNextClick = false;
	private unbindPointerListeners: (() => void) | null = null;

	constructor() {
		effect(() => {
			const defaultMode = this.resolvedConfig().defaultViewMode;
			if (!this.initializedDefaultView) {
				this.viewMode.set(defaultMode);
				this.initializedDefaultView = true;
			}
		});

		effect(() => {
			const grps = this.groups();
			if (!this.initializedCollapsedGroups && grps.length > 0) {
				const initialCollapsed = new Set(grps.filter((g) => g.collapsed).map((g) => g.id));
				if (initialCollapsed.size > 0) {
					this.collapsedGroupIds.set(initialCollapsed);
				}
				this.initializedCollapsedGroups = true;
			}
		});
	}

	readonly tooltipWidthCss = computed<string | null>(() => {
		const w = this.resolvedConfig().tooltipWidth;
		if (w == null || w === '') return null;
		return typeof w === 'number' ? `${w}px` : w;
	});

	readonly tooltipMaxWidthCss = computed<string | null>(() => {
		const cfg = this.resolvedConfig();
		const mw = cfg.tooltipMaxWidth;
		if (mw != null && mw !== '') {
			return typeof mw === 'number' ? `${mw}px` : mw;
		}
		return this.tooltipWidthCss();
	});

	readonly tooltipStyle = computed<Record<string, string> | null>(() => {
		const style: Record<string, string> = {};
		const w = this.tooltipWidthCss();
		const mw = this.tooltipMaxWidthCss();
		if (w) style['width'] = w;
		if (mw) style['max-width'] = mw;
		return Object.keys(style).length > 0 ? style : null;
	});

	readonly ptTooltipConfig = computed(() => {
		const style = this.tooltipStyle();
		return style ? { root: { style } } : undefined;
	});

	readonly statusItems = computed<GanttStatusOption[]>(() => {
		const provided = this.statuses();
		if (provided) return provided;
		const cfg = this.resolvedConfig();
		return [
			{ value: 'in_progress', label: cfg.labels.statuses.in_progress, color: cfg.statusColors.in_progress },
			{ value: 'planned', label: cfg.labels.statuses.planned, color: cfg.statusColors.planned },
			{ value: 'completed', label: cfg.labels.statuses.completed, color: cfg.statusColors.completed },
			{ value: 'delayed', label: cfg.labels.statuses.delayed, color: cfg.statusColors.delayed },
		];
	});

	readonly statusOptions = computed(() => {
		const allLabel = this.resolvedConfig().labels.statuses.all;
		return [
			{ value: 'all' as const, label: allLabel },
			...this.statusItems(),
		];
	});

	readonly viewModeOptions = computed(() => {
		const labels = this.resolvedConfig().labels.viewModes;
		return [
			{ value: 'day' as const, label: labels.day },
			{ value: 'week' as const, label: labels.week },
			{ value: 'month' as const, label: labels.month },
		];
	});

	readonly filteredTasks = computed(() => {
		const q = this.searchQuery().trim().toLowerCase();
		const status = this.statusFilter();
		return this.tasks().filter((t) => {
			if (status !== 'all' && t.status !== status) return false;
			if (!q) return true;
			return (
				t.title.toLowerCase().includes(q) ||
				(t.code?.toLowerCase().includes(q) ?? false) ||
				(t.assignee?.toLowerCase().includes(q) ?? false)
			);
		});
	});

	readonly dateBounds = computed(() => {
		const allTasks = this.tasks();
		const refMs = parseIsoDateMs(this.referenceDate());

		if (!allTasks.length) {
			return {
				startMs: refMs - 5 * GANTT_DAY_MS,
				endMs: refMs + 25 * GANTT_DAY_MS,
			};
		}

		let minMs = Infinity;
		let maxMs = -Infinity;
		for (const t of allTasks) {
			const s = parseIsoDateMs(t.startDate);
			const e = parseIsoDateMs(t.endDate);
			if (s < minMs) minMs = s;
			if (e > maxMs) maxMs = e;
		}

		const padBefore = this.viewMode() === 'month' ? 15 : 4;
		const padAfter = this.viewMode() === 'month' ? 20 : 6;
		return {
			startMs: minMs - padBefore * GANTT_DAY_MS,
			endMs: maxMs + padAfter * GANTT_DAY_MS,
		};
	});

	readonly timelineData = computed(() => {
		const cfg = this.resolvedConfig();
		const mode = this.viewMode();
		const { startMs, endMs } = this.dateBounds();
		const todayIso = this.referenceDate();

		const columns: TimelineColumn[] = [];
		const topGroups: TimelineTopGroup[] = [];

		if (mode === 'day') {
			const colWidth = cfg.dayColumnWidth;
			let cur = startMs;
			let currentMonthKey = '';
			let currentMonthLabel = '';
			let currentMonthWidth = 0;

			while (cur <= endMs) {
				const d = new Date(cur);
				const iso = toIsoDate(d);
				const dayOfWeek = d.getUTCDay();
				const monthKey = `${d.getUTCFullYear()}-${d.getUTCMonth()}`;
				const monthLabel = this.i18n.t('gantt.monthYearLabel', {
					month: d.getUTCMonth() + 1,
					year: d.getUTCFullYear(),
				});

				if (monthKey !== currentMonthKey) {
					if (currentMonthKey) {
						topGroups.push({
							key: currentMonthKey,
							label: currentMonthLabel,
							widthPx: currentMonthWidth,
						});
					}
					currentMonthKey = monthKey;
					currentMonthLabel = monthLabel;
					currentMonthWidth = 0;
				}
				currentMonthWidth += colWidth;

				columns.push({
					key: iso,
					label: String(d.getUTCDate()).padStart(2, '0'),
					subLabel: this.getWeekdayShort(dayOfWeek),
					startMs: cur,
					endMs: cur + GANTT_DAY_MS,
					widthPx: colWidth,
					isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
					isToday: iso === todayIso,
				});
				cur += GANTT_DAY_MS;
			}
			if (currentMonthKey) {
				topGroups.push({
					key: currentMonthKey,
					label: currentMonthLabel,
					widthPx: currentMonthWidth,
				});
			}
		} else if (mode === 'week') {
			const colWidth = cfg.weekColumnWidth;
			const startD = new Date(startMs);
			const day = startD.getUTCDay();
			const diffToMon = day === 0 ? -6 : 1 - day;
			let cur = startMs + diffToMon * GANTT_DAY_MS;

			let currentMonthKey = '';
			let currentMonthLabel = '';
			let currentMonthWidth = 0;

			while (cur <= endMs) {
				const d = new Date(cur);
				const weekEndMs = cur + 7 * GANTT_DAY_MS;
				const weekEndD = new Date(weekEndMs - GANTT_DAY_MS);
				const monthKey = `${d.getUTCFullYear()}-${d.getUTCMonth()}`;
				const monthLabel = this.i18n.t('gantt.monthYearLabel', {
					month: d.getUTCMonth() + 1,
					year: d.getUTCFullYear(),
				});

				if (monthKey !== currentMonthKey) {
					if (currentMonthKey) {
						topGroups.push({
							key: currentMonthKey,
							label: currentMonthLabel,
							widthPx: currentMonthWidth,
						});
					}
					currentMonthKey = monthKey;
					currentMonthLabel = monthLabel;
					currentMonthWidth = 0;
				}
				currentMonthWidth += colWidth;

				const todayMs = parseIsoDateMs(todayIso);
				columns.push({
					key: `w-${toIsoDate(d)}`,
					label: `${String(d.getUTCDate()).padStart(2, '0')}/${d.getUTCMonth() + 1} - ${String(weekEndD.getUTCDate()).padStart(2, '0')}/${weekEndD.getUTCMonth() + 1}`,
					subLabel: this.i18n.t('gantt.weekLabel', { week: getIsoWeek(d) }),
					startMs: cur,
					endMs: weekEndMs,
					widthPx: colWidth,
					isToday: todayMs >= cur && todayMs < weekEndMs,
				});
				cur = weekEndMs;
			}
			if (currentMonthKey) {
				topGroups.push({
					key: currentMonthKey,
					label: currentMonthLabel,
					widthPx: currentMonthWidth,
				});
			}
		} else {
			const colWidth = cfg.monthColumnWidth;
			const startD = new Date(startMs);
			let year = startD.getUTCFullYear();
			let month = startD.getUTCMonth();
			const endD = new Date(endMs);
			const endYear = endD.getUTCFullYear();
			const endMonth = endD.getUTCMonth();

			let currentYearKey = '';
			let currentYearWidth = 0;

			while (year < endYear || (year === endYear && month <= endMonth)) {
				const mStart = Date.UTC(year, month, 1);
				const mEnd = Date.UTC(year, month + 1, 1);
				const todayMs = parseIsoDateMs(todayIso);
				const yKey = String(year);

				if (yKey !== currentYearKey) {
					if (currentYearKey) {
						topGroups.push({
							key: currentYearKey,
							label: this.i18n.t('gantt.yearLabel', { year: currentYearKey }),
							widthPx: currentYearWidth,
						});
					}
					currentYearKey = yKey;
					currentYearWidth = 0;
				}
				currentYearWidth += colWidth;

				columns.push({
					key: `${year}-${month + 1}`,
					label: this.i18n.t('gantt.monthLabel', { month: month + 1 }),
					subLabel: `${year}`,
					startMs: mStart,
					endMs: mEnd,
					widthPx: colWidth,
					isToday: todayMs >= mStart && todayMs < mEnd,
				});

				month++;
				if (month > 11) {
					month = 0;
					year++;
				}
			}
			if (currentYearKey) {
				topGroups.push({
					key: currentYearKey,
					label: this.i18n.t('gantt.yearLabel', { year: currentYearKey }),
					widthPx: currentYearWidth,
				});
			}
		}

		const totalWidthPx = columns.reduce((sum, c) => sum + c.widthPx, 0);
		const gridStartMs = columns.length ? columns[0].startMs : startMs;
		const gridEndMs = columns.length ? columns[columns.length - 1].endMs : endMs;

		return {
			columns,
			topGroups,
			totalWidthPx,
			gridStartMs,
			gridEndMs,
		};
	});

	readonly todayLeftPx = computed(() => {
		if (!this.resolvedConfig().showTodayLine) return null;
		const todayMs = parseIsoDateMs(this.referenceDate());
		const { gridStartMs, gridEndMs } = this.timelineData();
		if (todayMs < gridStartMs || todayMs > gridEndMs) return null;
		return this.msToPx(todayMs + GANTT_DAY_MS / 2);
	});

	readonly renderedRows = computed<RenderedRow[]>(() => {
		const groups = this.groups();
		const tasks = this.filteredTasks();
		const collapsed = this.collapsedGroupIds();

		const tasksByGroup = new Map<string, GanttTask[]>();
		for (const t of tasks) {
			const list = tasksByGroup.get(t.groupId) ?? [];
			list.push(t);
			tasksByGroup.set(t.groupId, list);
		}

		const rows: RenderedRow[] = [];
		let rowIndex = 0;

		for (const g of groups) {
			const groupTasks = tasksByGroup.get(g.id) ?? [];
			if (groupTasks.length === 0 && (this.searchQuery().trim() || this.statusFilter() !== 'all')) {
				continue;
			}

			let gMin = Infinity;
			let gMax = -Infinity;
			let totalProg = 0;
			for (const t of groupTasks) {
				const s = parseIsoDateMs(t.startDate);
				const e = parseIsoDateMs(t.endDate) + GANTT_DAY_MS;
				if (s < gMin) gMin = s;
				if (e > gMax) gMax = e;
				totalProg += t.progress;
			}

			const avgProg = groupTasks.length ? Math.round(totalProg / groupTasks.length) : 0;
			const hasRange = groupTasks.length > 0 && isFinite(gMin) && isFinite(gMax);
			const gLeft = hasRange ? this.msToPx(gMin) : 0;
			const gWidth = hasRange ? Math.max(12, this.msToPx(gMax) - gLeft) : 0;

			rows.push({
				type: 'group',
				key: `grp-${g.id}`,
				group: g,
				groupTaskCount: groupTasks.length,
				groupProgress: avgProg,
				barLeftPx: gLeft,
				barWidthPx: gWidth,
				barColor: 'var(--gantt-accent, var(--accent, #6366f1))',
				rowIndex: rowIndex++,
			});

			if (!collapsed.has(g.id)) {
				const drag = this.dragState();
				for (const t of groupTasks) {
					const isDraggingThis = drag?.hasMoved && drag.task.id === t.id;
					const effectiveStart = isDraggingThis ? drag.previewStartDate : t.startDate;
					const effectiveEnd = isDraggingThis ? drag.previewEndDate : t.endDate;
					const sMs = parseIsoDateMs(effectiveStart);
					const eMs = parseIsoDateMs(effectiveEnd) + GANTT_DAY_MS;
					const leftPx = this.msToPx(sMs);
					const rightPx = this.msToPx(eMs);
					const widthPx = t.isMilestone ? 18 : Math.max(18, rightPx - leftPx);

					rows.push({
						type: 'task',
						key: `tsk-${t.id}`,
						task: isDraggingThis
							? { ...t, startDate: effectiveStart, endDate: effectiveEnd }
							: t,
						barLeftPx: t.isMilestone ? leftPx - 9 : leftPx,
						barWidthPx: widthPx,
						barColor: t.color || this.getStatusColor(t.status),
						rowIndex: rowIndex++,
					});
				}
			}
		}

		return rows;
	});

	readonly dependencyLines = computed<DependencyLine[]>(() => {
		if (!this.resolvedConfig().showDependencies) return [];
		const rowHeight = this.resolvedConfig().rowHeight;
		const rows = this.renderedRows();
		const rowMap = new Map<string, RenderedRow>();
		for (const r of rows) {
			if (r.type === 'task' && r.task) {
				rowMap.set(r.task.id, r);
			}
		}

		const lines: DependencyLine[] = [];
		for (const r of rows) {
			if (r.type !== 'task' || !r.task?.dependencies?.length) continue;
			const targetY = r.rowIndex * rowHeight + rowHeight / 2;
			const targetX = r.barLeftPx;

			for (const depId of r.task.dependencies) {
				const src = rowMap.get(depId);
				if (!src) continue;
				const srcY = src.rowIndex * rowHeight + rowHeight / 2;
				const srcX = src.barLeftPx + src.barWidthPx;

				const gap = 12;
				let path: string;
				if (targetX >= srcX + gap) {
					const midX = srcX + (targetX - srcX) / 2;
					path = `M ${srcX} ${srcY} L ${midX} ${srcY} L ${midX} ${targetY} L ${targetX} ${targetY}`;
				} else {
					const offsetY = targetY > srcY ? rowHeight / 2 : -rowHeight / 2;
					path = `M ${srcX} ${srcY} L ${srcX + gap} ${srcY} L ${srcX + gap} ${srcY + offsetY} L ${targetX - gap} ${srcY + offsetY} L ${targetX - gap} ${targetY} L ${targetX} ${targetY}`;
				}

				lines.push({
					id: `${depId}->${r.task.id}`,
					path,
					isDelayed: r.task.status === 'delayed',
				});
			}
		}

		return lines;
	});

	setViewMode(mode: GanttViewMode): void {
		this.viewMode.set(mode);
		this.viewModeChanged.emit(mode);
	}

	toggleGroup(groupId: string): void {
		const next = new Set(this.collapsedGroupIds());
		const collapsed = !next.has(groupId);
		if (collapsed) {
			next.add(groupId);
		} else {
			next.delete(groupId);
		}
		this.collapsedGroupIds.set(next);
		this.groupToggled.emit({ groupId, collapsed });
	}

	isGroupCollapsed(groupId: string): boolean {
		return this.collapsedGroupIds().has(groupId);
	}

	expandAll(): void {
		this.collapsedGroupIds.set(new Set());
	}

	collapseAll(): void {
		this.collapsedGroupIds.set(new Set(this.groups().map((g) => g.id)));
	}

	scrollToToday(): void {
		const el = this.timelineScrollRef?.nativeElement;
		const left = this.todayLeftPx();
		if (!el || left === null) return;
		el.scrollTo({
			left: Math.max(0, left - el.clientWidth / 3),
			behavior: 'smooth',
		});
	}

	onTaskClick(task: GanttTask): void {
		if (this.suppressNextClick) {
			this.suppressNextClick = false;
			return;
		}
		this.taskSelected.emit(task);
	}

	onTaskDblClick(task: GanttTask): void {
		if (this.suppressNextClick) {
			this.suppressNextClick = false;
			return;
		}
		if (this.resolvedConfig().editable) {
			this.startInlineEdit(task);
		}
		this.taskDoubleClicked.emit(task);
	}

	startInlineEdit(task: GanttTask, event?: Event): void {
		event?.stopPropagation();
		if (!this.resolvedConfig().editable) return;
		this.editingTaskId.set(task.id);
		this.editTitle.set(task.title);
		this.editProgress.set(task.progress);
	}

	saveInlineEdit(task: GanttTask, event?: Event): void {
		event?.stopPropagation();
		const trimmed = this.editTitle().trim();
		const clampedProgress = Math.max(0, Math.min(100, Math.round(Number(this.editProgress()) || 0)));
		this.editingTaskId.set(null);

		if (!trimmed) return;
		if (trimmed === task.title && clampedProgress === task.progress) return;

		const updatedTask: GanttTask = {
			...task,
			title: trimmed,
			progress: clampedProgress,
			status: clampedProgress === 100 ? 'completed' : task.status,
		};
		this.taskChanged.emit({
			task: updatedTask,
			previousTask: task,
			action: 'edit',
		});
	}

	cancelInlineEdit(event?: Event): void {
		event?.stopPropagation();
		this.editingTaskId.set(null);
	}

	onEditKeydown(event: KeyboardEvent, task: GanttTask): void {
		if (event.key === 'Enter') {
			event.preventDefault();
			this.saveInlineEdit(task, event);
		} else if (event.key === 'Escape') {
			event.preventDefault();
			this.cancelInlineEdit(event);
		}
	}

	onReorderDragStart(event: DragEvent, task: GanttTask): void {
		if (!this.resolvedConfig().editable || this.editingTaskId() === task.id) {
			event.preventDefault();
			return;
		}
		this.reorderSourceId.set(task.id);
		if (event.dataTransfer) {
			event.dataTransfer.effectAllowed = 'move';
			event.dataTransfer.setData('text/plain', task.id);
		}
	}

	onReorderDragOver(event: DragEvent, targetTask: GanttTask): void {
		const srcId = this.reorderSourceId();
		if (!srcId || srcId === targetTask.id) return;
		event.preventDefault();
		if (event.dataTransfer) {
			event.dataTransfer.dropEffect = 'move';
		}
		this.reorderTargetId.set(targetTask.id);
	}

	onReorderDragLeave(targetTask: GanttTask): void {
		if (this.reorderTargetId() === targetTask.id) {
			this.reorderTargetId.set(null);
		}
	}

	onReorderDrop(event: DragEvent, targetTask: GanttTask): void {
		event.preventDefault();
		const srcId = this.reorderSourceId() || event.dataTransfer?.getData('text/plain') || null;
		this.reorderSourceId.set(null);
		this.reorderTargetId.set(null);

		if (!srcId || srcId === targetTask.id) return;

		const allTasks = [...this.tasks()];
		const srcIdx = allTasks.findIndex((t) => t.id === srcId);
		const tgtIdx = allTasks.findIndex((t) => t.id === targetTask.id);
		if (srcIdx === -1 || tgtIdx === -1) return;

		const srcTask = allTasks[srcIdx];
		const tgtTask = allTasks[tgtIdx];

		// Swap positions and groupIds so the 2 tasks exchange places cleanly
		allTasks[srcIdx] = { ...tgtTask, groupId: srcTask.groupId };
		allTasks[tgtIdx] = { ...srcTask, groupId: tgtTask.groupId };

		this.taskReordered.emit({
			sourceTask: srcTask,
			targetTask: tgtTask,
			tasks: allTasks,
		});
	}

	onReorderDragEnd(): void {
		this.reorderSourceId.set(null);
		this.reorderTargetId.set(null);
	}

	ngOnDestroy(): void {
		this.unbindPointerListeners?.();
	}

	isTaskDragging(taskId: string): boolean {
		const d = this.dragState();
		return Boolean(d?.hasMoved && d.task.id === taskId);
	}

	startDrag(
		event: PointerEvent,
		task: GanttTask,
		action: GanttTaskChangeAction,
		rowIndex: number,
	): void {
		if (!this.resolvedConfig().editable || event.button !== 0) return;
		event.stopPropagation();
		event.preventDefault();

		const origStartMs = parseIsoDateMs(task.startDate);
		const origEndMs = parseIsoDateMs(task.endDate);

		this.dragState.set({
			task,
			action,
			startClientX: event.clientX,
			startClientY: event.clientY,
			origStartMs,
			origEndMs,
			origRowIndex: rowIndex,
			previewStartDate: task.startDate,
			previewEndDate: task.endDate,
			previewGroupId: task.groupId,
			hasMoved: false,
		});

		const onMove = (ev: PointerEvent) => this.handlePointerMove(ev);
		const onUp = () => this.finishDrag();

		window.addEventListener('pointermove', onMove);
		window.addEventListener('pointerup', onUp);
		window.addEventListener('pointercancel', onUp);

		this.unbindPointerListeners = () => {
			window.removeEventListener('pointermove', onMove);
			window.removeEventListener('pointerup', onUp);
			window.removeEventListener('pointercancel', onUp);
			this.unbindPointerListeners = null;
		};
	}

	private handlePointerMove(ev: PointerEvent): void {
		const state = this.dragState();
		if (!state) return;

		const dx = ev.clientX - state.startClientX;
		const dy = ev.clientY - state.startClientY;
		if (!state.hasMoved && Math.hypot(dx, dy) < 4) return;

		const { totalWidthPx, gridStartMs, gridEndMs } = this.timelineData();
		const totalDays = Math.max(1, (gridEndMs - gridStartMs) / GANTT_DAY_MS);
		const pxPerDay = totalWidthPx / totalDays;
		const deltaDays = Math.round(dx / pxPerDay);

		let newStartMs = state.origStartMs;
		let newEndMs = state.origEndMs;

		if (state.action === 'move') {
			newStartMs = state.origStartMs + deltaDays * GANTT_DAY_MS;
			newEndMs = state.origEndMs + deltaDays * GANTT_DAY_MS;
		} else if (state.action === 'resize-start') {
			newStartMs = Math.min(state.origEndMs, state.origStartMs + deltaDays * GANTT_DAY_MS);
		} else {
			newEndMs = Math.max(state.origStartMs, state.origEndMs + deltaDays * GANTT_DAY_MS);
		}

		let newGroupId = state.previewGroupId;
		if (state.action === 'move') {
			const rowHeight = this.resolvedConfig().rowHeight;
			const targetIndex = Math.max(
				0,
				Math.min(
					this.renderedRows().length - 1,
					state.origRowIndex + Math.round(dy / rowHeight),
				),
			);
			const targetRow = this.renderedRows()[targetIndex];
			if (targetRow?.type === 'group' && targetRow.group) {
				newGroupId = targetRow.group.id;
			} else if (targetRow?.type === 'task' && targetRow.task) {
				newGroupId = targetRow.task.groupId;
			}
		}

		this.dragState.set({
			...state,
			hasMoved: true,
			previewStartDate: toIsoDate(new Date(newStartMs)),
			previewEndDate: toIsoDate(new Date(newEndMs)),
			previewGroupId: newGroupId,
		});
	}

	private finishDrag(): void {
		this.unbindPointerListeners?.();
		const state = this.dragState();
		this.dragState.set(null);
		if (!state || !state.hasMoved) return;

		this.suppressNextClick = true;
		setTimeout(() => {
			this.suppressNextClick = false;
		}, 0);

		const changed =
			state.previewStartDate !== state.task.startDate ||
			state.previewEndDate !== state.task.endDate ||
			state.previewGroupId !== state.task.groupId;

		if (changed) {
			const updatedTask: GanttTask = {
				...state.task,
				startDate: state.previewStartDate,
				endDate: state.previewEndDate,
				groupId: state.previewGroupId,
			};
			this.taskChanged.emit({
				task: updatedTask,
				previousTask: state.task,
				action: state.action,
			});
		}
	}

	getStatusLabel(status: GanttTaskStatus): string {
		const found = this.statusItems().find((s) => s.value === status);
		if (found) return found.label;
		const defaultLabels = this.resolvedConfig().labels.statuses;
		return defaultLabels[status as GanttDefaultTaskStatus] ?? String(status);
	}

	getStatusColor(status: GanttTaskStatus): string {
		const found = this.statusItems().find((s) => s.value === status);
		if (found?.color) return found.color;
		const defaultColors = this.resolvedConfig().statusColors;
		return defaultColors[status as GanttDefaultTaskStatus] ?? '#64748b';
	}

	getTaskTooltip(task: GanttTask): string {
		const days = getTaskDurationDays(task);
		const lines = [
			`${task.code ? `[${task.code}] ` : ''}\n${task.title}`,
			this.i18n.t('gantt.tooltip.time', {
				start: task.startDate,
				end: task.endDate,
				days,
			}),
			this.i18n.t('gantt.tooltip.progress', {
				progress: task.progress,
				status: this.getStatusLabel(task.status),
			}),
		];
		if (task.assignee) {
			lines.push(this.i18n.t('gantt.tooltip.assignee', { assignee: task.assignee }));
		}
		if (task.note) {
			lines.push(this.i18n.t('gantt.tooltip.note', { note: task.note }));
		}
		return lines.join('\n');
	}

	private msToPx(ms: number): number {
		const { columns } = this.timelineData();
		if (!columns.length) return 0;

		if (ms <= columns[0].startMs) return 0;
		const last = columns[columns.length - 1];
		if (ms >= last.endMs) {
			return columns.reduce((s, c) => s + c.widthPx, 0);
		}

		let acc = 0;
		for (const col of columns) {
			if (ms >= col.startMs && ms < col.endMs) {
				const ratio = (ms - col.startMs) / (col.endMs - col.startMs);
				return acc + ratio * col.widthPx;
			}
			acc += col.widthPx;
		}
		return acc;
	}

	private getWeekdayShort(day: number): string {
		return this.i18n.t(`gantt.weekday.${day}`);
	}
}
