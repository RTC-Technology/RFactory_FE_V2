import { CommonModule, formatDate } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, OnInit, signal, untracked, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService, ConfirmationService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { SplitterModule } from 'primeng/splitter';
import { Table, TableModule } from 'primeng/table';
import { TabsModule } from 'primeng/tabs';
import { TagModule } from 'primeng/tag';
import { Textarea } from 'primeng/textarea';
import { ToastModule } from 'primeng/toast';
import { ToggleButtonModule } from 'primeng/togglebutton';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { forkJoin, Observable } from 'rxjs';
import { PermissionAwarePage } from 'src/app/core/auth/permission-aware-page';
import { PERMISSIONS } from 'src/app/core/auth/permissions';
import { MachineApiService } from 'src/app/core/services/equipment-api.service';
import { I18nService } from 'src/app/core/services/i18n.service';
import { FactoryApiService } from 'src/app/core/services/master-data-api.service';
import { RoutingOperationApiService } from 'src/app/core/services/product-api.service';
import { ProductionOrderOperationDto } from 'src/app/domain/models/production-order.model';
import { ProductionScheduleApiService, ProductionScheduleDetailApiService } from 'src/app/core/services/production-api.service';
import { ProductionOrderApiService } from 'src/app/core/services/production-order-api.service';
import { SplitStateService } from 'src/app/core/services/split-state.service';
import {
	PRODUCTION_SCHEDULE_DETAIL_PRIORITY_ENUM,
	PRODUCTION_SCHEDULE_DETAIL_STATUS_ENUM,
	PRODUCTION_SCHEDULE_STATUS_ENUM,
	PRODUCTION_SCHEDULE_STATUSES,
	PRODUCTION_SCHEDULE_DETAIL_PRIORITIES,
	PRODUCTION_SCHEDULE_DETAIL_STATUSES,
	getProductionScheduleDetailPriorityOf,
	getProductionScheduleDetailStatusOf,
	getProductionScheduleStatusOf,
	ProductionScheduleDetailDto,
	ProductionScheduleDto,
	ProductionScheduleRequest,
} from 'src/app/domain/models/production.model';
import { HasPermissionDirective } from 'src/app/shared/directives/has-permission.directive';
import {
	GanttChartComponent,
	GanttGroup,
	GanttStatusOption,
	GanttTask,
	GanttTaskChangeEvent,
	GanttTaskReorderEvent,
	PartialGanttConfig,
} from 'src/app/shared/gantt-chart';
import { CardModule } from 'primeng/card';
import { ProductionTaskComponent } from '../production-task/production-task.component';

type EntityKind = 'productionSchedule' | 'productionScheduleDetail';
const DATETIME_LOCAL = 'yyyy-MM-dd';

@Component({
	selector: 'app-production-schedule',
	imports: [
		CommonModule,
		FormsModule,
		TableModule,
		ButtonModule,
		DialogModule,
		ConfirmDialogModule,
		ToastModule,
		InputTextModule,
		InputNumberModule,
		SelectModule,
		TagModule,
		ToggleSwitchModule,
		HasPermissionDirective,
		SplitterModule,
		Textarea,
		TabsModule,
		CheckboxModule,
		ToggleButtonModule,
		GanttChartComponent,
		CardModule,
		ProductionTaskComponent
	],
	providers: [MessageService, ConfirmationService],
	standalone: true,
	templateUrl: './production-schedule.component.html',
	styleUrl: './production-schedule.component.scss',
})
export class ProductionScheduleComponent extends PermissionAwarePage implements OnInit {
	private readonly productionScheduleApi = inject(ProductionScheduleApiService);
	private readonly productionScheduleDetailApi = inject(ProductionScheduleDetailApiService);

	private readonly factoryApi = inject(FactoryApiService);
	private readonly machineApi = inject(MachineApiService);
	private readonly routingOperationApi = inject(RoutingOperationApiService);
	private readonly productionOrderApi = inject(ProductionOrderApiService);
	private readonly productionOrderOperationApi = inject(ProductionOrderApiService);

	private readonly messages = inject(MessageService);
	private readonly confirm = inject(ConfirmationService);
	readonly i18n = inject(I18nService);
	readonly split = inject(SplitStateService);
	readonly loading = computed(() => false);

	statusSeverity = getProductionScheduleStatusOf;
	detailStatusSeverity = getProductionScheduleDetailStatusOf;
	detailPrioritySeverity = getProductionScheduleDetailPriorityOf;

	// ─── Lookups ────────────────────────────────────────────────────────────────
	factoryLabel(id?: number | null): string {
		if (id == null) return '';
		const factory = this.factoryApi.items().find(f => f.id === id);
		return factory ? `${factory.factoryCode} · ${factory.factoryName}` : '';
	}

	machineLabel(id?: number | null): string {
		if (id == null) return '';
		const machine = this.machineApi.items().find(m => m.id === id);
		return machine ? `${machine.machineCode} · ${machine.machineName}` : '';
	}

	routingOperationLabel(id?: number | null): string {
		if (id == null) return '';
		const op = this.routingOperationApi.items().find(o => o.id === id);
		return op ? `${op.routingOperationCode} · ${op.routingOperationName}` : '';
	}

	productionOrderLabel(id?: number | null): string {
		if (id == null) return '';
		const order = this.productionOrderApi.items().find(o => o.id === id);
		return order ? `${order.orderNo}${order.productName ? ` · ${order.productName}` : ''}` : '';
	}

	productionOrderOperationLabel(productionOrderId?: number | null, operationId?: number | null): string {
		if (operationId == null || operationId <= 0) return '';
		const ops = this._operationsFor(productionOrderId);
		const op = ops.find(o => o.id === operationId);
		return op ? `${op.sequence} · ${op.operationCode} · ${op.operationName}` : '';
	}

	override userLabel(id?: number | null): string {
		if (id == null) return '';
		const user = this.userApi.items().find(u => u.id === id);
		return user ? `${user.code} · ${user.fullName}` : '';
	}

	statusLabel(id?: number | null): string {
		if (id == null) return '';
		const status = PRODUCTION_SCHEDULE_STATUSES.find(s => s.value === id);
		return status ? this.i18n.t(status.labelKey) : '';
	}

	detailStatusLabel(id?: number | null): string {
		if (id == null) return '';
		const status = PRODUCTION_SCHEDULE_DETAIL_STATUSES.find(s => s.value === id);
		return status ? this.i18n.t(status.labelKey) : '';
	}

	detailPriorityLabel(id?: number | null): string {
		if (id == null) return '';
		const priority = PRODUCTION_SCHEDULE_DETAIL_PRIORITIES.find(p => p.value === id);
		return priority ? this.i18n.t(priority.labelKey) : '';
	}

	readonly factoryOptions = computed(() =>
		this.factoryApi.items().map(f => ({ label: `${f.factoryCode} · ${f.factoryName}`, value: f.id })),
	);

	readonly machineOptions = computed(() =>
		this.machineApi.items().map(m => ({ label: `${m.machineCode} · ${m.machineName}`, value: m.id })),
	);

	readonly routingOperationOptions = computed(() =>
		this.routingOperationApi.items().map(o => ({ label: `${o.routingOperationCode} · ${o.routingOperationName}`, value: o.id })),
	);

	readonly productionOrderOptions = computed(() =>
		this.productionOrderApi.items().map(o => ({ label: `${o.orderNo}${o.productName ? ` · ${o.productName}` : ''}`, value: o.id })),
	);

	private readonly operationsByOrderId = signal<Record<number, ProductionOrderOperationDto[]>>({});

	productionOrderOperationOptionsFor(productionOrderId?: number | null) {
		return this._operationsFor(productionOrderId)
			.filter((op): op is ProductionOrderOperationDto & { id: number } => op.id != null)
			.map(op => ({
				label: `${op.sequence} · ${op.operationCode} · ${op.operationName}`,
				value: op.id,
			}));
	}

	readonly userOptions = computed(() =>
		this.userApi.items().map(u => ({ label: `${u.code} · ${u.fullName}`, value: u.id })),
	);

	readonly statusOptions = computed(() =>
		PRODUCTION_SCHEDULE_STATUSES.map(s => ({ label: this.i18n.t(s.labelKey), value: s.value })),
	);

	readonly detailStatusOptions = computed(() =>
		PRODUCTION_SCHEDULE_DETAIL_STATUSES.map(s => ({ label: this.i18n.t(s.labelKey), value: s.value })),
	);

	readonly detailPriorityOptions = computed(() =>
		PRODUCTION_SCHEDULE_DETAIL_PRIORITIES.map(p => ({ label: this.i18n.t(p.labelKey), value: p.value })),
	);

	// ─── Selection ──────────────────────────────────────────────────────────────
	readonly selectedSchedule = signal<ProductionScheduleDto | null>(null);
	readonly selectedDetail = signal<ProductionScheduleDetailDto | null>(null);

	readonly selectedSchedules = signal<ProductionScheduleDto[]>([]);
	readonly selectedDetails = signal<ProductionScheduleDetailDto[]>([]);

	readonly productionSchedules = computed(() => this.productionScheduleApi.items());

	readonly productionScheduleDetails = computed(() => {
		const id = this.selectedSchedule()?.id;
		if (id == null) return [];
		return this.productionScheduleDetailApi.items().filter(d => d.productionScheduleId === id);
	});

	onScheduleSelectionChange(schedules: ProductionScheduleDto[]): void {
		const prevIds = new Set(this.selectedSchedules().map(s => s.id));
		const nextIds = new Set(schedules.map(s => s.id));

		const addedIds = new Set([...nextIds].filter(id => !prevIds.has(id)));
		const removedIds = new Set([...prevIds].filter(id => !nextIds.has(id)));

		this.selectedSchedules.set(schedules);

		if (addedIds.size === 0 && removedIds.size === 0) return;

		const allDetails = this.productionScheduleDetailApi.items();
		this.selectedDetails.update(current => {
			const kept = current.filter(d => !removedIds.has(d.productionScheduleId) && !addedIds.has(d.productionScheduleId));
			const added = allDetails.filter(d => addedIds.has(d.productionScheduleId));
			return [...kept, ...added];
		});
	}

	onDetailSelectionChange(details: ProductionScheduleDetailDto[]): void {
		const currentScheduleId = this.selectedSchedule()?.id;
		const currentVisibleIds = new Set(this.productionScheduleDetails().map(d => d.id));
		const nextForCurrent = details.filter(d => currentVisibleIds.has(d.id));

		this.selectedDetails.update(prev => {
			const otherDetails = prev.filter(d => !currentVisibleIds.has(d.id));
			return [...otherDetails, ...nextForCurrent];
		});

		const hasAnyForCurrent = nextForCurrent.length > 0;

		this.selectedSchedules.update(current => {
			if (currentScheduleId == null) return current;
			const currentIds = new Set(current.map(o => o.id));

			if (hasAnyForCurrent && !currentIds.has(currentScheduleId)) {
				const schedule = this.productionSchedules().find(s => s.id === currentScheduleId);
				return schedule ? [...current, schedule] : current;
			}
			if (!hasAnyForCurrent && currentIds.has(currentScheduleId)) {
				return current.filter(o => o.id !== currentScheduleId);
			}
			return current;
		});
	}

	// ─── Global filter ──────────────────────────────────────────────────────────
	private readonly scheduleTable = viewChild<Table>('scheduleTable');
	private readonly detailTable = viewChild<Table>('detailTable');

	readonly filterFields: Record<EntityKind, string[]> = {
		productionSchedule: ['code', 'name', 'description'],
		productionScheduleDetail: ['productionOrderId', 'machineId', 'routingOperationId'],
	};

	applyFilter(kind: EntityKind, value: string): void {
		const table = {
			productionSchedule: this.scheduleTable(),
			productionScheduleDetail: this.detailTable(),
		}[kind];
		table?.filterGlobal(value, 'contains');
	}

	onFiltered(kind: EntityKind, rows: unknown[] | null | undefined): void {
		const visible = (rows ?? []) as { id: number }[];
		if (kind === 'productionSchedule') {
			this.selectedSchedule.set(this._reconcile(this.selectedSchedule(), visible as ProductionScheduleDto[]));
		} else if (kind === 'productionScheduleDetail') {
			this.selectedDetail.set(this._reconcile(this.selectedDetail(), visible as ProductionScheduleDetailDto[]));
		}
	}

	selectSchedule(schedule: ProductionScheduleDto): void {
		if (this.selectedSchedule()?.id === schedule.id) return;
		this.selectedSchedule.set(schedule);
	}

	selectDetail(detail: ProductionScheduleDetailDto): void {
		if (this.selectedDetail()?.id === detail.id) return;
		this.selectedDetail.set(detail);
	}

	constructor() {
		super(PERMISSIONS.productionSchedule);

		effect(() => {
			const schedules = this.productionSchedules();
			untracked(() => this.selectedSchedule.set(this._reconcile(this.selectedSchedule(), schedules)));
		});

		effect(() => {
			const details = this.productionScheduleDetails();
			untracked(() => this.selectedDetail.set(this._reconcile(this.selectedDetail(), details)));
		});
	}

	ngOnInit(): void {
		this.reload();
	}

	reload(): void {
		forkJoin({
			productionSchedules: this.productionScheduleApi.load(),
			productionScheduleDetails: this.productionScheduleDetailApi.load(),
			factories: this.factoryApi.load(),
			machines: this.machineApi.load(),
			routingOperations: this.routingOperationApi.load(),
			productionOrders: this.productionOrderApi.load(),
			users: this.userApi.load(),
		}).subscribe({
			error: (err: HttpErrorResponse) => this._fail(this.i18n.t('productionSchedule.err.load'), err),
		});
	}

	// ─── Gantt Chart Dialog ─────────────────────────────────────────────────────
	readonly ganttChartOpen = signal(false);
	readonly gantChartTitle = computed(() =>
		this.i18n.t('productionSchedule.ganttChart') + this.i18n.t('productionScheduleDetail.scopeOf', { name: this.selectedSchedule()?.code || '—' })
	);
	readonly referenceDate = formatDate(new Date(), DATETIME_LOCAL, "en-US")
	readonly ganttConfig = computed<PartialGanttConfig>(() => ({
		defaultViewMode: 'day',
		maxHeight: null,
		labels: {
			leftHeaderTitle: this.i18n.t('ganttDemo.leftHeaderTitle'),
		},
		tooltipWidth: 'max-content',
	}));

	readonly stats = computed(() => {
		const list = this.ganttTasks();
		const total = list.length;
		const byStatus = this.ganttStatuses().map(s => ({
			value: s.value,
			label: s.label,
			color: s.color,
			count: list.filter(t => t.status === s.value).length,
		}));
		const avgProgress = total
			? Math.round(list.reduce((sum, t) => sum + t.progress, 0) / total)
			: 0;
		return { total, byStatus, avgProgress };
	});

	readonly ganttGroups = computed<GanttGroup[]>(() => {
		const details = this.productionScheduleDetails();
		const seen = new Set<number>();
		const groups: GanttGroup[] = [];
		for (const d of details) {
			const machineId = d.machineId ?? 0;
			if (seen.has(machineId)) continue;
			seen.add(machineId);
			groups.push({
				id: String(machineId),
				title: this.machineLabel(machineId) || this.i18n.t('productionScheduleDetail.machineId.unset'),
			});
		}
		return groups;
	});

	readonly ganttStatuses = computed<GanttStatusOption[]>(() => {
		const colorMap: Record<number, string> = {
			[PRODUCTION_SCHEDULE_DETAIL_STATUS_ENUM.SCHEDULED]: '#64748b',
			[PRODUCTION_SCHEDULE_DETAIL_STATUS_ENUM.READY]: '#0ea5e9',
			[PRODUCTION_SCHEDULE_DETAIL_STATUS_ENUM.IN_PROGRESS]: '#6366f1',
			[PRODUCTION_SCHEDULE_DETAIL_STATUS_ENUM.COMPLETED]: '#10b981',
			[PRODUCTION_SCHEDULE_DETAIL_STATUS_ENUM.PAUSED]: '#f59e0b',
			[PRODUCTION_SCHEDULE_DETAIL_STATUS_ENUM.CANCELLED]: '#ef4444',
		};
		return PRODUCTION_SCHEDULE_DETAIL_STATUSES.map(s => ({
			value: s.value,
			label: this.i18n.t(s.labelKey),
			color: colorMap[s.value],
		}));
	});

	readonly ganttTasks = computed<GanttTask[]>(() => {
		const schedule = this.selectedSchedule();
		const fallbackDate = this._toLocalInput(schedule?.fromDate) ?? formatDate(new Date(), DATETIME_LOCAL, 'en-US');
		const sorted = [...this.productionScheduleDetails()].sort((a, b) => a.sequence - b.sequence);
		const prevByOrder = new Map<number, string>();

		return sorted.map(d => {
			const startDate = this._toLocalInput(d.plannedStart) ?? fallbackDate;
			const endDate = this._toLocalInput(d.plannedEnd) ?? startDate;
			const progress = d.plannedQuantity > 0
				? Math.min(100, Math.round((d.completedQuantity / d.plannedQuantity) * 100))
				: 0;
			const prevId = d.productionOrderId > 0 ? prevByOrder.get(d.productionOrderId) : undefined;
			if (d.productionOrderId > 0) {
				prevByOrder.set(d.productionOrderId, String(d.id));
			}

			return {
				id: String(d.id),
				code: this.productionOrderLabel(d.productionOrderId) || undefined,
				title: this.routingOperationLabel(d.routingOperationId)
					|| this.productionOrderOperationLabel(d.productionOrderId, d.productionOrderOperationId)
					|| `#${d.sequence}`,
				groupId: String(d.machineId ?? 0),
				startDate,
				endDate,
				progress,
				status: d.status,
				dependencies: prevId ? [prevId] : undefined,
				data: d,
			};
		});
	});

	readonly selectedTaskId = signal<string | null>('');
	readonly selectedTask = computed<ProductionScheduleDetailDto | null>(() => {
		const id = this.selectedTaskId();
		if (!id) return null;
		const detail = this.productionScheduleDetails().find(d => String(d.id) === id);
		if (!detail) return null;
		return {
			...detail,
			plannedStart: this._toLocalInput(detail.plannedStart) ?? formatDate(new Date(), DATETIME_LOCAL, 'en-US'),
			plannedEnd: this._toLocalInput(detail.plannedEnd) ?? formatDate(new Date(), DATETIME_LOCAL, 'en-US'),
			actualStart: this._toLocalInput(detail.actualStart),
			actualEnd: this._toLocalInput(detail.actualEnd),
		};
	});

	openGanttChart(): void {
		if (!this.selectedSchedule()) return;
		this.selectedTaskId.set(null);
		const orderIds = new Set(this.productionScheduleDetails().map(d => d.productionOrderId).filter(id => id > 0));
		orderIds.forEach(orderId => this.loadOrderOperations(orderId));
		this.ganttChartOpen.set(true);
	}

	onSelectTask(task: GanttTask): void {
		this.selectedTaskId.set(task.id);
		const detail = this.productionScheduleDetails().find(d => String(d.id) === task.id);
		if (detail) {
			this.loadOrderOperations(detail.productionOrderId);
		}
	}

	saveSelectedTaskDetail(detail: ProductionScheduleDetailDto): void {
		this.productionScheduleDetailApi.update(detail.id, {
			...detail,
			actualStart: detail.actualStart || null,
			actualEnd: detail.actualEnd || null,
		}).subscribe({
			next: () => {
				this.productionScheduleDetailApi.load().subscribe();
				this._ok(this.i18n.t('plant.ok.updated', { entity: this.i18n.t('productionScheduleDetail.title') }));
			},
			error: (err: HttpErrorResponse) =>
				this._fail(this.i18n.t('plant.err.saveFailed', { entity: this.i18n.t('productionScheduleDetail.title') }), err),
		});
	}

	deleteSelectedTaskDetail(detail: ProductionScheduleDetailDto): void {

		this.confirm.confirm({
			header: this.i18n.t('plant.confirm.title', { entity: this.i18n.t('productionScheduleDetail.lower') }),
			message: `${this.i18n.t('plant.confirm.message', { label: detail.productionOrderId })} ${this.i18n.t('common.notUndoable')}`,
			acceptLabel: this.i18n.t('common.delete'),
			rejectLabel: this.i18n.t('common.cancel'),
			acceptButtonStyleClass: 'p-button-danger',
			rejectButtonStyleClass: 'p-button-text',
			accept: () => this.productionScheduleDetailApi.remove(detail.id).subscribe({
				next: () => {
					this.reload();
					this._ok(this.i18n.t('plant.ok.deleted', { label: detail.productionOrderId }));
				},
				error: (err: HttpErrorResponse) =>
					this._fail(this.i18n.t('plant.err.deleteFailed', { entity: this.i18n.t('productionScheduleDetail.lower') }), err),
			}),
		});
	}

	onTaskChanged(event: GanttTaskChangeEvent): void {
		this.selectedTaskId.set(event.task.id);
		const detailId = Number(event.task.id);
		const detail = this.productionScheduleDetails().find(d => d.id === detailId);
		if (!detail) return;

		const nextMachineId = Number(event.task.groupId);
		const body: ProductionScheduleDetailDto = {
			...detail,
			plannedStart: event.task.startDate,
			plannedEnd: event.task.endDate,
			machineId: Number.isFinite(nextMachineId) && nextMachineId > 0 ? nextMachineId : detail.machineId,
		};

		this.productionScheduleDetailApi.update(detail.id, body).subscribe({
			next: () => this.productionScheduleDetailApi.load().subscribe(),
			error: (err: HttpErrorResponse) =>
				this._fail(this.i18n.t('plant.err.saveFailed', { entity: this.i18n.t('productionScheduleDetail.title') }), err),
		});
	}

	onTaskReordered(event: GanttTaskReorderEvent): void {
		this.selectedTaskId.set(event.sourceTask.id);
		const detailMap = new Map(this.productionScheduleDetails().map(d => [d.id, d]));
		const updates: Observable<ProductionScheduleDetailDto>[] = [];

		event.tasks.forEach((task, index) => {
			const detail = detailMap.get(Number(task.id));
			if (!detail) return;

			const nextSequence = index + 1;
			const parsedMachineId = Number(task.groupId);
			const nextMachineId = Number.isFinite(parsedMachineId) && parsedMachineId > 0 ? parsedMachineId : detail.machineId;

			if (detail.sequence === nextSequence && detail.machineId === nextMachineId) return;

			updates.push(
				this.productionScheduleDetailApi.update(detail.id, {
					...detail,
					sequence: nextSequence,
					machineId: nextMachineId,
				}),
			);
		});

		if (updates.length === 0) return;

		forkJoin(updates).subscribe({
			next: () => this.productionScheduleDetailApi.load().subscribe(),
			error: (err: HttpErrorResponse) =>
				this._fail(this.i18n.t('plant.err.saveFailed', { entity: this.i18n.t('productionScheduleDetail.title') }), err),
		});
	}

	// ─── Dialog ─────────────────────────────────────────────────────────────────
	readonly dialogOpen = signal(false);
	readonly productionTaskOpen = signal(false);
	readonly editingId = signal<number | null>(null);
	readonly saving = signal(false);
	readonly formError = signal('');

	form = this._emptyForm();

	readonly detailRows = signal<ProductionScheduleDetailDto[]>([]);

	private _tempItemId = -1;

	readonly dialogTitle = computed(() =>
		this.i18n.t(this.editingId() ? 'plant.dialog.edit' : 'plant.dialog.add', {
			entity: this.i18n.t('productionSchedule.lower'),
		}),
	);

	openCreate(): void {
		this.editingId.set(null);
		this.formError.set('');

		this.form = {
			...this._emptyForm(),
			code: this._nextScheduleCode(),
		};

		this.detailRows.set([]);

		this.dialogOpen.set(true);
	}

	openEdit(): void {
		const row = this.selectedSchedule();
		if (!row) return;
		this.editingId.set(row.id);
		this.formError.set('');

		this.form = {
			code: row.code,
			name: row.name,
			factoryId: row.factoryId,
			fromDate: this._toLocalInput(row.fromDate) ?? formatDate(new Date(), DATETIME_LOCAL, 'en-US'),
			toDate: this._toLocalInput(row.toDate) ?? formatDate(new Date(), DATETIME_LOCAL, 'en-US'),
			status: row.status,
			publishedDate: this._toLocalInput(row.publishedDate),
			publishedBy: row.publishedBy ?? null,
			description: row.description ?? null,
		};

		this.detailRows.set(
			this.productionScheduleDetailApi.items()
				.filter(d => d.productionScheduleId === row.id)
				.map(d => ({
					...d,
					plannedStart: this._toLocalInput(d.plannedStart) ?? formatDate(new Date(), DATETIME_LOCAL, 'en-US'),
					plannedEnd: this._toLocalInput(d.plannedEnd) ?? formatDate(new Date(), DATETIME_LOCAL, 'en-US'),
					actualStart: this._toLocalInput(d.actualStart),
					actualEnd: this._toLocalInput(d.actualEnd),
				})),
		);

		const orderIds = new Set(this.detailRows().map(d => d.productionOrderId).filter(id => id > 0));
		orderIds.forEach(orderId => this.loadOrderOperations(orderId));

		this.dialogOpen.set(true);
	}

	openTask(): void {

		this.productionTaskOpen.set(true);
	}

	save(): void {
		const error = this._validate();
		if (error) {
			this.formError.set(error);
			return;
		}

		this.saving.set(true);
		this.formError.set('');

		const id = this.editingId();

		this._saveSchedule(id).subscribe({
			next: () => {
				this.saving.set(false);
				this.dialogOpen.set(false);
				this.reload();
				this._ok(this.i18n.t(id ? 'plant.ok.updated' : 'plant.ok.created', {
					entity: this.i18n.t('productionSchedule.lower'),
				}));
			},
			error: (err: HttpErrorResponse) => {
				this.saving.set(false);
				this.formError.set(
					err.error?.message
					|| this.i18n.t('plant.err.saveFailed', { entity: this.i18n.t('productionSchedule.lower') }),
				);
			},
		});
	}

	askDelete(): void {
		const row = this.selectedSchedule();
		if (!row) return;

		this.confirm.confirm({
			header: this.i18n.t('plant.confirm.title', { entity: this.i18n.t('productionSchedule.lower') }),
			message: `${this.i18n.t('plant.confirm.message', { label: row.code })} ${this.i18n.t('common.notUndoable')}`,
			acceptLabel: this.i18n.t('common.delete'),
			rejectLabel: this.i18n.t('common.cancel'),
			acceptButtonStyleClass: 'p-button-danger',
			rejectButtonStyleClass: 'p-button-text',
			accept: () => this.productionScheduleApi.remove(row.id).subscribe({
				next: () => {
					this.reload();
					this._ok(this.i18n.t('plant.ok.deleted', { label: row.code }));
				},
				error: (err: HttpErrorResponse) =>
					this._fail(this.i18n.t('plant.err.deleteFailed', { entity: this.i18n.t('productionSchedule.lower') }), err),
			}),
		});
	}

	// ─── Child grids ────────────────────────────────────────────────────────────
	addDetailRow(): void {
		this.detailRows.update(rows => [...rows, this._emptyDetailRow()]);
	}

	removeDetailRow(row: ProductionScheduleDetailDto): void {
		this.detailRows.update(rows => rows.filter(r => r !== row));
	}

	onProductionOrderChange(productionOrderId: number, row: ProductionScheduleDetailDto): void {
		const order = this.productionOrderApi.items().find(x => x.id == productionOrderId);

		row.productionOrderId = productionOrderId;
		row.productionOrderOperationId = 0;
		row.plannedQuantity = order?.plannedQuantity ?? row.plannedQuantity;
		this.loadOrderOperations(productionOrderId);
	}

	onProductionOrderOperationChange(operationId: number, row: ProductionScheduleDetailDto): void {
		row.productionOrderOperationId = operationId;
		const op = this._operationsFor(row.productionOrderId).find(o => o.id === operationId);
		if (!op) return;
		if (op.routingOperationId) {
			row.routingOperationId = op.routingOperationId;
		}
		if (op.machineId) {
			row.machineId = op.machineId;
		}
		if (op.sequence) {
			row.sequence = op.sequence;
		}
	}

	loadOrderOperations(productionOrderId?: number | null): void {
		if (!productionOrderId || productionOrderId <= 0) return;
		if (this.operationsByOrderId()[productionOrderId]) return;

		const existing = this.productionOrderApi.items().find(o => o.id === productionOrderId);
		if (existing?.operations?.length) {
			this.operationsByOrderId.update(map => ({ ...map, [productionOrderId]: existing.operations! }));
			return;
		}

		this.productionOrderApi.getById(productionOrderId).subscribe({
			next: order => {
				this.operationsByOrderId.update(map => ({ ...map, [productionOrderId]: order.operations ?? [] }));
			},
		});
	}

	private _operationsFor(productionOrderId?: number | null): ProductionOrderOperationDto[] {
		if (!productionOrderId || productionOrderId <= 0) return [];
		return this.operationsByOrderId()[productionOrderId]
			?? this.productionOrderApi.items().find(o => o.id === productionOrderId)?.operations
			?? [];
	}

	// ─── Internals ──────────────────────────────────────────────────────────────
	private _emptyForm() {
		return {
			code: '',
			name: '',
			factoryId: 0,
			fromDate: formatDate(new Date(), DATETIME_LOCAL, 'en-US'),
			toDate: formatDate(new Date(), DATETIME_LOCAL, 'en-US'),
			status: PRODUCTION_SCHEDULE_STATUS_ENUM.DRAFT,
			publishedDate: null as string | null,
			publishedBy: null as number | null,
			description: null as string | null,
		};
	}

	private _emptyDetailRow(): ProductionScheduleDetailDto {
		const today = formatDate(new Date(), DATETIME_LOCAL, 'en-US');
		return {
			id: this._tempItemId--,
			productionScheduleId: this.editingId() ?? 0,
			productionOrderId: 0,
			productionOrderOperationId: 0,
			routingOperationId: 0,
			sequence: this.detailRows().length + 1,
			factoryId: this.form.factoryId || 0,
			machineId: 0,
			plannedQuantity: 0,
			completedQuantity: 0,
			setupTime: 0,
			productionTime: 0,
			plannedStart: today,
			plannedEnd: today,
			actualStart: null,
			actualEnd: null,
			priority: PRODUCTION_SCHEDULE_DETAIL_PRIORITY_ENUM.NORMAL,
			status: PRODUCTION_SCHEDULE_DETAIL_STATUS_ENUM.SCHEDULED,
			isLocked: false,
		};
	}

	private _validate(): string {
		const code = this.form.code.trim();
		const name = this.form.name.trim();

		if (!code) {
			return this.i18n.t('productionSchedule.err.codeRequired');
		}

		if (!name) {
			return this.i18n.t('productionSchedule.err.nameRequired');
		}

		if (!this.form.factoryId) {
			return this.i18n.t('productionSchedule.err.factoryRequired');
		}

		if (!this.form.fromDate) {
			return this.i18n.t('productionSchedule.err.fromDateRequired');
		}

		if (!this.form.toDate) {
			return this.i18n.t('productionSchedule.err.toDateRequired');
		}

		const clash = this.productionSchedules().find(
			s => s.code.toLowerCase() === code.toLowerCase() && s.id !== this.editingId(),
		);

		return clash
			? this.i18n.t('productionSchedule.err.codeTaken', { code })
			: '';
	}

	private _saveSchedule(id: number | null): Observable<ProductionScheduleDto> {
		const scheduleId = id ?? 0;
		const body: ProductionScheduleRequest = {
			code: this.form.code.trim(),
			name: this.form.name.trim(),
			factoryId: this.form.factoryId,
			fromDate: this.form.fromDate,
			toDate: this.form.toDate,
			status: this.form.status,
			publishedDate: this.form.publishedDate || null,
			publishedBy: this.form.publishedBy ?? null,
			description: this.form.description ?? null,
			productionScheduleDetails: this.detailRows().map(r => ({
				id: r.id <= 0 ? 0 : r.id,
				productionScheduleId: scheduleId,
				productionOrderId: r.productionOrderId,
				productionOrderOperationId: r.productionOrderOperationId,
				routingOperationId: r.routingOperationId,
				sequence: r.sequence,
				factoryId: r.factoryId || this.form.factoryId,
				machineId: r.machineId,
				plannedQuantity: r.plannedQuantity,
				completedQuantity: r.completedQuantity,
				setupTime: r.setupTime,
				productionTime: r.productionTime,
				plannedStart: r.plannedStart,
				plannedEnd: r.plannedEnd,
				actualStart: r.actualStart || null,
				actualEnd: r.actualEnd || null,
				priority: r.priority,
				status: r.status,
				isLocked: r.isLocked,
			})),
		};

		return id ? this.productionScheduleApi.update(id, body) : this.productionScheduleApi.create(body);
	}

	private _nextScheduleCode(): string {
		const prefix = 'PS';
		const datePart = formatDate(new Date(), 'yyyyMMdd', 'en-US');
		const prefixWithDate = `${prefix}_${datePart}_`;

		const existing = this.productionSchedules().filter(r => r.code.startsWith(prefixWithDate));

		let stt = 1;
		if (existing.length > 0) {
			const numbers = existing
				.map(r => {
					const match = r.code.match(new RegExp(`^${prefix}_${datePart}_(\\d+)$`));
					return match ? Number(match[1]) : 0;
				})
				.filter(n => n > 0);

			if (numbers.length > 0) {
				stt = Math.max(...numbers) + 1;
			}
		}

		return `${prefixWithDate}${String(stt).padStart(3, '0')}`;
	}

	private _toLocalInput(value: string | null | undefined): string | null {
		if (!value) return null;
		const date = new Date(value);
		return isNaN(date.getTime()) ? null : formatDate(date, DATETIME_LOCAL, 'en-US');
	}

	private _reconcile<T extends { id: number }>(current: T | null, rows: T[]): T | null {
		const match = current ? rows.find(row => row.id === current.id) : undefined;
		return match ?? rows[0] ?? null;
	}

	private _ok(detail: string): void {
		this.messages.add({ severity: 'success', summary: this.i18n.t('common.success'), detail, life: 2500 });
	}

	private _fail(detail: string, err?: HttpErrorResponse): void {
		this.messages.add({
			severity: 'error',
			summary: this.i18n.t('common.error'),
			detail: err?.error?.message || detail,
			life: 4500,
		});
	}
}
