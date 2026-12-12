import { CommonModule, formatDate } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, input, linkedSignal, OnInit, signal, untracked, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService, ConfirmationService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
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
import { forkJoin, map, Observable } from 'rxjs';
import { PermissionAwarePage } from 'src/app/core/auth/permission-aware-page';
import { PERMISSIONS } from 'src/app/core/auth/permissions';
import { EmployeeApiService } from 'src/app/core/services/employee-api.service';
import { MachineApiService } from 'src/app/core/services/equipment-api.service';
import { I18nService } from 'src/app/core/services/i18n.service';
import { FactoryApiService } from 'src/app/core/services/master-data-api.service';
import { ProductionTeamApiService, ProductionTeamEmployeeApiService, WorkshopApiService } from 'src/app/core/services/organization-api.service';
import { RoutingOperationApiService } from 'src/app/core/services/product-api.service';
import {
	ProductionScheduleApiService,
	ProductionScheduleDetailApiService,
	ProductionTaskApiService,
	ProductionTaskAssignmentApiService,
	ProductionTaskExecutionApiService,
	ProductionTaskResultApiService,
} from 'src/app/core/services/production-api.service';
import { ProductionOrderApiService } from 'src/app/core/services/production-order-api.service';
import { SplitStateService } from 'src/app/core/services/split-state.service';
import { ProductionOrderOperationDto } from 'src/app/domain/models/production-order.model';
import {
	PRODUCTION_TASK_ASSIGNMENT_ROLE_TYPES,
	PRODUCTION_TASK_ASSIGNMENT_STATUS_ENUM,
	PRODUCTION_TASK_ASSIGNMENT_STATUSES,
	PRODUCTION_TASK_ASSIGNMENT_ROLE_TYPE_ENUM,
	PRODUCTION_TASK_EXECUTION_ACTION_TYPE_ENUM,
	PRODUCTION_TASK_EXECUTION_ACTION_TYPES,
	PRODUCTION_TASK_PRIORITIES,
	PRODUCTION_TASK_PRIORITY_ENUM,
	PRODUCTION_TASK_STATUS_ENUM,
	PRODUCTION_TASK_STATUSES,
	getProductionTaskAssignmentRoleTypeOf,
	getProductionTaskAssignmentStatusOf,
	getProductionTaskExecutionActionTypeOf,
	getProductionTaskPriorityOf,
	getProductionTaskStatusOf,
	ProductionTaskAssignmentDto,
	ProductionTaskDto,
	ProductionTaskExecutionDto,
	ProductionTaskRequest,
	ProductionTaskResultDto,
	ProductionScheduleDetailDto,
	ProductionTaskExecutionRequest,
	ProductionTaskResultRequest,
} from 'src/app/domain/models/production.model';
import { HasPermissionDirective } from 'src/app/shared/directives/has-permission.directive';

type EntityKind =
	| 'productionTask'
	| 'productionTaskAssignment'
	| 'productionTaskExecution'
	| 'productionTaskResult';
const DATETIME_LOCAL = 'yyyy-MM-ddTHH:mm';

const LABEL_KEYS: Record<EntityKind, string> = {
	productionTaskExecution: 'productionTaskExecution.lower',
	productionTaskResult: 'productionTaskResult.lower',
	productionTask: 'productionTask.lower',
	productionTaskAssignment: 'productionTaskAssignment.lower',
};

export interface ProductionTaskAssignmentOption {
	value: number;
	label: string;
	taskNo: string;
	employeeName: string;
	assignedDate?: string | null;
	roleTypeLable: string;
	roleTypeSeverity: 'info' | 'warn' | 'success' | undefined;
	plannedQuantity: number;
	statusLabel: string;
	statusSeverity: 'info' | 'danger' | 'success' | undefined;
}

@Component({
	selector: 'app-production-task',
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
	],
	providers: [MessageService, ConfirmationService],
	standalone: true,
	templateUrl: './production-task.component.html',
	styleUrl: './production-task.component.scss',
})
export class ProductionTaskComponent extends PermissionAwarePage implements OnInit {
	readonly _productionScheduleDetailDtos = input<ProductionScheduleDetailDto[] | null>([]);
	readonly productionScheduleDetailDtos = linkedSignal<ProductionScheduleDetailDto[]>(() => this._productionScheduleDetailDtos() ?? [],);

	private readonly productionTaskApi = inject(ProductionTaskApiService);
	private readonly productionTaskAssignmentApi = inject(ProductionTaskAssignmentApiService);
	private readonly productionTaskExecutionApi = inject(ProductionTaskExecutionApiService);
	private readonly productionTaskResultApi = inject(ProductionTaskResultApiService);

	private readonly productionScheduleApi = inject(ProductionScheduleApiService);
	private readonly productionScheduleDetailApi = inject(ProductionScheduleDetailApiService);
	private readonly factoryApi = inject(FactoryApiService);
	private readonly workshopApi = inject(WorkshopApiService);
	private readonly machineApi = inject(MachineApiService);
	private readonly productionTeamApi = inject(ProductionTeamApiService);
	private readonly productionTeamEmpApi = inject(ProductionTeamEmployeeApiService);
	private readonly routingOperationApi = inject(RoutingOperationApiService);
	private readonly productionOrderApi = inject(ProductionOrderApiService);
	private readonly employeeApi = inject(EmployeeApiService);

	private readonly messages = inject(MessageService);
	private readonly confirm = inject(ConfirmationService);
	readonly i18n = inject(I18nService);
	readonly split = inject(SplitStateService);
	readonly loading = computed(() => false);

	statusSeverity = getProductionTaskStatusOf;
	prioritySeverity = getProductionTaskPriorityOf;
	assignmentRoleTypeSeverity = getProductionTaskAssignmentRoleTypeOf;
	assignmentStatusSeverity = getProductionTaskAssignmentStatusOf;
	executionActionTypeSeverity = getProductionTaskExecutionActionTypeOf;

	// ─── Lookups ────────────────────────────────────────────────────────────────
	factoryLabel(id?: number | null): string {
		if (id == null) return '';
		const factory = this.factoryApi.items().find(f => f.id === id);
		return factory ? `${factory.factoryCode} · ${factory.factoryName}` : '';
	}

	workshopLabel(id?: number | null): string {
		if (id == null) return '';
		const workshop = this.workshopApi.items().find(w => w.id === id);
		return workshop ? `${workshop.workshopCode} · ${workshop.workshopName}` : '';
	}

	machineLabel(id?: number | null): string {
		if (id == null) return '';
		const machine = this.machineApi.items().find(m => m.id === id);
		return machine ? `${machine.machineCode} · ${machine.machineName}` : '';
	}

	productionTeamLabel(id?: number | null): string {
		if (id == null) return '';
		const team = this.productionTeamApi.items().find(t => t.id === id);
		return team ? `${team.teamCode} · ${team.teamName}` : '';
	}

	employeeLabel(id?: number | null): string {
		if (id == null) return '';
		const emp = this.employeeApi.items().find(e => e.id === id);
		return emp ? `${emp.employeeCode} · ${emp.fullName}` : '';
	}

	productionScheduleLabel(id?: number | null): string {
		if (id == null) return '';
		const schedule = this.productionScheduleApi.items().find(s => s.id === id);
		return schedule ? `${schedule.code} · ${schedule.name}` : '';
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

	statusLabel(id?: number | null): string {
		if (id == null) return '';
		const status = PRODUCTION_TASK_STATUSES.find(s => s.value === id);
		return status ? this.i18n.t(status.labelKey) : '';
	}

	priorityLabel(id?: number | null): string {
		if (id == null) return '';
		const priority = PRODUCTION_TASK_PRIORITIES.find(p => p.value === id);
		return priority ? this.i18n.t(priority.labelKey) : '';
	}

	assignmentRoleTypeLabel(id?: number | null): string {
		if (id == null) return '';
		const role = PRODUCTION_TASK_ASSIGNMENT_ROLE_TYPES.find(r => r.value === id);
		return role ? this.i18n.t(role.labelKey) : '';
	}

	assignmentStatusLabel(id?: number | null): string {
		if (id == null) return '';
		const status = PRODUCTION_TASK_ASSIGNMENT_STATUSES.find(s => s.value === id);
		return status ? this.i18n.t(status.labelKey) : '';
	}

	executionActionTypeLabel(id?: number | null): string {
		if (id == null) return '';
		const action = PRODUCTION_TASK_EXECUTION_ACTION_TYPES.find(a => a.value === id);
		return action ? this.i18n.t(action.labelKey) : '';
	}

	productionTaskLabel(id?: number | null): string {
		if (id == null) return '';
		const task = this.productionTaskApi.items().find(a => a.id === id);
		return task ? `${task.taskNo}` : '';
	}

	readonly factoryOptions = computed(() =>
		this.factoryApi.items().map(f => ({ label: `${f.factoryCode} · ${f.factoryName}`, value: f.id })),
	);

	readonly workshopOptions = computed(() =>
		this.workshopApi.items().map(w => ({ label: `${w.workshopCode} · ${w.workshopName}`, value: w.id })),
	);

	readonly machineOptions = computed(() =>
		this.machineApi.items().map(m => ({ label: `${m.machineCode} · ${m.machineName}`, value: m.id })),
	);

	readonly productionTeamOptions = computed(() =>
		this.productionTeamApi.items().map(t => ({ label: `${t.teamCode} · ${t.teamName}`, value: t.id })),
	);

	readonly employeeOptions = computed(() =>
		this.employeeApi.items().map(e => ({ label: `${e.employeeCode} · ${e.fullName}`, value: e.id })),
	);

	readonly productionScheduleOptions = computed(() =>
		this.productionScheduleApi.items().map(s => ({ label: `${s.code} · ${s.name}`, value: s.id })),
	);

	productionScheduleDetailOptionsFor(scheduleId?: number | null) {
		if (!scheduleId || scheduleId <= 0) return [];
		return this.productionScheduleDetailApi.items()
			.filter(d => d.productionScheduleId === scheduleId)
			.map(d => ({
				label: `#${d.sequence} · ${this.productionOrderLabel(d.productionOrderId) || d.productionOrderId}`,
				value: d.id,
			}));
	}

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

	readonly statusOptions = computed(() =>
		PRODUCTION_TASK_STATUSES.map(s => ({ label: this.i18n.t(s.labelKey), value: s.value })),
	);

	readonly priorityOptions = computed(() =>
		PRODUCTION_TASK_PRIORITIES.map(p => ({ label: this.i18n.t(p.labelKey), value: p.value })),
	);

	readonly assignmentRoleTypeOptions = computed(() =>
		PRODUCTION_TASK_ASSIGNMENT_ROLE_TYPES.map(r => ({ label: this.i18n.t(r.labelKey), value: r.value })),
	);

	readonly assignmentStatusOptions = computed(() =>
		PRODUCTION_TASK_ASSIGNMENT_STATUSES.map(s => ({ label: this.i18n.t(s.labelKey), value: s.value })),
	);

	readonly executionActionTypeOptions = computed(() =>
		PRODUCTION_TASK_EXECUTION_ACTION_TYPES.map(a => ({ label: this.i18n.t(a.labelKey), value: a.value })),
	);

	readonly productionTaskOptions = computed(() =>
		this.productionTaskApi.items().map(a => ({ label: a.taskNo, value: a.id })),
	);

	readonly productionTaskAssignmentOptions = computed<ProductionTaskAssignmentOption[]>(() => {
		const task = new Map(this.productionTaskApi.items().map(t => [t.id, t.taskNo]));
		const employee = new Map(this.employeeApi.items().map(e => [e.id, e.fullName]));
		return this.productionTaskAssignmentApi.items().map(p => {
			const status = getProductionTaskAssignmentStatusOf(p.status);
			const roleType = getProductionTaskAssignmentRoleTypeOf(p.roleType);
			return {
				value: p.id,
				label: `${(p.productionTaskId != null ? task.get(p.productionTaskId) ?? '' : '')} · ${(p.employeeId != null ? employee.get(p.employeeId) ?? '' : '')}`,
				taskNo: (p.productionTaskId != null ? task.get(p.productionTaskId) ?? '' : ''),
				employeeName: (p.employeeId != null ? employee.get(p.employeeId) ?? '' : ''),
				assignedDate: p.assignedDate ?? null,
				roleTypeLable: roleType ? this.i18n.t(roleType.labelKey) : '',
				roleTypeSeverity: roleType?.severity,
				plannedQuantity: p.plannedQuantity,
				statusLabel: status ? this.i18n.t(status.labelKey) : '',
				statusSeverity: status?.severity,
			};
		});
	});

	// ─── Selection ──────────────────────────────────────────────────────────────
	readonly selectedTask = signal<ProductionTaskDto | null>(null);
	readonly selectedAssignment = signal<ProductionTaskAssignmentDto | null>(null);
	readonly selectedExecution = signal<ProductionTaskExecutionDto | null>(null);
	readonly selectedResult = signal<ProductionTaskResultDto | null>(null);

	readonly selectedTasks = signal<ProductionTaskDto[] | []>([]);
	readonly selectedTaskAssignments = signal<ProductionTaskAssignmentDto[] | []>([]);

	readonly productionTasks = computed(() => this.productionTaskApi.items());

	readonly productionTaskAssignments = computed(() => {
		const id = this.selectedTask()?.id;
		if (id == null) return [];
		return this.productionTaskAssignmentApi.items().filter(a => a.productionTaskId === id);
	});

	readonly productionTaskExecutions = computed(() => {
		const id = this.selectedTask()?.id;
		if (id == null) return [];
		return this.productionTaskExecutionApi.items().filter(e => e.productionTaskId === id);
	});

	readonly productionTaskResults = computed(() => {
		const id = this.selectedAssignment()?.id;
		if (id == null) return [];
		return this.productionTaskResultApi.items().filter(r => r.productionTaskAssignmentId === id);
	});

	// ─── Global filter ──────────────────────────────────────────────────────────
	private readonly taskTable = viewChild<Table>('taskTable');
	private readonly assignmentTable = viewChild<Table>('assignmentTable');
	private readonly executionTable = viewChild<Table>('executionTable');
	private readonly resultTable = viewChild<Table>('resultTable');

	readonly filterFields: Record<EntityKind, string[]> = {
		productionTask: ['taskNo', 'description', 'remark'],
		productionTaskAssignment: ['employeeId', 'remark'],
		productionTaskExecution: ['employeeId', 'reason', 'remark'],
		productionTaskResult: ['employeeId', 'remark'],
	};

	applyFilter(kind: EntityKind, value: string): void {
		const table = {
			productionTask: this.taskTable(),
			productionTaskAssignment: this.assignmentTable(),
			productionTaskExecution: this.executionTable(),
			productionTaskResult: this.resultTable(),
		}[kind];
		table?.filterGlobal(value, 'contains');
	}

	onFiltered(kind: EntityKind, rows: unknown[] | null | undefined): void {
		const visible = (rows ?? []) as { id: number }[];
		if (kind === 'productionTask') {
			this.selectedTask.set(this._reconcile(this.selectedTask(), visible as ProductionTaskDto[]));
		} else if (kind === 'productionTaskAssignment') {
			this.selectedAssignment.set(this._reconcile(this.selectedAssignment(), visible as ProductionTaskAssignmentDto[]));
		} else if (kind === 'productionTaskExecution') {
			this.selectedExecution.set(this._reconcile(this.selectedExecution(), visible as ProductionTaskExecutionDto[]));
		} else if (kind === 'productionTaskResult') {
			this.selectedResult.set(this._reconcile(this.selectedResult(), visible as ProductionTaskResultDto[]));
		}
	}

	selectTask(task: ProductionTaskDto): void {
		if (this.selectedTask()?.id === task.id) return;
		this.selectedTask.set(task);
	}

	selectAssignment(assignment: ProductionTaskAssignmentDto): void {
		if (this.selectedAssignment()?.id === assignment.id) return;
		this.selectedAssignment.set(assignment);
	}

	selectExecution(execution: ProductionTaskExecutionDto): void {
		if (this.selectedExecution()?.id === execution.id) return;
		this.selectedExecution.set(execution);
	}

	selectResult(result: ProductionTaskResultDto): void {
		if (this.selectedResult()?.id === result.id) return;
		this.selectedResult.set(result);
	}

	constructor() {
		super(PERMISSIONS.productionTask);

		effect(() => {
			const tasks = this.productionTasks();
			untracked(() => this.selectedTask.set(this._reconcile(this.selectedTask(), tasks)));
		});

		effect(() => {
			const assignments = this.productionTaskAssignments();
			untracked(() => this.selectedAssignment.set(this._reconcile(this.selectedAssignment(), assignments)));
		});

		effect(() => {
			const executions = this.productionTaskExecutions();
			untracked(() => this.selectedExecution.set(this._reconcile(this.selectedExecution(), executions)));
		});

		effect(() => {
			const results = this.productionTaskResults();
			untracked(() => this.selectedResult.set(this._reconcile(this.selectedResult(), results)));
		});
	}

	ngOnInit(): void {
		this.reload();

		if (this._productionScheduleDetailDtos()?.length) this.openCreate();
	}

	reload(): void {
		forkJoin({
			productionTasks: this.productionTaskApi.load(),
			productionTaskAssignments: this.productionTaskAssignmentApi.load(),
			productionTaskExecutions: this.productionTaskExecutionApi.load(),
			productionTaskResults: this.productionTaskResultApi.load(),
			productionSchedules: this.productionScheduleApi.load(),
			productionScheduleDetails: this.productionScheduleDetailApi.load(),
			factories: this.factoryApi.load(),
			workshops: this.workshopApi.load(),
			machines: this.machineApi.load(),
			productionTeams: this.productionTeamApi.load(),
			productionTeamEmps: this.productionTeamEmpApi.load(),
			routingOperations: this.routingOperationApi.load(),
			productionOrders: this.productionOrderApi.load(),
			employees: this.employeeApi.load(),
		}).subscribe({
			error: (err: HttpErrorResponse) => this._fail(this.i18n.t('productionTask.err.load'), err),
		});
	}

	// ─── Dialog ─────────────────────────────────────────────────────────────────
	readonly dialogOpen = signal(false);
	readonly executionDialogOpen = signal(false);
	readonly resultDialogOpen = signal(false);
	readonly dialogKind = signal<EntityKind>('productionTaskExecution');

	readonly editingId = signal<number | null>(null);
	readonly saving = signal(false);
	readonly formError = signal('');

	// form = this._emptyForm();

	// readonly assignmentRows = signal<ProductionTaskAssignmentDto[]>([]);
	readonly executionRows = signal<ProductionTaskExecutionDto[]>([]);
	readonly resultRows = signal<ProductionTaskResultDto[]>([]);

	tabs: { title: string; value: number; content: ProductionTaskRequest }[] = [];
	addNewTab(tab: { title: string; value: number; content: ProductionTaskRequest }): void {
		this.tabs.push(tab);
	}

	private _tempItemId = -1;

	readonly dialogTitle = computed(() =>
		this.i18n.t(this.editingId() ? 'plant.dialog.edit' : 'plant.dialog.add', {
			entity: this.i18n.t('productionTask.lower'),
		}),
	);

	openCreate(): void {
		this.editingId.set(null);
		this.formError.set('');

		// this.form = {
		// 	...this._emptyForm(),
		// 	taskNo: this._nextTaskNo(),
		// };

		// this.assignmentRows.set([]);

		this.tabs = [];
		this._taskNos = [];

		this._handleSchedule();

		this.dialogOpen.set(true);
	}

	openEdit(): void {
		const row = this.selectedTask();
		if (!row) return;
		this.editingId.set(row.id);
		this.formError.set('');

		const task: ProductionTaskDto = {
			id: row.id,
			taskNo: row.taskNo,
			productionScheduleId: row.productionScheduleId,
			productionScheduleDetailId: row.productionScheduleDetailId,
			productionOrderId: row.productionOrderId,
			productionOrderOperationId: row.productionOrderOperationId,
			routingOperationId: row.routingOperationId,
			factoryId: row.factoryId,
			workshopId: row.workshopId ?? null,
			machineId: row.machineId,
			productionTeamId: row.productionTeamId ?? null,
			plannedQuantity: row.plannedQuantity,
			startedQuantity: row.startedQuantity,
			goodQuantity: row.goodQuantity,
			defectQuantity: row.defectQuantity,
			reworkQuantity: row.reworkQuantity,
			plannedStartDate: this._toLocalInput(row.plannedStartDate),
			plannedEndDate: this._toLocalInput(row.plannedEndDate),
			actualStartDate: this._toLocalInput(row.actualStartDate),
			actualEndDate: this._toLocalInput(row.actualEndDate),
			priority: row.priority,
			status: row.status,
			description: row.description ?? null,
			remark: row.remark ?? null,
			productionTaskAssignments: this.productionTaskAssignmentApi.items()
				.filter(a => a.productionTaskId === row.id)
				.map(a => ({
					...a,
					assignedDate: this._toLocalInput(a.assignedDate),
				})),
			productionTaskExecutions: [],
			productionTaskResults: [],

		};

		this.addNewTab({ title: task.taskNo, value: 0, content: task });

		// this.assignmentRows.set(
		// 	this.productionTaskAssignmentApi.items()
		// 		.filter(a => a.productionTaskId === row.id)
		// 		.map(a => ({
		// 			...a,
		// 			assignedDate: this._toLocalInput(a.assignedDate),
		// 		})),
		// );

		// this.executionRows.set(
		// 	this.productionTaskExecutionApi.items()
		// 		.filter(e => e.productionTaskId === row.id)
		// 		.map(e => ({
		// 			...e,
		// 			actionDate: this._toLocalInput(e.actionDate) ?? formatDate(new Date(), DATETIME_LOCAL, 'en-US'),
		// 		})),
		// );

		// this.resultRows.set(
		// 	this.productionTaskResultApi.items()
		// 		.filter(r => r.productionTaskId === row.id)
		// 		.map(r => ({
		// 			...r,
		// 			reportDate: this._toLocalInput(r.reportDate) ?? formatDate(new Date(), DATETIME_LOCAL, 'en-US'),
		// 		})),
		// );

		if (row.productionOrderId > 0) {
			this.loadOrderOperations(row.productionOrderId);
		}

		this.dialogOpen.set(true);
	}

	openExecution() {
		this.dialogKind.set('productionTaskExecution');

		const taskIds = this.selectedTasks().map(x => x.id);

		let taskExecutions = this.productionTaskExecutionApi.items()
			// .filter(x => taskIds.includes(x.productionTaskId))
			.map(e => ({
				...e,
				actionDate: this._toLocalInput(e.actionDate) ?? formatDate(new Date(), DATETIME_LOCAL, 'en-US'),
			}));

		if (taskIds.length) {
			taskExecutions = taskExecutions.filter(x => taskIds.includes(x.productionTaskId ?? 0));
		}

		if (!taskExecutions.length) {
			taskExecutions = this.selectedTasks().map(t => ({
				...this._emptyExecutionRow(),
				productionTaskId: t.id,
				actionDate: formatDate(new Date(), DATETIME_LOCAL, 'en-US'),
			}));
		}

		this.executionRows.set(taskExecutions);
		this.executionDialogOpen.set(true);
	}

	openResult() {
		this.dialogKind.set('productionTaskResult');

		const taskAssignmentIds = this.selectedTaskAssignments().map(x => x.id);
		const assignmentPlannedQty = new Map(
			this.productionTaskAssignmentApi.items().map(a => [a.id, a.plannedQuantity]),
		);

		let taskResults = this.productionTaskResultApi.items()
			// .filter(x => taskAssignmentIds.includes(x.productionTaskAssignmentId ?? 0))
			.map(r => ({
				...r,
				plannedQuantity: r.productionTaskAssignmentId != null
					? assignmentPlannedQty.get(r.productionTaskAssignmentId) ?? 0
					: 0,
				reportDate: this._toLocalInput(r.reportDate) ?? formatDate(new Date(), DATETIME_LOCAL, 'en-US'),
			}));

		if (taskAssignmentIds.length) {
			taskResults = taskResults.filter(x => taskAssignmentIds.includes(x.productionTaskAssignmentId ?? 0));
		}

		if (!taskResults.length) {
			taskResults = this.selectedTaskAssignments().map(t => ({
				...this._emptyResultRow(),
				productionTaskId: t.productionTaskId,
				productionTaskAssignmentId: t.id,
				employeeId: t.employeeId,
				plannedQuantity: t.plannedQuantity,
				reportDate: formatDate(new Date(), DATETIME_LOCAL, 'en-US'),
			}));
		}

		this.resultRows.set(taskResults);
		this.resultDialogOpen.set(true);
	}

	save(): void {
		for (let i = 0; i < this.tabs.length; i++) {
			const tab = this.tabs[i];

			const error = this._validate(tab);
			if (error) {
				this.formError.set(error);
				return;
			}
		}

		this.saving.set(true);
		this.formError.set('');

		const id = this.editingId();

		forkJoin(this.tabs.map(tab => this._saveTask(id, tab))).subscribe({
			next: () => {
				this.saving.set(false);
				this.dialogOpen.set(false);
				this.reload();
				this._ok(this.i18n.t(id ? 'plant.ok.updated' : 'plant.ok.created', {
					entity: this.i18n.t('productionTask.lower'),
				}));

				this.tabs = [];
				this.productionScheduleDetailDtos.set([]);
			},
			error: (err: HttpErrorResponse) => {
				this.saving.set(false);
				this.formError.set(err.error?.message
					|| this.i18n.t('plant.err.saveFailed', { entity: this.i18n.t('productionTask.lower') }));
			},
		});


		// this._saveTask(id).subscribe({
		// 	next: () => {
		// 		this.saving.set(false);
		// 		this.dialogOpen.set(false);
		// 		this.reload();
		// 		this._ok(this.i18n.t(id ? 'plant.ok.updated' : 'plant.ok.created', {
		// 			entity: this.i18n.t('productionTask.lower'),
		// 		}));
		// 	},
		// 	error: (err: HttpErrorResponse) => {
		// 		this.saving.set(false);
		// 		this.formError.set(
		// 			err.error?.message
		// 			|| this.i18n.t('plant.err.saveFailed', { entity: this.i18n.t('productionTask.lower') }),
		// 		);
		// 	},
		// });
	}

	saveExecution(): void {

		this.saving.set(true);
		this.formError.set('');

		this._saveTaskExecution().subscribe({
			next: () => {
				this.saving.set(false);
				this.executionDialogOpen.set(false);
				this.reload();
				this._ok(this.i18n.t(0 ? 'plant.ok.updated' : 'plant.ok.created', {
					entity: this.i18n.t('productionTaskExecution.lower'),
				}));
			},
			error: (err: HttpErrorResponse) => {
				this.saving.set(false);
				this.formError.set(
					err.error?.message
					|| this.i18n.t('plant.err.saveFailed', { entity: this.i18n.t('productionTaskExecution.lower') }),
				);
			},
		});
	}

	saveResult(): void {

		this.saving.set(true);
		this.formError.set('');

		this._saveTaskResult().subscribe({
			next: () => {
				this.saving.set(false);
				this.resultDialogOpen.set(false);
				this.reload();
				this._ok(this.i18n.t(0 ? 'plant.ok.updated' : 'plant.ok.created', {
					entity: this.i18n.t('productionTaskResult.lower'),
				}));
			},
			error: (err: HttpErrorResponse) => {
				this.saving.set(false);
				this.formError.set(
					err.error?.message
					|| this.i18n.t('plant.err.saveFailed', { entity: this.i18n.t('productionTaskResult.lower') }),
				);
			},
		});
	}

	askDelete(): void {
		const row = this.selectedTask();
		if (!row) return;

		this.confirm.confirm({
			header: this.i18n.t('plant.confirm.title', { entity: this.i18n.t('productionTask.lower') }),
			message: `${this.i18n.t('plant.confirm.message', { label: row.taskNo })} ${this.i18n.t('common.notUndoable')}`,
			acceptLabel: this.i18n.t('common.delete'),
			rejectLabel: this.i18n.t('common.cancel'),
			acceptButtonStyleClass: 'p-button-danger',
			rejectButtonStyleClass: 'p-button-text',
			accept: () => this.productionTaskApi.remove(row.id).subscribe({
				next: () => {
					this.reload();
					this._ok(this.i18n.t('plant.ok.deleted', { label: row.taskNo }));
				},
				error: (err: HttpErrorResponse) =>
					this._fail(this.i18n.t('plant.err.deleteFailed', { entity: this.i18n.t('productionTask.lower') }), err),
			}),
		});
	}

	// ─── Child grids & cascades ─────────────────────────────────────────────────
	addAssignmentRow(tab: { content: ProductionTaskRequest }): void {
		// this.assignmentRows.update(rows => [...rows, this._emptyAssignmentRow()]);
		tab.content.productionTaskAssignments = [...tab.content.productionTaskAssignments ?? [], this._emptyAssignmentRow()];
	}

	removeAssignmentRow(tab: { content: ProductionTaskRequest }, row: ProductionTaskAssignmentDto): void {
		// this.assignmentRows.update(rows => rows.filter(r => r !== row));
		tab.content.productionTaskAssignments = tab.content.productionTaskAssignments?.filter(r => r !== row);
	}

	addExecutionRow(): void {
		this.executionRows.update(rows => [...rows, this._emptyExecutionRow()]);
	}

	removeExecutionRow(row: ProductionTaskExecutionDto): void {
		this.executionRows.update(rows => rows.filter(r => r !== row));
	}

	addResultRow(): void {
		this.resultRows.update(rows => [...rows, this._emptyResultRow()]);
	}

	removeResultRow(row: ProductionTaskResultDto): void {
		this.resultRows.update(rows => rows.filter(r => r !== row));
	}

	onProductionScheduleChange(tab: { content: ProductionTaskRequest }, scheduleId: number): void {
		tab.content.productionScheduleId = scheduleId;
		tab.content.productionScheduleDetailId = 0;

		const schedule = this.productionScheduleApi.items().find(s => s.id === scheduleId);
		if (schedule?.factoryId) {
			tab.content.factoryId = schedule.factoryId;
		}
	}

	onProductionScheduleDetailChange(tab: { content: ProductionTaskRequest }, detailId: number): void {
		tab.content.productionScheduleDetailId = detailId;
		const detail = this.productionScheduleDetailApi.items().find(d => d.id === detailId);
		if (!detail) return;

		tab.content.productionOrderId = detail.productionOrderId;
		tab.content.productionOrderOperationId = detail.productionOrderOperationId;
		tab.content.routingOperationId = detail.routingOperationId;
		tab.content.factoryId = detail.factoryId || tab.content.factoryId;
		tab.content.machineId = detail.machineId;
		tab.content.plannedQuantity = detail.plannedQuantity;
		tab.content.plannedStartDate = this._toLocalInput(detail.plannedStart);
		tab.content.plannedEndDate = this._toLocalInput(detail.plannedEnd);
		tab.content.priority = detail.priority;

		if (detail.productionOrderId > 0) {
			this.loadOrderOperations(detail.productionOrderId);
		}
	}

	onProductionOrderChange(tab: { content: ProductionTaskRequest }, productionOrderId: number): void {
		const order = this.productionOrderApi.items().find(x => x.id === productionOrderId);

		tab.content.productionOrderId = productionOrderId;
		tab.content.productionOrderOperationId = 0;
		tab.content.plannedQuantity = order?.plannedQuantity ?? tab.content.plannedQuantity;
		this.loadOrderOperations(productionOrderId);
	}

	onProductionOrderOperationChange(tab: { content: ProductionTaskRequest }, operationId: number): void {
		tab.content.productionOrderOperationId = operationId;
		const op = this._operationsFor(tab.content.productionOrderId).find(o => o.id === operationId);
		if (!op) return;
		if (op.routingOperationId) {
			tab.content.routingOperationId = op.routingOperationId;
		}
		if (op.machineId) {
			tab.content.machineId = op.machineId;
		}
	}

	onProductionTeamChange(tab: { content: ProductionTaskRequest }, productionTeamId: number): void {
		tab.content.productionTeamId = productionTeamId;
		if (!tab.content.productionTaskAssignments?.length) {
			const assignments = this.productionTeamEmpApi.items().filter(x => x.productionTeamId == productionTeamId)
				.map(e => ({
					...this._emptyAssignmentRow(),
					employeeId: e.employeeId ?? 0,
				}));

			tab.content.productionTaskAssignments = assignments;
		}

	}

	onProductionTaskAssignmentChange(productionTaskAssignmentId: number, row: ProductionTaskResultDto): void {
		const assignments = this.productionTaskAssignmentApi.items().find(a => a.id === productionTaskAssignmentId);
		row.employeeId = assignments?.employeeId ?? row.employeeId;
		row.plannedQuantity = assignments?.plannedQuantity ?? 0;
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
		const today = formatDate(new Date(), DATETIME_LOCAL, 'en-US');
		return {
			taskNo: '',
			productionScheduleId: 0,
			productionScheduleDetailId: 0,
			productionOrderId: 0,
			productionOrderOperationId: 0,
			routingOperationId: 0,
			factoryId: 0,
			workshopId: null as number | null,
			machineId: 0,
			productionTeamId: null as number | null,
			plannedQuantity: 0,
			startedQuantity: 0,
			goodQuantity: 0,
			defectQuantity: 0,
			reworkQuantity: 0,
			plannedStartDate: today as string | null,
			plannedEndDate: today as string | null,
			actualStartDate: null as string | null,
			actualEndDate: null as string | null,
			priority: PRODUCTION_TASK_PRIORITY_ENUM.NORMAL,
			status: PRODUCTION_TASK_STATUS_ENUM.DRAFT,
			description: null as string | null,
			remark: null as string | null,
		};
	}

	private _emptyAssignmentRow(): ProductionTaskAssignmentDto {
		return {
			id: this._tempItemId--,
			productionTaskId: this.editingId() ?? 0,
			employeeId: 0,
			roleType: PRODUCTION_TASK_ASSIGNMENT_ROLE_TYPE_ENUM.OPERATOR,
			plannedQuantity: 0,
			actualGoodQuantity: 0,
			actualDefectQuantity: 0,
			assignedDate: formatDate(new Date(), DATETIME_LOCAL, 'en-US'),
			status: PRODUCTION_TASK_ASSIGNMENT_STATUS_ENUM.ASSIGNED,
			remark: null,
		};
	}

	private _emptyExecutionRow(): ProductionTaskExecutionDto {
		return {
			id: this._tempItemId--,
			productionTaskId: this.editingId() ?? 0,
			employeeId: null,
			actionType: PRODUCTION_TASK_EXECUTION_ACTION_TYPE_ENUM.START,
			actionDate: formatDate(new Date(), DATETIME_LOCAL, 'en-US'),
			reason: null,
			remark: null,
		};
	}

	private _emptyResultRow(): ProductionTaskResultDto {
		return {
			id: this._tempItemId--,
			productionTaskId: this.editingId() ?? 0,
			productionTaskAssignmentId: null,
			employeeId: null,
			reportDate: formatDate(new Date(), DATETIME_LOCAL, 'en-US'),
			plannedQuantity: 0,
			goodQuantity: 0,
			defectQuantity: 0,
			reworkQuantity: 0,
			remark: null,
		};
	}

	private _validate(tab: { content: ProductionTaskRequest },): string {
		const taskNo = tab.content.taskNo.trim();

		if (!taskNo) {
			return this.i18n.t('productionTask.err.taskNoRequired');
		}

		if (!tab.content.productionScheduleId) {
			return this.i18n.t('productionTask.err.productionScheduleRequired');
		}

		if (!tab.content.productionOrderId) {
			return this.i18n.t('productionTask.err.productionOrderRequired');
		}

		if (!tab.content.factoryId) {
			return this.i18n.t('productionTask.err.factoryRequired');
		}

		if (!tab.content.machineId) {
			return this.i18n.t('productionTask.err.machineRequired');
		}

		const clash = this.productionTasks().find(
			t => t.taskNo.toLowerCase() === taskNo.toLowerCase() && t.id !== this.editingId(),
		);

		return clash
			? this.i18n.t('productionTask.err.taskNoTaken', { taskNo })
			: '';
	}

	private _saveTask(id: number | null, tab: { content: ProductionTaskRequest }): Observable<ProductionTaskDto> {
		const taskId = id ?? 0;
		const body: ProductionTaskRequest = {
			taskNo: tab.content.taskNo.trim(),
			productionScheduleId: tab.content.productionScheduleId,
			productionScheduleDetailId: tab.content.productionScheduleDetailId,
			productionOrderId: tab.content.productionOrderId,
			productionOrderOperationId: tab.content.productionOrderOperationId,
			routingOperationId: tab.content.routingOperationId,
			factoryId: tab.content.factoryId,
			workshopId: tab.content.workshopId ?? null,
			machineId: tab.content.machineId,
			productionTeamId: tab.content.productionTeamId ?? null,
			plannedQuantity: tab.content.plannedQuantity,
			startedQuantity: tab.content.startedQuantity,
			goodQuantity: tab.content.goodQuantity,
			defectQuantity: tab.content.defectQuantity,
			reworkQuantity: tab.content.reworkQuantity,
			plannedStartDate: tab.content.plannedStartDate || null,
			plannedEndDate: tab.content.plannedEndDate || null,
			actualStartDate: tab.content.actualStartDate || null,
			actualEndDate: tab.content.actualEndDate || null,
			priority: tab.content.priority,
			status: tab.content.status,
			description: tab.content.description ?? null,
			remark: tab.content.remark ?? null,
			productionTaskAssignments: tab.content.productionTaskAssignments?.map(a => ({
				id: a.id <= 0 ? 0 : a.id,
				productionTaskId: taskId,
				employeeId: a.employeeId,
				roleType: a.roleType,
				plannedQuantity: a.plannedQuantity,
				actualGoodQuantity: a.actualGoodQuantity,
				actualDefectQuantity: a.actualDefectQuantity,
				assignedDate: a.assignedDate || null,
				status: a.status,
				remark: a.remark ?? null,
			})),
			// productionTaskExecutions: this.executionRows().map(e => ({
			// 	id: e.id <= 0 ? 0 : e.id,
			// 	productionTaskId: taskId,
			// 	employeeId: e.employeeId ?? null,
			// 	actionType: e.actionType,
			// 	actionDate: e.actionDate,
			// 	reason: e.reason ?? null,
			// 	remark: e.remark ?? null,
			// })),
			// productionTaskResults: this.resultRows().map(r => ({
			// 	id: r.id <= 0 ? 0 : r.id,
			// 	productionTaskId: taskId,
			// 	productionTaskAssignmentId: r.productionTaskAssignmentId ?? null,
			// 	employeeId: r.employeeId ?? null,
			// 	reportDate: r.reportDate,
			// 	goodQuantity: r.goodQuantity,
			// 	defectQuantity: r.defectQuantity,
			// 	reworkQuantity: r.reworkQuantity,
			// 	remark: r.remark ?? null,
			// })),
		};

		return id ? this.productionTaskApi.update(id, body) : this.productionTaskApi.create(body);
	}


	private _saveTaskExecution(): Observable<ProductionTaskExecutionDto[]> {

		const body: ProductionTaskExecutionRequest[] = this.executionRows().map(row => ({
			id: row.id <= 0 ? 0 : row.id,
			productionTaskId: row.productionTaskId,
			employeeId: row.employeeId ?? null,
			actionType: row.actionType,
			actionDate: row.actionDate,
			reason: row.reason ?? null,
			remark: row.remark ?? null,
		}
		));

		return this.productionTaskExecutionApi.createRange(body);
	}
	private _saveTaskResult(): Observable<ProductionTaskResultDto[]> {

		const body: ProductionTaskResultRequest[] = this.resultRows().map(row => ({
			id: row.id <= 0 ? 0 : row.id,
			productionTaskId: row.productionTaskId,
			productionTaskAssignmentId: row.productionTaskAssignmentId ?? null,
			employeeId: row.employeeId ?? null,
			reportDate: row.reportDate,
			goodQuantity: row.goodQuantity,
			defectQuantity: row.defectQuantity,
			reworkQuantity: row.reworkQuantity,
			remark: row.remark ?? null,
		}));

		return this.productionTaskResultApi.createRange(body);
	}

	// private _nextTaskNo(): string {
	// 	const prefix = 'PT';
	// 	const datePart = formatDate(new Date(), 'yyyyMMdd', 'en-US');
	// 	const prefixWithDate = `${prefix}_${datePart}_`;

	// 	const existing = this.productionTasks().filter(r => r.taskNo.startsWith(prefixWithDate));

	// 	let stt = 1;
	// 	if (existing.length > 0) {
	// 		const numbers = existing
	// 			.map(r => {
	// 				const match = r.taskNo.match(new RegExp(`^${prefix}_${datePart}_(\\d+)$`));
	// 				return match ? Number(match[1]) : 0;
	// 			})
	// 			.filter(n => n > 0);

	// 		if (numbers.length > 0) {
	// 			stt = Math.max(...numbers) + 1;
	// 		}
	// 	}

	// 	return `${prefixWithDate}${String(stt).padStart(3, '0')}`;
	// }

	private _taskNos: string[] = [];
	private _nextTaskNo(): string {
		const prefix = 'PT';

		const datePart = formatDate(new Date(), 'yyyyMMdd', 'en-US');
		const prefixWithDate = `${prefix}_${datePart}_`;

		const existing = this.productionTaskApi.items()
			.filter(r => r.taskNo.startsWith(prefixWithDate))
			.map(r => r.taskNo);

		const allNos = [...existing, ...this._taskNos];

		let stt = 1;

		if (allNos.length > 0) {
			const numbers = allNos
				.map(r => {
					const match = r.match(
						new RegExp(`^${prefix}_${datePart}_(\\d+)$`),
					);

					return match ? Number(match[1]) : 0;
				})
				.filter(n => n > 0);

			if (numbers.length > 0) {
				stt = Math.max(...numbers) + 1;
			}
		}

		const taskNo = `${prefixWithDate}${String(stt).padStart(3, '0')}`;
		this._taskNos.push(taskNo);
		return taskNo;
	}

	private _handleSchedule() {
		// console.log('productionScheduleDetailDtos:', this.productionScheduleDetailDtos());

		if (this.productionScheduleDetailDtos().length) {
			for (let i = 0; i < this.productionScheduleDetailDtos().length; i++) {
				const detail = this.productionScheduleDetailDtos()[i];

				const task: ProductionTaskRequest = {
					...this._emptyForm(),
					taskNo: this._nextTaskNo(),
					productionScheduleId: detail.productionScheduleId ?? 0,
					productionScheduleDetailId: detail.id,
					priority: detail.priority ?? PRODUCTION_TASK_PRIORITY_ENUM.NORMAL,
					productionOrderId: detail.productionOrderId ?? 0,
					productionOrderOperationId: detail.productionOrderOperationId ?? 0,
					routingOperationId: detail.routingOperationId ?? 0,
					factoryId: detail.factoryId ?? 0,
					machineId: detail.machineId ?? 0,
					plannedQuantity: detail.plannedQuantity ?? 0,
					plannedStartDate: detail.plannedStart,
					plannedEndDate: detail.plannedEnd,
				}

				this.addNewTab({ title: task.taskNo, value: i, content: task })
			}
		} else {
			const task: ProductionTaskRequest = {
				...this._emptyForm(),
				taskNo: this._nextTaskNo()
			}

			this.addNewTab({ title: task.taskNo, value: 0, content: task })
		}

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
