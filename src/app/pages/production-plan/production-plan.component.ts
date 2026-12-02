import { CommonModule, formatDate } from '@angular/common';
import { Component, computed, effect, inject, input, OnInit, signal, untracked, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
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
import { HasPermissionDirective } from '../../shared/directives/has-permission.directive';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ProductionPlanApiService, ProductionPlanCalculationApiService, ProductionPlanDemandApiService, ProductionPlanDetailApiService, ProductionRequestApiService, ProductionRequestItemApiService, SaleOrderApiService, SaleOrderItemApiService } from '../../core/services/production-api.service';
import { I18nService } from '../../core/services/i18n.service';
import { SplitStateService } from '../../core/services/split-state.service';
import { FactoryApiService } from '../../core/services/master-data-api.service';
import { ProductApiService, UnitApiService } from '../../core/services/product-api.service';
import {
	getProductionPlanDemandSourceTypeOf,
	getProductionPlanDetailStatusOf,
	getProductionPlanFgStatusOf,
	getProductionPlanMaterialStatusOf,
	getProductionPlanPriorityOf,
	getProductionPlanStatusOf,
	getProductionPlanTypeOf,
	getProductionRequestItemStatusOf,
	getProductionRequestPriorityOf,
	getProductionRequestStatusOf,
	getSalesOrderStatusOf,
	PRODUCTION_PLAN_DEMAND_SOURCE_TYPE_ENUM,
	PRODUCTION_PLAN_DEMAND_SOURCE_TYPES,
	PRODUCTION_PLAN_DETAIL_STATUS_ENUM,
	PRODUCTION_PLAN_DETAIL_STATUSES,
	PRODUCTION_PLAN_FG_STATUS_ENUM,
	PRODUCTION_PLAN_FG_STATUSES,
	PRODUCTION_PLAN_MATERIAL_STATUS_ENUM,
	PRODUCTION_PLAN_MATERIAL_STATUSES,
	PRODUCTION_PLAN_PRIORITIES,
	PRODUCTION_PLAN_PRIORITY_ENUM,
	PRODUCTION_PLAN_STATUS_ENUM,
	PRODUCTION_PLAN_STATUSES,
	PRODUCTION_PLAN_TYPE_ENUM,
	PRODUCTION_PLAN_TYPES,
	ProductionPlanCalculationDto,
	ProductionPlanDemandDto,
	ProductionPlanDetailDto,
	ProductionPlanDto,
	ProductionPlanRequest,
	ProductionRequestDto,
	ProductionRequestItemOption,
	ProductionRequestOption,
	ProductionRequestRequest,
	SaleOrderItemOption,
	SaleOrderOption,
} from '../../domain/models/production.model';
import { ProductOption, productStatusOf } from '../../domain/models/product.model';
import { HttpErrorResponse } from '@angular/common/http';
import { PermissionAwarePage } from '../../core/auth/permission-aware-page';
import { PERMISSIONS } from '../../core/auth/permissions';
import { finalize, forkJoin, Observable } from 'rxjs';
import { ProductionPlanMaterialComponent } from '../production-plan-material/production-plan-material.component';

type EntityKind = 'productionPlan' | 'productionPlanDetail' | 'productionPlanDemand';
const DATETIME_LOCAL = "yyyy-MM-dd";

@Component({
	selector: 'app-production-plan',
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
		TagModule,
		TabsModule,
		CheckboxModule,
		ToggleButtonModule,
		ProductionPlanMaterialComponent
	],
	providers: [MessageService, ConfirmationService],
	standalone: true,
	templateUrl: './production-plan.component.html',
	styleUrl: './production-plan.component.scss',
})
export class ProductionPlanComponent extends PermissionAwarePage implements OnInit {
	readonly _productionRequestDto = input<ProductionRequestDto[]>([]);

	private readonly productionPlanApi = inject(ProductionPlanApiService);
	private readonly productionPlanDetailApi = inject(ProductionPlanDetailApiService);
	private readonly productionPlanDemandApi = inject(ProductionPlanDemandApiService);

	private readonly productionPlanCalApi = inject(ProductionPlanCalculationApiService);

	private readonly factoryApi = inject(FactoryApiService);
	private readonly productionRequestApi = inject(ProductionRequestApiService);
	private readonly productionRequestItemApi = inject(ProductionRequestItemApiService);

	private readonly saleOrderApi = inject(SaleOrderApiService);
	private readonly saleOrderItemApi = inject(SaleOrderItemApiService);

	private readonly productApi = inject(ProductApiService);
	private readonly unitApi = inject(UnitApiService);

	private readonly messages = inject(MessageService);
	private readonly confirm = inject(ConfirmationService);
	readonly i18n = inject(I18nService);
	readonly split = inject(SplitStateService);
	readonly loading = computed(() => false);

	planTypeSeverity = getProductionPlanTypeOf;
	prioritySeverity = getProductionPlanPriorityOf;
	statusSeverity = getProductionPlanStatusOf;
	fgStatusSeverity = getProductionPlanFgStatusOf;
	materialitemStatusSeverity = getProductionPlanMaterialStatusOf;
	detailStatusSeverity = getProductionPlanDetailStatusOf;
	demandSourceTypeSeverity = getProductionPlanDemandSourceTypeOf;

	// ─── Lookups ────────────────────────────────────────────────────────────────
	factoryLabel(id?: number | null): string {
		if (id == null) return '';
		const factory = this.factoryApi.items().find(u => u.id === id);
		return factory ? `${factory.factoryCode} · ${factory.factoryName}` : '';
	}

	productionRequestLabel(id?: number | null): string {
		if (id == null) return '';
		const request = this.productionRequestApi.items().find(u => u.id === id);
		return request ? `${request.requestNo}` : '';
	}

	productionRequestItemLabel(id?: number | null): string {
		if (id == null) return '';
		const item = this.productionRequestItemApi.items().find(u => u.id === id);
		return item ? `${item.productCode ?? ''} · ${item.productName ?? ''}`.trim() : '';
	}

	saleOrderLabel(id?: number | null): string {
		if (id == null) return '';
		const saleOrder = this.saleOrderApi.items().find(u => u.id === id);
		return saleOrder ? `${saleOrder.orderNo}` : '';
	}

	saleOrderItemLabel(id?: number | null): string {
		if (id == null) return '';
		const saleOrderItem = this.saleOrderItemApi.items().find(u => u.id === id);
		return saleOrderItem ? `${saleOrderItem.productName}` : '';
	}

	productLabel(id?: number | null): string {
		if (id == null) return '';
		const product = this.productApi.items().find(u => u.id === id);
		return product ? `${product.productCode} · ${product.productName}` : '';
	}

	unitLabel(id?: number | null): string {
		if (id == null) return '';
		const unit = this.unitApi.items().find(u => u.id === id);
		return unit ? `${unit.unitCode} · ${unit.unitName}` : '';
	}

	planTypeLabel(id?: number | null): string {
		if (id == null) return '';
		const planType = PRODUCTION_PLAN_TYPES.find(u => u.value === id);
		return planType ? this.i18n.t(planType.labelKey) : '';
	}

	priorityLabel(id?: number | null): string {
		if (id == null) return '';
		const priority = PRODUCTION_PLAN_PRIORITIES.find(u => u.value === id);
		return priority ? this.i18n.t(priority.labelKey) : '';
	}

	statusLabel(id?: number | null): string {
		if (id == null) return '';
		const status = PRODUCTION_PLAN_STATUSES.find(u => u.value === id);
		return status ? this.i18n.t(status.labelKey) : '';
	}

	fgStatusLabel(id?: number | null): string {
		if (id == null) return '';
		const status = PRODUCTION_PLAN_FG_STATUSES.find(u => u.value === id);
		return status ? this.i18n.t(status.labelKey) : '';
	}

	materialStatusLabel(id?: number | null): string {
		if (id == null) return '';
		const status = PRODUCTION_PLAN_MATERIAL_STATUSES.find(u => u.value === id);
		return status ? this.i18n.t(status.labelKey) : '';
	}

	detailStatusLabel(id?: number | null): string {
		if (id == null) return '';
		const status = PRODUCTION_PLAN_DETAIL_STATUSES.find(u => u.value === id);
		return status ? this.i18n.t(status.labelKey) : '';
	}

	demandSourceTypeLabel(id?: number | null): string {
		if (id == null) return '';
		const sourceType = PRODUCTION_PLAN_DEMAND_SOURCE_TYPES.find(u => u.value === id);
		return sourceType ? this.i18n.t(sourceType.labelKey) : '';
	}

	readonly factoryOptions = computed(() =>
		this.factoryApi.items().map(u => ({ label: `${u.factoryCode} · ${u.factoryName}`, value: u.id })));

	// readonly productionRequestOptions = computed(() =>
	// 	this.productionRequestApi.items().map(u => ({ label: `${u.requestNo}`, value: u.id })));
	readonly productionRequestOptions = computed<ProductionRequestOption[]>(() => {
		// const units = new Map(this.unitApi.items().map(u => [u.id, u.symbol || u.unitCode]));
		return this.productionRequestApi.items().map(p => {
			const status = getProductionRequestStatusOf(p.status);
			const priority = getProductionRequestPriorityOf(p.priority);
			return {
				value: p.id,
				label: `${p.requestNo} · ${formatDate(p.requiredDate, 'dd/MM/yyyy', 'en-US')}`,
				code: p.requestNo,
				name: '',
				requiredDate: formatDate(p.requiredDate, 'dd/MM/yyyy', 'en-US'),
				statusLabel: status ? this.i18n.t(status.labelKey) : '',
				statusSeverity: status?.severity,
				priorityLabel: priority ? this.i18n.t(priority.labelKey) : '',
				prioritySeverity: priority?.severity,
			};
		});
	});

	// readonly productionRequestItemOptions = computed(() =>
	// 	this.productionRequestItemApi.items().map(u => ({
	// 		label: `${u.productCode ?? ''} · ${u.productName ?? ''}`.trim(),
	// 		value: u.id,
	// 	})));

	// readonly productionRequestItemOptions = computed<ProductionRequestItemOption[]>(() => {
	// 	const units = new Map(this.unitApi.items().map(u => [u.id, u.symbol || u.unitCode]));
	// 	return this.productionRequestItemApi.items().map(p => {
	// 		const status = getProductionRequestItemStatusOf(p.status);
	// 		return {
	// 			value: p.id,
	// 			label: `${p.productCode} · ${p.productName}`,
	// 			productCode: p.productCode ?? '',
	// 			productName: p.productName ?? '',
	// 			unit: (p.unitId != null ? units.get(p.unitId) : '') ?? '',
	// 			quantity: p.plannedQuantity,
	// 			requiredDate: p.requiredDate ? formatDate(p.requiredDate, 'dd/MM/yyyy', 'en-US') : '',
	// 			statusLabel: status ? this.i18n.t(status.labelKey) : '',
	// 			statusSeverity: status?.severity,
	// 		};
	// 	});
	// });

	readonly productionRequestItemOptions = (sourceId: number | null): ProductionRequestItemOption[] => {
		const units = new Map(this.unitApi.items().map(u => [u.id, u.symbol || u.unitCode]));

		return this.productionRequestItemApi.items()
			.filter(x => x.productionRequestId == sourceId)
			.map(p => {
				const status = getProductionRequestItemStatusOf(p.status);
				return {
					value: p.id,
					label: `${p.productCode} · ${p.productName}`,
					productId: p.productId,
					productCode: p.productCode ?? '',
					productName: p.productName ?? '',
					unit: (p.unitId != null ? units.get(p.unitId) : '') ?? '',
					quantity: p.requestedQuantity - p.plannedQuantity - p.producedQuantity,
					requiredDate: p.requiredDate ? formatDate(p.requiredDate, 'dd/MM/yyyy', 'en-US') : '',
					statusLabel: status ? this.i18n.t(status.labelKey) : '',
					statusSeverity: status?.severity,
				};
			});
	};

	// readonly saleOrderOptions = computed(() =>
	// 	this.saleOrderApi.items().map(u => ({ label: `${u.orderNo}`, value: u.id })));
	readonly saleOrderOptions = computed<SaleOrderOption[]>(() => {
		// const units = new Map(this.unitApi.items().map(u => [u.id, u.symbol || u.unitCode]));
		return this.saleOrderApi.items().map(p => {
			const status = getSalesOrderStatusOf(p.status);
			return {
				value: p.id,
				label: `${p.orderNo} · ${formatDate(p.orderDate, 'dd/MM/yyyy', 'en-US')}`,
				code: p.orderNo,
				name: '',
				date: formatDate(p.orderDate, 'dd/MM/yyyy', 'en-US'),
				statusLabel: status ? this.i18n.t(status.labelKey) : '',
				statusSeverity: status?.severity,
			};
		});
	});

	// readonly saleOrderItemOptions = computed(() =>
	// 	this.saleOrderItemApi.items().map(u => ({ label: `${u.productName}`, value: u.id })));
	// readonly saleOrderItemOptions = computed<SaleOrderItemOption[]>(() => {
	// 	const productCode = new Map(this.productApi.items().map(u => [u.id, u.productCode]));
	// 	const productName = new Map(this.productApi.items().map(u => [u.id, u.productName]));
	// 	const units = new Map(this.unitApi.items().map(u => [u.id, u.symbol || u.unitCode]));
	// 	return this.saleOrderItemApi.items().map(p => {
	// 		// const status = getProductionRequestItemStatusOf(p.status);
	// 		return {
	// 			value: p.id,
	// 			label: this.productLabel(p.productId),
	// 			productCode: (p.productId != null ? productCode.get(p.productId) : '') ?? '',
	// 			productName: (p.productId != null ? productName.get(p.productId) : '') ?? '',
	// 			unit: (p.unitId != null ? units.get(p.unitId) : '') ?? '',
	// 			quantity: p.orderedQuantity - (p.deliveredQuantity || 0) - (p.cancelledQuantity || 0),
	// 		};
	// 	});
	// });
	readonly saleOrderItemOptions = (sourceId: number | null): SaleOrderItemOption[] => {
		const productCode = new Map(this.productApi.items().map(u => [u.id, u.productCode]));
		const productName = new Map(this.productApi.items().map(u => [u.id, u.productName]));
		const units = new Map(this.unitApi.items().map(u => [u.id, u.symbol || u.unitCode]));

		return this.saleOrderItemApi.items()
			.filter(x => x.salesOrderId == sourceId)
			.map(p => {
				return {
					value: p.id,
					label: this.productLabel(p.productId),
					productId: p.productId,
					productCode: (p.productId != null ? productCode.get(p.productId) : '') ?? '',
					productName: (p.productId != null ? productName.get(p.productId) : '') ?? '',
					unit: (p.unitId != null ? units.get(p.unitId) : '') ?? '',
					quantity: p.orderedQuantity - (p.deliveredQuantity || 0) - (p.cancelledQuantity || 0),
				};
			});
	};

	readonly productOptions = computed<ProductOption[]>(() => {
		const units = new Map(this.unitApi.items().map(u => [u.id, u.symbol || u.unitCode]));
		return this.productApi.items().map(p => {
			const status = productStatusOf(p.status);
			return {
				value: p.id,
				label: `${p.productCode} · ${p.productName}`,
				code: p.productCode,
				name: p.productName,
				unit: (p.defaultUnitId != null ? units.get(p.defaultUnitId) : '') ?? '',
				drawingNo: p.drawingNo ?? '',
				statusLabel: status ? this.i18n.t(status.labelKey) : '',
				statusSeverity: status?.severity,
			};
		});
	});

	readonly unitOptions = computed(() =>
		this.unitApi.items().map(u => ({ label: `${u.unitCode} · ${u.unitName}`, value: u.id })));

	readonly planTypeOptions = computed(() =>
		PRODUCTION_PLAN_TYPES.map(u => ({ label: `${this.i18n.t(u.labelKey)}`, value: u.value })));

	readonly priorityOptions = computed(() =>
		PRODUCTION_PLAN_PRIORITIES.map(u => ({ label: `${this.i18n.t(u.labelKey)}`, value: u.value })));

	readonly statusOptions = computed(() =>
		PRODUCTION_PLAN_STATUSES.map(u => ({ label: `${this.i18n.t(u.labelKey)}`, value: u.value })));

	readonly fgStatusOptions = computed(() =>
		PRODUCTION_PLAN_FG_STATUSES.map(u => ({ label: `${this.i18n.t(u.labelKey)}`, value: u.value })));

	readonly materialStatusOptions = computed(() =>
		PRODUCTION_PLAN_MATERIAL_STATUSES.map(u => ({ label: `${this.i18n.t(u.labelKey)}`, value: u.value })));

	readonly detailStatusOptions = computed(() =>
		PRODUCTION_PLAN_DETAIL_STATUSES.map(u => ({ label: `${this.i18n.t(u.labelKey)}`, value: u.value })));

	readonly demandSourceTypeOptions = computed(() =>
		PRODUCTION_PLAN_DEMAND_SOURCE_TYPES.map(u => ({ label: `${this.i18n.t(u.labelKey)}`, value: u.value })));


	// ─── Selection ──────────────────────────────────────────────────────────────
	readonly selectedPlan = signal<ProductionPlanDto | null>(null);
	readonly selectedDetail = signal<ProductionPlanDetailDto | null>(null);
	readonly selectedDemand = signal<ProductionPlanDemandDto | null>(null);

	readonly selectedPlans = signal<ProductionPlanDto[]>([]);

	readonly productionPlans = computed(() => {
		const all = this.productionPlanApi.items();
		return all;
	});

	readonly productionDetails = computed(() => {
		const id = this.selectedPlan()?.id;
		if (id == null) return [];
		return this.productionPlanDetailApi.items().filter(e => e.productionPlanId === id);
	});

	readonly productionDemands = computed(() => {
		const id = this.selectedDetail()?.id;
		if (id == null) return [];
		return this.productionPlanDemandApi.items().filter(e => e.productionPlanDetailId === id);
	});

	// ─── Global filter ──────────────────────────────────────────────────────────
	private readonly planTable = viewChild<Table>('planTable');
	private readonly detailTable = viewChild<Table>('detailTable');
	private readonly demandTable = viewChild<Table>('demandTable');

	readonly filterFields: Record<EntityKind, string[]> = {
		productionPlan: ['planNo', 'planName', 'description', 'remark'],
		productionPlanDetail: ['remark'],
		productionPlanDemand: ['demandNo', 'remark'],
	};

	applyFilter(kind: EntityKind, value: string): void {
		const table = {
			productionPlan: this.planTable(),
			productionPlanDetail: this.detailTable(),
			productionPlanDemand: this.demandTable(),
		}[kind];
		table?.filterGlobal(value, 'contains');
	}

	onFiltered(kind: EntityKind, rows: unknown[] | null | undefined): void {
		const visible = (rows ?? []) as { id: number }[];
		if (kind === 'productionPlan') {
			this.selectedPlan.set(this._reconcile(this.selectedPlan(), visible as ProductionPlanDto[]));
		} else if (kind === 'productionPlanDetail') {
			this.selectedDetail.set(this._reconcile(this.selectedDetail(), visible as ProductionPlanDetailDto[]));
		} else if (kind === 'productionPlanDemand') {
			this.selectedDemand.set(this._reconcile(this.selectedDemand(), visible as ProductionPlanDemandDto[]));
		}
	}

	selectPlan(plan: ProductionPlanDto): void {
		if (this.selectedPlan()?.id === plan.id) return;
		this.selectedPlan.set(plan);
	}

	selectDetail(detail: ProductionPlanDetailDto): void {
		if (this.selectedDetail()?.id === detail.id) return;
		this.selectedDetail.set(detail);
	}

	selectDemand(demand: ProductionPlanDemandDto): void {
		if (this.selectedDemand()?.id === demand.id) return;
		this.selectedDemand.set(demand);
	}

	constructor() {
		// The combinations below each drive one list inside the detail modal, so the selected
		// row has to stay valid when the underlying set changes (filter, reload, delete).
		super(PERMISSIONS.productionPlan);

		effect(() => {
			const plans = this.productionPlans();
			untracked(() => this.selectedPlan.set(this._reconcile(this.selectedPlan(), plans)));
		});

		effect(() => {
			const details = this.productionDetails();
			untracked(() => this.selectedDetail.set(this._reconcile(this.selectedDetail(), details)));
		});

		effect(() => {
			const demand = this.productionDemands();
			untracked(() => this.selectedDemand.set(this._reconcile(this.selectedDemand(), demand)));
		});
	}

	ngOnInit(): void {
		this.reload();

		if (this._productionRequestDto() && this._productionRequestDto().length > 0) {
			this.openCreate();
		}
	}

	reload(): void {
		forkJoin({
			productionPlans: this.productionPlanApi.load(),
			productionPlanDetails: this.productionPlanDetailApi.load(),
			productionPlanDemands: this.productionPlanDemandApi.load(),

			factories: this.factoryApi.load(),
			productionRequests: this.productionRequestApi.load(),
			productionRequestItems: this.productionRequestItemApi.load(),

			salesOrders: this.saleOrderApi.load(),
			salesOrderItems: this.saleOrderItemApi.load(),

			products: this.productApi.load(),
			units: this.unitApi.load(),
		}).subscribe({
			error: (err: HttpErrorResponse) => this._fail(this.i18n.t('productionPlan.err.load'), err),
		});
	}

	// ─── Dialog ─────────────────────────────────────────────────────────────────
	readonly dialogOpen = signal(false);
	readonly orderOpen = signal(false);
	readonly materialOpen = signal(false);
	readonly editingId = signal<number | null>(null);
	readonly saving = signal(false);
	readonly formError = signal('');
	readonly isCalculate = signal(false);

	form = this._emptyForm();

	activeTab = 'demand';
	private _lastDemandSignature = '';

	readonly detailRows = signal<ProductionPlanDetailDto[]>([]);
	readonly demandRows = signal<ProductionPlanDemandDto[]>([]);

	private _tempDetailId = 0;
	private _tempDemandId = 0;

	readonly dialogTitle = computed(() =>
		this.i18n.t(this.editingId() ? 'plant.dialog.edit' : 'plant.dialog.add', {
			entity: this.i18n.t('productionPlan.lower'),
		}));

	openCreate(): void {
		this.editingId.set(null);
		this.formError.set('');

		this.form = {
			...this._emptyForm(),
			planNo: this._nextPlantNo(),
			planType: this._productionRequestDto().length > 0 ? PRODUCTION_PLAN_TYPE_ENUM.MTO : 0,
		};

		if (this._productionRequestDto() && this._productionRequestDto().length > 0) {
			const demands = this._productionRequestDto()
				.flatMap(r => (r.productionRequestItems ?? [])
					.map(item => ({
						...this._emptyDemandRow(),
						demandSourceType: PRODUCTION_PLAN_DEMAND_SOURCE_TYPE_ENUM.PRODUCTION_REQUEST,
						demandSourceId: r.id,
						demandSourceDetailId: item.id,
						demandNo: r.requestNo,
						demandQty: item.requestedQuantity - item.plannedQuantity - item.producedQuantity,
						allocatedQty: item.requestedQuantity - item.plannedQuantity - item.producedQuantity,
						productId: item.productId,
					})))

			this.demandRows.set(demands);
			this.onSummaryPlanDetail();
		} else {
			this.demandRows.set([this._emptyDemandRow()]);
			this.detailRows.set([this._emptyDetailRow()]);
		}

		this.activeTab = 'demand';
		this._lastDemandSignature = '';

		this.dialogOpen.set(true);
	}

	openEdit(): void {
		const row = this.selectedPlan();
		if (!row) return;
		this.editingId.set(row.id);
		this.formError.set('');

		const today = formatDate(new Date(), DATETIME_LOCAL, 'en-US');
		this.form = {
			planNo: row.planNo,
			planName: row.planName,
			planType: row.planType ?? null,
			factoryId: row.factoryId ?? null,
			planDate: this._toLocalInput(row.planDate) ?? today,
			startDate: this._toLocalInput(row.startDate) ?? today,
			endDate: this._toLocalInput(row.endDate) ?? null,
			priority: row.priority ?? null,
			status: row.status ?? null,
			fgstatus: row.fgstatus ?? null,
			materialStatus: row.materialStatus ?? null,
			description: row.description ?? null,
			remark: row.remark ?? null,
		};

		this.detailRows.set(
			this.productionPlanDetailApi.items()
				.filter(d => d.productionPlanId === row.id)
				.map(d => ({
					...d,
					startDate: this._toLocalInput(d.startDate),
					endDate: this._toLocalInput(d.endDate),
				})));

		const detailIds = this.detailRows().map(d => (d.id));
		this.demandRows.set(
			this.productionPlanDemandApi.items()
				.filter(d => detailIds.includes(d.productionPlanDetailId))
				.map(d => ({
					...d,
				})));



		this.activeTab = 'demand';
		this._lastDemandSignature = this._demandSignature();

		this.dialogOpen.set(true);
	}

	openMaterial() {
		this.materialOpen.set(true);
	}

	save(): void {
		this.onSummaryPlanDetail();
		const error = this._validate();
		if (error) {
			this.formError.set(error);
			return;
		}

		this.saving.set(true);
		this.formError.set('');

		const id = this.editingId();

		// One call carrying the header and every line: the backend writes them in a single
		// transaction, so a rejected line cannot leave a receipt behind.
		this._savePlan(id).subscribe({
			next: () => {
				this.saving.set(false);
				this.dialogOpen.set(false);
				this.reload();
				this._ok(this.i18n.t(id ? 'plant.ok.updated' : 'plant.ok.created', {
					entity: this.i18n.t('productionPlan.lower'),
				}));
			},
			error: (err: HttpErrorResponse) => {
				this.saving.set(false);
				this.formError.set(err.error?.message
					|| this.i18n.t('plant.err.saveFailed', { entity: this.i18n.t('productionPlan.lower') }));
			},
		});
	}

	askDelete(): void {
		const row = this.selectedPlan();
		if (!row) return;

		this.confirm.confirm({
			header: this.i18n.t('plant.confirm.title', { entity: this.i18n.t('productionPlan.lower') }),
			message: `${this.i18n.t('plant.confirm.message', { label: row.planNo })} ${this.i18n.t('common.notUndoable')}`,
			acceptLabel: this.i18n.t('common.delete'),
			rejectLabel: this.i18n.t('common.cancel'),
			acceptButtonStyleClass: 'p-button-danger',
			rejectButtonStyleClass: 'p-button-text',
			// The backend owns the "still used by products" rule and returns its own message.
			accept: () => this.productionRequestApi.remove(row.id).subscribe({
				next: () => { this.reload(); this._ok(this.i18n.t('plant.ok.deleted', { label: row.planNo })); },
				error: (err: HttpErrorResponse) =>
					this._fail(this.i18n.t('plant.err.deleteFailed', { entity: this.i18n.t('productionPlan.lower') }), err),
			}),
		});
	}

	onCalculate() {

		this.isCalculate.set(true);

		const cals: ProductionPlanCalculationDto[] = this.selectedPlans().map(p => ({
			id: 0,
			productionPlanId: p.id,
		}));

		console.log('cals:', cals);

		this.productionPlanCalApi.calculate(cals)
			.pipe(finalize(() => {
				this.isCalculate.set(false);
			}))
			.subscribe({
				next: () => {
					this.saving.set(false);
					this.dialogOpen.set(false);
					this.reload();
					this._ok(this.i18n.t('plant.ok.created', {
						entity: this.i18n.t('productionPlanCalculation.lower'),
					}));
				},
				error: (err: HttpErrorResponse) => {
					this.saving.set(false);
					this._fail(this.i18n.t('plant.err.saveFailed', { entity: this.i18n.t('productionPlanCalculation.lower') }), err);
				},
			})
	}

	// ─── item grid ────────────────────────────────────────────────────────────
	addDetailRow(): void {
		this.detailRows.update(rows => [...rows, this._emptyDetailRow()]);
	}

	removeDetailRow(row: ProductionPlanDetailDto): void {
		this.detailRows.update(rows => rows.filter(r => r !== row));
	}

	addDemandRow(): void {
		this.demandRows.update(rows => [...rows, this._emptyDemandRow()]);
	}

	removeDemandRow(row: ProductionPlanDemandDto): void {
		this.demandRows.update(rows => rows.filter(r => r !== row));
	}

	onTabChange(tab: string | number | undefined): void {
		if (tab == null) return;
		const nextTab = String(tab);
		if (nextTab === this.activeTab) return;
		this.activeTab = nextTab;
		if (nextTab === 'detail') {
			this.onSummaryPlanDetail();
		}
	}

	onProductChange(productId: number | null, row: ProductionPlanDetailDto): void {
		const product = this.productApi.items().find(m => m.id === productId);
		row.unitId = product?.defaultUnitId ?? row.unitId;
	}

	onDemandSourceChange(demandSourceId: number | null, row: ProductionPlanDemandDto): void {
		if (row.demandSourceType == PRODUCTION_PLAN_DEMAND_SOURCE_TYPE_ENUM.PRODUCTION_REQUEST) {
			const request = this.productionRequestOptions().find(x => x.value == demandSourceId);
			row.demandNo = request?.code ?? row.demandNo;
		} else if (row.demandSourceType == PRODUCTION_PLAN_DEMAND_SOURCE_TYPE_ENUM.SALES_ORDER) {
			const order = this.saleOrderOptions().find(x => x.value == demandSourceId);
			row.demandNo = order?.code ?? row.demandNo;
		}
	}

	onDemandSourceDetailChange(demandSourceDetailId: number | null, row: ProductionPlanDemandDto): void {
		const demandSourceId = row.demandSourceId ?? 0;
		if (row.demandSourceType == PRODUCTION_PLAN_DEMAND_SOURCE_TYPE_ENUM.PRODUCTION_REQUEST) {
			const request = this.productionRequestItemOptions(demandSourceId).find(x => x.value == demandSourceDetailId);
			row.demandQty = request?.quantity ?? row.demandQty;
			row.allocatedQty = request?.quantity ?? row.allocatedQty;
			row.productId = request?.productId ?? row.productId;
		} else if (row.demandSourceType == PRODUCTION_PLAN_DEMAND_SOURCE_TYPE_ENUM.SALES_ORDER) {
			const order = this.saleOrderItemOptions(demandSourceId).find(x => x.value == demandSourceDetailId);
			row.demandQty = order?.quantity ?? row.demandQty;
			row.allocatedQty = order?.quantity ?? row.allocatedQty;
			row.productId = order?.productId ?? row.productId;
		}
	}

	onSummaryPlanDetail(): void {
		const signature = this._demandSignature();
		if (signature === this._lastDemandSignature) return;
		this._lastDemandSignature = signature;

		const qtyByProduct = new Map<number, number>();
		for (const item of this.demandRows()) {
			if (!item.productId) continue;
			qtyByProduct.set(item.productId, (qtyByProduct.get(item.productId) ?? 0) + (item.allocatedQty ?? 0));
		}

		const productMap = new Map(this.productApi.items().map(p => [p.id, p]));
		const existingDetails = this.detailRows().filter(d => d.productId > 0);
		const seenProductIds = new Set<number>();

		const mergedDetails: ProductionPlanDetailDto[] = existingDetails.map(existing => {
			seenProductIds.add(existing.productId);
			const demandQty = qtyByProduct.get(existing.productId);
			return demandQty !== undefined
				? { ...existing, grossDemandQty: demandQty }
				: existing;
		});

		for (const [productId, totalAllocatedQty] of qtyByProduct.entries()) {
			if (seenProductIds.has(productId)) continue;
			const product = productMap.get(productId);
			mergedDetails.push({
				...this._emptyDetailRow(),
				productId,
				unitId: product?.defaultUnitId ?? 0,
				grossDemandQty: totalAllocatedQty,
			});
		}

		this.detailRows.set(mergedDetails);
	}

	private _demandSignature(): string {
		return this.demandRows()
			.map(r => `${r.productId ?? 0}:${r.allocatedQty ?? 0}`)
			.join('|');
	}

	// ─── Internals ──────────────────────────────────────────────────────────────
	private _emptyForm() {
		return {
			planNo: '',
			planName: '',
			planType: 0 as number | null,
			factoryId: null as number | null,
			planDate: formatDate(new Date(), 'yyyy-MM-dd', 'en-US'),
			startDate: formatDate(new Date(), 'yyyy-MM-dd', 'en-US'),
			endDate: null as string | null,
			priority: PRODUCTION_PLAN_PRIORITY_ENUM.NORMAL as number | null,
			status: PRODUCTION_PLAN_STATUS_ENUM.DRAFT as number | null,
			fgstatus: PRODUCTION_PLAN_FG_STATUS_ENUM.NOT_CHECKED as number | null,
			materialStatus: PRODUCTION_PLAN_MATERIAL_STATUS_ENUM.NOT_CALCULATED as number | null,
			description: null as string | null,
			remark: null as string | null,
		};
	}

	private _emptyDetailRow(): ProductionPlanDetailDto {
		return {
			id: this._tempDetailId--,
			productionPlanId: 0,
			productId: 0,
			unitId: 0,
			grossDemandQty: 0,
			onHandQty: 0,
			reservedQty: 0,
			blockedQty: 0,
			availableQty: 0,
			allocatedFgqty: 0,
			plannedQty: 0,
			releasedQty: 0,
			producedQty: 0,
			remainingQty: 0,
			startDate: null as string | null,
			endDate: null as string | null,
			status: PRODUCTION_PLAN_DETAIL_STATUS_ENUM.PENDING,
			remark: null as string | null,
		};
	}

	private _emptyDemandRow(): ProductionPlanDemandDto {
		return {
			id: this._tempDemandId--,
			productionPlanDetailId: 0,
			demandSourceType: 0,
			demandSourceId: 0,
			demandSourceDetailId: 0,
			demandNo: null as string | null,
			demandQty: 0,
			allocatedQty: 0,
			remark: null as string | null,
			productId: 0
		};
	}

	private _validate(): string {
		const planNo = this.form.planNo.trim();
		const planName = this.form.planName.trim();

		if (!planNo) {
			return this.i18n.t('productionPlan.err.planNoRequired');
		}

		if (!planName) {
			return this.i18n.t('productionPlan.err.planNameRequired');
		}

		if (!this.form.planDate) {
			return this.i18n.t('productionPlan.err.planDateRequired');
		}

		if (!this.form.startDate) {
			return this.i18n.t('productionPlan.err.startDateRequired');
		}

		if (!this.form.endDate) {
			return this.i18n.t('productionPlan.err.endDateRequired');
		}

		// PlanNo is unique across the entire production plan list.
		const clash = this.productionPlans().find(
			plan =>
				plan.planNo.toLowerCase() === planNo.toLowerCase() &&
				plan.id !== this.editingId(),
		);

		if (clash) {
			return this.i18n.t('productionPlan.err.planNoTaken', { planNo });
		}

		// DECIMAL(18, 6) max value is 999999999999.999999 (12 integer digits).
		const maxDecimal18_6 = 999999999999.999999;
		const qtyKeys: (keyof ProductionPlanDetailDto)[] = [
			'grossDemandQty',
			'onHandQty',
			'reservedQty',
			'blockedQty',
			'availableQty',
			'allocatedFgqty',
			'plannedQty',
			'releasedQty',
			'producedQty',
			'remainingQty',
		];
		for (let i = 0; i < this.detailRows().length; i++) {
			const row = this.detailRows()[i];
			for (const key of qtyKeys) {
				const val = row[key] as number | null | undefined;
				if (val != null && (val < 0 || val > maxDecimal18_6)) {
					return this.i18n.t('productionPlan.err.qtyOutOfRange', { row: i + 1 });
				}
			}
		}

		return '';
	}

	/** Reports the first bad line by its position — the operator reads the grid by row, not by id. */

	private _savePlan(id: number | null): Observable<ProductionPlanDto> {
		const body: ProductionPlanRequest = {
			planNo: this.form.planNo.trim(),
			planName: this.form.planName.trim(),
			planType: this.form.planType ?? null,
			factoryId: this.form.factoryId ?? null,
			planDate: this.form.planDate,
			startDate: this.form.startDate,
			endDate: this.form.endDate,
			priority: this.form.priority ?? null,
			status: this.form.status ?? null,
			fgstatus: this.form.fgstatus ?? null,
			materialStatus: this.form.materialStatus ?? null,
			description: this.form.description ?? null,
			remark: this.form.remark ?? null,

			productionPlanDetails: this.detailRows().map(r => ({
				id: r.id <= 0 ? 0 : r.id,
				productionPlanId: r.productionPlanId ?? 0,
				productId: r.productId,
				unitId: r.unitId,
				grossDemandQty: r.grossDemandQty ?? 0,
				onHandQty: r.onHandQty ?? 0,
				reservedQty: r.reservedQty ?? 0,
				blockedQty: r.blockedQty ?? 0,
				availableQty: r.availableQty ?? 0,
				allocatedFgqty: r.allocatedFgqty ?? 0,
				plannedQty: r.plannedQty ?? 0,
				releasedQty: r.releasedQty ?? 0,
				producedQty: r.producedQty ?? 0,
				remainingQty: r.remainingQty ?? 0,
				startDate: r.startDate ?? null,
				endDate: r.endDate ?? null,
				status: r.status ?? null,
				remark: r.remark ?? null,
				productionPlanDemands: this.demandRows().filter(x => x.productId == r.productId)
					.map(d => ({
						id: d.id <= 0 ? 0 : d.id,
						productionPlanDetailId: d.productionPlanDetailId ?? 0,
						demandSourceType: d.demandSourceType,
						demandSourceId: d.demandSourceId,
						demandSourceDetailId: d.demandSourceDetailId,
						demandNo: d.demandNo ?? null,
						demandQty: d.demandQty,
						allocatedQty: d.allocatedQty,
						remark: d.remark ?? null,
						productId: d.productId
					})),
			})),
		};

		return id ? this.productionPlanApi.update(id, body) : this.productionPlanApi.create(body);
	}


	private _nextPlantNo(): string {
		let prefix = 'PP';

		const datePart = formatDate(new Date(), 'yyyyMMdd', 'en-US');
		const prefixWithDate = `${prefix}_${datePart}_`;

		const existing = this.productionPlanApi.items().filter(r =>
			r.planNo.startsWith(prefixWithDate),
		);

		let stt = 1;

		if (existing.length > 0) {
			const numbers = existing
				.map(r => {
					const match = r.planNo.match(
						new RegExp(`^${prefix}_${datePart}_(\\d+)$`),
					);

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
