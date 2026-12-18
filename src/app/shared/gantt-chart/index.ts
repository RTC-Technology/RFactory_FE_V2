export { GanttChartComponent } from './gantt-chart.component';
export {
	DEFAULT_GANTT_CONFIG,
	type GanttConfig,
	type GanttDefaultTaskStatus,
	type GanttGroup,
	type GanttGroupToggleEvent,
	type GanttLabels,
	type GanttStatusOption,
	type GanttTask,
	type GanttTaskChangeAction,
	type GanttTaskChangeEvent,
	type GanttTaskReorderEvent,
	type GanttTaskStatus,
	type GanttViewMode,
	type PartialGanttConfig,
} from './gantt-chart.types';
export {
	GANTT_DAY_MS,
	getIsoWeek,
	getTaskDurationDays,
	mergeGanttConfig,
	parseIsoDateMs,
	toIsoDate,
} from './gantt-chart.utils';
