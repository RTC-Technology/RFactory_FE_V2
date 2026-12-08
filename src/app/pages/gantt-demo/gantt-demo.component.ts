import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { I18nService } from '../../core/services/i18n.service';
import {
	GanttChartComponent,
	GanttGroup,
	GanttTask,
	GanttTaskChangeEvent,
	GanttTaskReorderEvent,
	PartialGanttConfig,
} from '../../shared/gantt-chart';

function createInitialGroups(): GanttGroup[] {
	return [
		{
			id: 'line-smt',
			title: 'Dây chuyền SMT-01',
			subtitle: 'Xưởng Điện tử A • 4 công đoạn',
		},
		{
			id: 'line-assy',
			title: 'Dây chuyền Lắp ráp A2',
			subtitle: 'Xưởng Cơ khí • 4 công đoạn',
		},
		{
			id: 'line-qc',
			title: 'Kiểm định & Đóng gói',
			subtitle: 'Khu vực QC-01 • 3 công đoạn',
		},
		{
			id: 'line-maint',
			title: 'Bảo trì & Hiệu chuẩn',
			subtitle: 'Đội Kỹ thuật • 2 công đoạn',
		},
	];
}

function createInitialTasks(): GanttTask[] {
	return [
		{
			id: 't1',
			code: 'WO-101',
			title: 'Chuẩn bị cuộn linh kiện & Stencil',
			groupId: 'line-smt',
			startDate: '2026-12-01',
			endDate: '2026-12-03',
			progress: 100,
			status: 'completed',
			assignee: 'Nguyễn Văn An',
			note: 'Đã cấp đủ 100% vật tư từ kho K01',
		},
		{
			id: 't2',
			code: 'WO-102',
			title: 'Gắn chip tốc độ cao (Pick & Place)',
			groupId: 'line-smt',
			startDate: '2026-12-04',
			endDate: '2026-12-08',
			progress: 75,
			status: 'in_progress',
			assignee: 'Trần Minh Đức',
			dependencies: ['t1'],
		},
		{
			id: 't3',
			code: 'WO-103',
			title: 'Hàn Reflow & Kiểm tra AOI',
			groupId: 'line-smt',
			startDate: '2026-12-08',
			endDate: '2026-12-11',
			progress: 25,
			status: 'in_progress',
			assignee: 'Lê Thu Hà',
			dependencies: ['t2', 't1'],
		},
		{
			id: 't4',
			code: 'MS-01',
			title: 'Nghiệm thu bán thành phẩm SMT',
			groupId: 'line-smt',
			startDate: '2026-12-12',
			endDate: '2026-12-12',
			progress: 0,
			status: 'planned',
			color: '#f59e0b',
			isMilestone: false,
			dependencies: ['t3'],
		},
		{
			id: 't5',
			code: 'WO-201',
			title: 'Gia công khung vỏ nhôm CNC',
			groupId: 'line-assy',
			startDate: '2026-12-02',
			endDate: '2026-12-06',
			progress: 100,
			status: 'completed',
			assignee: 'Phạm Quốc Bảo',
		},
		{
			id: 't6',
			code: 'WO-202',
			title: 'Lắp ráp bo mạch vào thân máy',
			groupId: 'line-assy',
			startDate: '2026-12-09',
			endDate: '2026-12-14',
			progress: 35,
			status: 'delayed',
			assignee: 'Hoàng Gia Huy',
			dependencies: ['t3', 't5'],
			note: 'Thiếu 120 bộ ốc M3 chống rung, đang chờ bổ sung',
		},
		{
			id: 't7',
			code: 'WO-203',
			title: 'Nạp Firmware & Burn-in Test 24h',
			groupId: 'line-assy',
			startDate: '2026-12-14',
			endDate: '2026-12-17',
			progress: 0,
			status: 'planned',
			assignee: 'Vũ Hải Nam',
			dependencies: ['t6'],
		},
		{
			id: 't8',
			code: 'WO-204',
			title: 'Hiệu chỉnh thông số đầu ra',
			groupId: 'line-assy',
			startDate: '2026-12-17',
			endDate: '2026-12-19',
			progress: 0,
			status: 'planned',
			assignee: 'Vũ Hải Nam',
			dependencies: ['t7'],
		},
		{
			id: 't9',
			code: 'QC-301',
			title: 'Kiểm tra ngoại quan & An toàn điện',
			groupId: 'line-qc',
			startDate: '2026-12-19',
			endDate: '2026-12-21',
			progress: 0,
			status: 'planned',
			assignee: 'Đỗ Ngọc Lan',
			dependencies: ['t8'],
		},
		{
			id: 't10',
			code: 'QC-302',
			title: 'Đóng gói, dán tem QR & Pallet',
			groupId: 'line-qc',
			startDate: '2026-12-21',
			endDate: '2026-12-23',
			progress: 0,
			status: 'planned',
			assignee: 'Tổ Đóng gói 02',
			dependencies: ['t9'],
		},
		{
			id: 't11',
			code: 'MS-02',
			title: 'Bàn giao nhập kho Thành phẩm',
			groupId: 'line-qc',
			startDate: '2026-12-24',
			endDate: '2026-12-24',
			progress: 0,
			status: 'planned',
			color: '#f59e0b',
			isMilestone: true,
			dependencies: ['t10'],
		},
		{
			id: 't12',
			code: 'MT-401',
			title: 'Bảo dưỡng máy gắn chip SMT-01',
			groupId: 'line-maint',
			startDate: '2026-12-13',
			endDate: '2026-12-14',
			progress: 0,
			status: 'planned',
			assignee: 'Đội Bảo trì 1',
		},
		{
			id: 't13',
			code: 'MT-402',
			title: 'Hiệu chuẩn thiết bị đo AOI',
			groupId: 'line-maint',
			startDate: '2026-12-05',
			endDate: '2026-12-06',
			progress: 100,
			status: 'completed',
			assignee: 'Đội Bảo trì 2',
		},
	];
}

@Component({
	selector: 'app-gantt-demo',
	standalone: true,
	imports: [CommonModule, FormsModule, ButtonModule, GanttChartComponent],
	template: `
		<div class="gantt-demo-page">
			<div class="demo-header">
				<div>
					<h1 class="demo-title">{{ i18n.t('ganttDemo.title') }}</h1>
					<p class="demo-subtitle">{{ i18n.t('ganttDemo.subtitle') }}</p>
				</div>
				<div class="demo-actions">
					<button
						pButton
						type="button"
						icon="pi pi-plus"
						[label]="i18n.t('ganttDemo.addSampleTask')"
						size="small"
						(click)="addSampleTask()"
					></button>
					<button
						pButton
						type="button"
						icon="pi pi-refresh"
						[label]="i18n.t('ganttDemo.resetDemo')"
						severity="secondary"
						outlined
						size="small"
						(click)="resetDemo()"
					></button>
				</div>
			</div>

			<!-- KPI Summary Strip -->
			<div class="kpi-strip">
				<div class="kpi-card">
					<span class="kpi-label">{{ i18n.t('ganttDemo.kpi.total') }}</span>
					<span class="kpi-value">{{ stats().total }}</span>
				</div>
				<div class="kpi-card">
					<span class="kpi-label">{{ i18n.t('ganttDemo.kpi.inProgress') }}</span>
					<span class="kpi-value kpi-value--accent">{{ stats().inProgress }}</span>
				</div>
				<div class="kpi-card">
					<span class="kpi-label">{{ i18n.t('ganttDemo.kpi.completed') }}</span>
					<span class="kpi-value kpi-value--success">{{ stats().completed }}</span>
				</div>
				<div class="kpi-card">
					<span class="kpi-label">{{ i18n.t('ganttDemo.kpi.delayed') }}</span>
					<span class="kpi-value kpi-value--danger">{{ stats().delayed }}</span>
				</div>
				<div class="kpi-card">
					<span class="kpi-label">{{ i18n.t('ganttDemo.kpi.avgProgress') }}</span>
					<span class="kpi-value">{{ stats().avgProgress }}%</span>
				</div>
			</div>

			<!-- Gantt Chart Component -->
			<app-gantt-chart
				[groups]="groups()"
				[tasks]="tasks()"
				[referenceDate]="referenceDate"
				[selectedTaskId]="selectedTaskId()"
				[config]="ganttConfig()"
				(taskSelected)="onSelectTask($event)"
				(taskChanged)="onTaskChanged($event)"
				(taskReordered)="onTaskReordered($event)"
			/>

			<!-- Selected Task Inspector -->
			@if (selectedTask(); as task) {
				<div class="inspector-card">
					<div class="inspector-header">
						<div>
							<span class="inspector-code">{{ task.code || task.id }}</span>
							<h3 class="inspector-title">{{ task.title }}</h3>
						</div>
						<button
							type="button"
							class="inspector-close"
							(click)="selectedTaskId.set(null)"
							[title]="i18n.t('common.close')"
						>
							<i class="pi pi-times"></i>
						</button>
					</div>

					<div class="inspector-grid">
						<div class="inspector-field">
							<label>{{ i18n.t('ganttDemo.inspector.status') }}</label>
							<select
								[ngModel]="task.status"
								(ngModelChange)="updateTaskField(task.id, 'status', $event)"
							>
								<option value="planned">{{ i18n.t('gantt.status.planned') }}</option>
								<option value="in_progress">{{ i18n.t('gantt.status.in_progress') }}</option>
								<option value="completed">{{ i18n.t('gantt.status.completed') }}</option>
								<option value="delayed">{{ i18n.t('gantt.status.delayed') }}</option>
							</select>
						</div>

						<div class="inspector-field">
							<label>{{ i18n.t('ganttDemo.inspector.progress') }}: <strong>{{ task.progress }}%</strong></label>
							<input
								type="range"
								min="0"
								max="100"
								step="5"
								[ngModel]="task.progress"
								(ngModelChange)="updateTaskField(task.id, 'progress', +$event)"
							/>
						</div>

						<div class="inspector-field">
							<label>{{ i18n.t('ganttDemo.inspector.startDate') }}</label>
							<input
								type="date"
								[ngModel]="task.startDate"
								(ngModelChange)="updateTaskField(task.id, 'startDate', $event)"
							/>
						</div>

						<div class="inspector-field">
							<label>{{ i18n.t('ganttDemo.inspector.endDate') }}</label>
							<input
								type="date"
								[ngModel]="task.endDate"
								(ngModelChange)="updateTaskField(task.id, 'endDate', $event)"
							/>
						</div>
					</div>
				</div>
			}
		</div>
	`,
	styles: [`
		.gantt-demo-page {
			display: flex;
			flex-direction: column;
			gap: 16px;
			animation: fadeUp 0.25s ease;
		}

		.demo-header {
			display: flex;
			flex-wrap: wrap;
			align-items: flex-start;
			justify-content: space-between;
			gap: 12px;
		}

		.demo-title {
			margin: 0 0 4px;
			font-size: 20px;
			font-weight: 700;
			color: var(--text-primary);
		}

		.demo-subtitle {
			margin: 0;
			font-size: 13px;
			color: var(--text-muted);
		}

		.demo-actions {
			display: flex;
			gap: 8px;
		}

		.kpi-strip {
			display: grid;
			grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
			gap: 12px;
		}

		.kpi-card {
			background: var(--card-bg);
			border: 1px solid var(--border);
			border-radius: 10px;
			padding: 12px 16px;
			display: flex;
			flex-direction: column;
			gap: 4px;
		}

		.kpi-label {
			font-size: 12px;
			color: var(--text-muted);
		}

		.kpi-value {
			font-size: 20px;
			font-weight: 700;
			color: var(--text-primary);

			&--accent { color: var(--accent); }
			&--success { color: #10b981; }
			&--danger { color: #ef4444; }
		}

		.inspector-card {
			background: var(--card-bg);
			border: 1px solid var(--border);
			border-radius: 12px;
			padding: 16px;
			box-shadow: var(--shadow-sm);
		}

		.inspector-header {
			display: flex;
			align-items: center;
			justify-content: space-between;
			margin-bottom: 14px;
		}

		.inspector-code {
			font-size: 11px;
			font-weight: 700;
			color: var(--accent);
			text-transform: uppercase;
		}

		.inspector-title {
			margin: 2px 0 0;
			font-size: 15px;
			font-weight: 600;
			color: var(--text-primary);
		}

		.inspector-close {
			border: 1px solid var(--border);
			background: transparent;
			color: var(--text-secondary);
			width: 28px;
			height: 28px;
			border-radius: 6px;
			cursor: pointer;
			display: inline-flex;
			align-items: center;
			justify-content: center;

			&:hover {
				background: var(--item-hover);
			}
		}

		.inspector-grid {
			display: grid;
			grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
			gap: 14px;
		}

		.inspector-field {
			display: flex;
			flex-direction: column;
			gap: 6px;

			label {
				font-size: 12px;
				color: var(--text-secondary);
			}

			select,
			input[type="date"] {
				height: 34px;
				padding: 0 10px;
				border-radius: 8px;
				border: 1px solid var(--border);
				background: var(--input-bg);
				color: var(--text-primary);
				font-size: 13px;
			}

			input[type="range"] {
				accent-color: var(--accent);
				cursor: pointer;
			}
		}

		@keyframes fadeUp {
			from { opacity: 0; transform: translateY(6px); }
			to { opacity: 1; transform: translateY(0); }
		}
	`],
})
export class GanttDemoComponent {
	readonly i18n = inject(I18nService);
	readonly referenceDate = '2026-12-07';

	readonly ganttConfig = computed<PartialGanttConfig>(() => ({
		defaultViewMode: 'day',
		labels: {
			leftHeaderTitle: this.i18n.t('ganttDemo.leftHeaderTitle'),
		},
	}));

	readonly groups = signal<GanttGroup[]>(createInitialGroups());
	readonly tasks = signal<GanttTask[]>(createInitialTasks());
	readonly selectedTaskId = signal<string | null>('t2');

	readonly selectedTask = computed(() => {
		const id = this.selectedTaskId();
		if (!id) return null;
		return this.tasks().find((t) => t.id === id) ?? null;
	});

	readonly stats = computed(() => {
		const list = this.tasks();
		const total = list.length;
		const inProgress = list.filter((t) => t.status === 'in_progress').length;
		const completed = list.filter((t) => t.status === 'completed').length;
		const delayed = list.filter((t) => t.status === 'delayed').length;
		const avgProgress = total
			? Math.round(list.reduce((sum, t) => sum + t.progress, 0) / total)
			: 0;
		return { total, inProgress, completed, delayed, avgProgress };
	});

	onSelectTask(task: GanttTask): void {
		this.selectedTaskId.set(task.id);
	}

	onTaskChanged(event: GanttTaskChangeEvent): void {
		this.tasks.update((list) =>
			list.map((t) => (t.id === event.task.id ? event.task : t)),
		);
		this.selectedTaskId.set(event.task.id);
	}

	onTaskReordered(event: GanttTaskReorderEvent): void {
		this.tasks.set(event.tasks);
		this.selectedTaskId.set(event.sourceTask.id);
	}

	updateTaskField<K extends keyof GanttTask>(
		taskId: string,
		field: K,
		value: GanttTask[K],
	): void {
		this.tasks.update((list) =>
			list.map((t) => {
				if (t.id !== taskId) return t;
				const updated = { ...t, [field]: value };
				if (field === 'progress' && value === 100) {
					updated.status = 'completed';
				}
				if (updated.endDate < updated.startDate) {
					updated.endDate = updated.startDate;
				}
				return updated;
			}),
		);
	}

	addSampleTask(): void {
		const nextNum = this.tasks().length + 1;
		const newTask: GanttTask = {
			id: `t-${Date.now()}`,
			code: `WO-${300 + nextNum}`,
			title: this.i18n.t('ganttDemo.sampleTaskTitle', { num: nextNum }),
			groupId: 'line-assy',
			startDate: '2026-12-10',
			endDate: '2026-12-15',
			progress: 20,
			status: 'in_progress',
			assignee: this.i18n.t('ganttDemo.sampleAssignee'),
		};
		this.tasks.update((list) => [...list, newTask]);
		this.selectedTaskId.set(newTask.id);
	}

	resetDemo(): void {
		this.groups.set(createInitialGroups());
		this.tasks.set(createInitialTasks());
		this.selectedTaskId.set('t2');
	}
}
