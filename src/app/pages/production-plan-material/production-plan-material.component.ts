import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, input, OnInit, signal, untracked, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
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
import { finalize, forkJoin, Observable } from 'rxjs';
import { PermissionAwarePage } from '../../core/auth/permission-aware-page';
import { PERMISSIONS } from '../../core/auth/permissions';
import { I18nService } from '../../core/services/i18n.service';
import { BomApiService, BomDetailApiService, ProductApiService, UnitApiService } from '../../core/services/product-api.service';
import {
	ProductionPlanApiService,
	ProductionPlanCalculationApiService,
	ProductionPlanDetailApiService,
	ProductionPlanMaterialApiService,
	ProductionPlanMaterialBalanceApiService,
	ProductionPlanMaterialReservationApiService,
	ProductionPlanMaterialSourceApiService,
} from '../../core/services/production-api.service';
import { SplitStateService } from '../../core/services/split-state.service';
import { WarehouseApiService } from '../../core/services/warehouse-api.service';
import { ProductOption, productStatusOf } from '../../domain/models/product.model';
import {
	getProductionPlanMaterialStatusOf,
	PRODUCTION_PLAN_CALCULATION_STATUS_ENUM,
	PRODUCTION_PLAN_DETAIL_STATUSES,
	PRODUCTION_PLAN_MATERIAL_STATUS_ENUM,
	PRODUCTION_PLAN_MATERIAL_STATUSES,
	ProductionPlanDto,
	ProductionPlanMaterialBalanceDto,
	ProductionPlanMaterialDto,
	ProductionPlanMaterialRequest,
	ProductionPlanMaterialReservationRequest,
	ProductionPlanMaterialSourceDto,
} from '../../domain/models/production.model';
import { HasPermissionDirective } from '../../shared/directives/has-permission.directive';
import { ProductionPlanMaterialReservationComponent } from '../production-plan-material-reservation/production-plan-material-reservation.component';
import { PurchaseRequestComponent } from '../purchase-request/purchase-request.component';
import { GoodsIssueComponent } from '../goods-issue/goods-issue.component';

type EntityKind = 'material' | 'materialBalance' | 'materialSource';

@Component({
	selector: 'app-production-plan-material',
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
		ProductionPlanMaterialReservationComponent,
		PurchaseRequestComponent,
		GoodsIssueComponent
	],
	providers: [MessageService, ConfirmationService],
	standalone: true,
	templateUrl: './production-plan-material.component.html',
	styleUrl: './production-plan-material.component.scss',
})
export class ProductionPlanMaterialComponent extends PermissionAwarePage implements OnInit {
	readonly _productionPlanDto = input<ProductionPlanDto | null>(null);

	private readonly materialApi = inject(ProductionPlanMaterialApiService);
	private readonly materialBalanceApi = inject(ProductionPlanMaterialBalanceApiService);
	private readonly materialSourceApi = inject(ProductionPlanMaterialSourceApiService);

	private readonly materialReservationApi = inject(ProductionPlanMaterialReservationApiService);

	private readonly productionPlanCalApi = inject(ProductionPlanCalculationApiService);
	private readonly warehouseApi = inject(WarehouseApiService);
	private readonly productionPlanApi = inject(ProductionPlanApiService);
	private readonly productionPlanDetailApi = inject(ProductionPlanDetailApiService);

	private readonly productApi = inject(ProductApiService);
	private readonly unitApi = inject(UnitApiService);

	private readonly bomApi = inject(BomApiService);
	private readonly bomDetailApi = inject(BomDetailApiService);

	private readonly messages = inject(MessageService);
	private readonly confirm = inject(ConfirmationService);
	readonly i18n = inject(I18nService);
	readonly split = inject(SplitStateService);
	readonly loading = computed(() => false);

	materialStatusSeverity = getProductionPlanMaterialStatusOf;

	// ─── Lookups ────────────────────────────────────────────────────────────────
	calculationLabel(id?: number | null): string {
		if (id == null) return '';
		const calculation = this.productionPlanCalApi.items().find(u => u.id === id);
		return calculation?.calculationNo ?? '';
	}

	productionPlanDetailLabel(id?: number | null): string {
		if (id == null) return '';
		const detail = this.productionPlanDetailApi.items().find(u => u.id === id);
		return detail ? this.productLabel(detail.productId) : '';
	}

	productionPlanLabel(detailId?: number | null): string {
		if (detailId == null) return '';

		const detail = this.productionPlanDetailApi.items().find(x => x.id == detailId);
		const plan = this.productionPlanApi.items().find(u => u.id === detail?.productionPlanId);
		return plan ? `${plan.planNo} · ${plan.planName}` : '';
	}

	materialLabel(id?: number | null): string {
		if (id == null) return '';
		const material = this.materialApi.items().find(u => u.id === id);
		return material ? this.productLabel(material.productId) : '';
	}

	materialSourceLabel(id?: number | null): string {
		if (id == null) return '';
		const source = this.materialSourceApi.items().find(u => u.id === id);
		return source ? this.productLabel(source.productId) : '';
	}

	warehouseLabel(id?: number | null): string {
		if (id == null) return '';
		const warehouse = this.warehouseApi.items().find(u => u.id === id);
		return warehouse ? `${warehouse.warehouseCode} · ${warehouse.warehouseName}` : '';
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

	bomLabel(id?: number | null): string {
		if (id == null) return '';
		const bom = this.bomApi.items().find(u => u.id === id);
		return bom ? `${bom.bomCode} · ${bom.bomName}` : '';
	}

	bomDetailLabel(id?: number | null): string {
		if (id == null) return '';
		const detail = this.bomDetailApi.items().find(u => u.id === id);
		return detail ? this.productLabel(detail.productId) : '';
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

	readonly calculationOptions = computed(() =>
		this.productionPlanCalApi.items().map(u => ({
			label: u.calculationNo || `#${u.id}`,
			value: u.id,
		})));

	readonly warehouseOptions = computed(() =>
		this.warehouseApi.items().map(u => ({
			label: `${u.warehouseCode} · ${u.warehouseName}`,
			value: u.id,
		})));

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
		this.unitApi.items().map(u => ({
			label: `${u.unitCode} · ${u.unitName}`,
			value: u.id,
		})));

	readonly bomOptions = computed(() =>
		this.bomApi.items().map(u => ({
			label: `${u.bomCode} · ${u.bomName}`,
			value: u.id,
		})));

	readonly materialStatusOptions = computed(() =>
		PRODUCTION_PLAN_MATERIAL_STATUSES.map(u => ({
			label: this.i18n.t(u.labelKey),
			value: u.value,
		})));

	// ─── Selection ──────────────────────────────────────────────────────────────
	readonly selectedMaterial = signal<ProductionPlanMaterialDto | null>(null);
	readonly selectedMaterialBalance = signal<ProductionPlanMaterialBalanceDto | null>(null);
	readonly selectedMaterialSource = signal<ProductionPlanMaterialSourceDto | null>(null);

	readonly selectedMaterials = signal<ProductionPlanMaterialDto[]>([]);

	readonly materials = computed(() => {

		const cal = this.productionPlanCalApi.items()
			.find(x => x.productionPlanId == this._productionPlanDto()?.id && x.status == PRODUCTION_PLAN_CALCULATION_STATUS_ENUM.COMPLETED);
		const all = this.materialApi.items();
		return cal != null ? all.filter(e => e.calculationGroupId === cal.calculationGroupId) : all;
	});

	readonly materialBalances = computed(() => {
		const id = this.selectedMaterial()?.id;
		if (id == null) return [];
		return this.materialBalanceApi.items().filter(e => e.productionPlanMaterialId === id);
	});

	readonly materialSources = computed(() => {
		const id = this.selectedMaterial()?.id;
		if (id == null) return [];
		return this.materialSourceApi.items().filter(e => e.productionPlanMaterialId === id);
	});

	// ─── Global filter ──────────────────────────────────────────────────────────
	private readonly materialTable = viewChild<Table>('materialTable');
	private readonly materialBalanceTable = viewChild<Table>('materialBalanceTable');
	private readonly materialSourceTable = viewChild<Table>('materialSourceTable');

	readonly filterFields: Record<EntityKind, string[]> = {
		material: ['productId', 'unitId', 'productionPlanCalculationId', 'remark'],
		materialBalance: ['warehouseId', 'productId', 'productionPlanCalculationId'],
		materialSource: ['bomversion', 'path', 'productId', 'parentProductId'],
	};

	applyFilter(kind: EntityKind, value: string): void {
		const table = {
			material: this.materialTable(),
			materialBalance: this.materialBalanceTable(),
			materialSource: this.materialSourceTable(),
		}[kind];
		table?.filterGlobal(value, 'contains');
	}

	onFiltered(kind: EntityKind, rows: unknown[] | null | undefined): void {
		const visible = (rows ?? []) as { id: number }[];
		if (kind === 'material') {
			this.selectedMaterial.set(this._reconcile(this.selectedMaterial(), visible as ProductionPlanMaterialDto[]));
		} else if (kind === 'materialBalance') {
			this.selectedMaterialBalance.set(this._reconcile(this.selectedMaterialBalance(), visible as ProductionPlanMaterialBalanceDto[]));
		} else if (kind === 'materialSource') {
			this.selectedMaterialSource.set(this._reconcile(this.selectedMaterialSource(), visible as ProductionPlanMaterialSourceDto[]));
		}
	}

	selectMaterial(material: ProductionPlanMaterialDto): void {
		if (this.selectedMaterial()?.id === material.id) return;
		this.selectedMaterial.set(material);
	}

	selectMaterialBalance(balance: ProductionPlanMaterialBalanceDto): void {
		if (this.selectedMaterialBalance()?.id === balance.id) return;
		this.selectedMaterialBalance.set(balance);
	}

	selectMaterialSource(source: ProductionPlanMaterialSourceDto): void {
		if (this.selectedMaterialSource()?.id === source.id) return;
		this.selectedMaterialSource.set(source);
	}

	constructor() {
		super(PERMISSIONS.productionPlanMaterial);

		effect(() => {
			const rows = this.materials();
			untracked(() => this.selectedMaterial.set(this._reconcile(this.selectedMaterial(), rows)));
		});

		effect(() => {
			const balances = this.materialBalances();
			untracked(() => this.selectedMaterialBalance.set(this._reconcile(this.selectedMaterialBalance(), balances)));
		});

		effect(() => {
			const sources = this.materialSources();
			untracked(() => this.selectedMaterialSource.set(this._reconcile(this.selectedMaterialSource(), sources)));
		});
	}

	ngOnInit(): void {
		this.reload();
	}

	reload(): void {
		forkJoin({
			materials: this.materialApi.load(),
			materialBalances: this.materialBalanceApi.load(),
			materialSources: this.materialSourceApi.load(),
			calculations: this.productionPlanCalApi.load(),
			warehouses: this.warehouseApi.load(),
			productionPlans: this.productionPlanApi.load(),
			productionPlanDetails: this.productionPlanDetailApi.load(),
			products: this.productApi.load(),
			units: this.unitApi.load(),
			boms: this.bomApi.load(),
			bomDetails: this.bomDetailApi.load(),
		}).subscribe({
			error: (err: HttpErrorResponse) => this._fail(this.i18n.t('productionPlanMaterial.err.load'), err),
		});
	}

	// ─── Dialog ─────────────────────────────────────────────────────────────────
	readonly dialogOpen = signal(false);
	readonly materialReserveOpen = signal(false);
	readonly purchaseRequestOpen = signal(false);
	readonly goodsIssueOpen = signal(false);
	readonly editingId = signal<number | null>(null);
	readonly saving = signal(false);
	readonly formError = signal('');
	readonly isReserve = signal(false);

	form = this._emptyForm();

	readonly dialogTitle = computed(() =>
		this.i18n.t(this.editingId() ? 'plant.dialog.edit' : 'plant.dialog.add', {
			entity: this.i18n.t('productionPlanMaterial.lower'),
		}));

	openCreate(): void {
		this.editingId.set(null);
		this.formError.set('');
		this.form = this._emptyForm();
		this.dialogOpen.set(true);
	}

	openEdit(): void {
		const row = this.selectedMaterial();
		if (!row) return;

		this.editingId.set(row.id);
		this.formError.set('');

		this.form = {
			productionPlanId: row.productionPlanId ?? null,
			productionPlanCalculationId: row.productionPlanCalculationId ?? null,
			productId: row.productId,
			unitId: row.unitId,
			requiredQty: row.requiredQty,
			reservedQty: row.reservedQty,
			onHandQty: row.onHandQty,
			blockedQty: row.blockedQty,
			availableQty: row.availableQty,
			incomingQty: row.incomingQty,
			shortageQty: row.shortageQty,
			status: row.status ?? PRODUCTION_PLAN_MATERIAL_STATUS_ENUM.NOT_CALCULATED,
			remark: row.remark ?? null,
			calculationGroupId: row.calculationGroupId ?? null,
		};

		this.dialogOpen.set(true);
	}

	openMaterialReserve() {
		this.materialReserveOpen.set(true);
	}

	openPurchaseRequest() {
		this.purchaseRequestOpen.set(true);
	}

	openGoodsIssue() {
		// console.log(this.selectedMaterials());
		this.goodsIssueOpen.set(true);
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
		this._saveMaterial(id).subscribe({
			next: () => {
				this.saving.set(false);
				this.dialogOpen.set(false);
				this.reload();
				this._ok(this.i18n.t(id ? 'plant.ok.updated' : 'plant.ok.created', {
					entity: this.i18n.t('productionPlanMaterial.lower'),
				}));
			},
			error: (err: HttpErrorResponse) => {
				this.saving.set(false);
				this.formError.set(err.error?.message
					|| this.i18n.t('plant.err.saveFailed', { entity: this.i18n.t('productionPlanMaterial.lower') }));
			},
		});
	}

	askDelete(): void {
		const row = this.selectedMaterial();
		if (!row) return;

		const label = this.productLabel(row.productId) || `#${row.id}`;
		this.confirm.confirm({
			header: this.i18n.t('plant.confirm.title', { entity: this.i18n.t('productionPlanMaterial.lower') }),
			message: `${this.i18n.t('plant.confirm.message', { label })} ${this.i18n.t('common.notUndoable')}`,
			acceptLabel: this.i18n.t('common.delete'),
			rejectLabel: this.i18n.t('common.cancel'),
			acceptButtonStyleClass: 'p-button-danger',
			rejectButtonStyleClass: 'p-button-text',
			accept: () => this.materialApi.remove(row.id).subscribe({
				next: () => {
					this.reload();
					this._ok(this.i18n.t('plant.ok.deleted', { label }));
				},
				error: (err: HttpErrorResponse) =>
					this._fail(this.i18n.t('plant.err.deleteFailed', { entity: this.i18n.t('productionPlanMaterial.lower') }), err),
			}),
		});
	}

	onReserve() {

		this.isReserve.set(true);
		let materialReservation = {
			calculationGroupId: this.selectedMaterial()?.calculationGroupId ?? 0,
		};

		const materialReservations: ProductionPlanMaterialReservationRequest[] = this.selectedMaterials().map(m => ({
			calculationGroupId: m.calculationGroupId ?? 0,
		}));

		console.log('material:', materialReservations);

		if (materialReservations.length >= 0) materialReservation = materialReservations[0];

		this.materialReservationApi.reserve(materialReservation)
			.pipe(finalize(() => {
				this.isReserve.set(false);
			}))
			.subscribe({
				next: () => {
					this.saving.set(false);
					this.dialogOpen.set(false);
					this.reload();
					this._ok(this.i18n.t('plant.ok.created', {
						entity: this.i18n.t('productionPlanMaterialReservation.lower'),
					}));
				},
				error: (err: HttpErrorResponse) => {
					this.saving.set(false);
					this._fail(this.i18n.t('plant.err.saveFailed', { entity: this.i18n.t('productionPlanMaterialReservation.lower') }), err)
				},
			})
	}

	onProductChange(productId: number | null): void {
		const product = this.productApi.items().find(m => m.id === productId);
		if (product?.defaultUnitId != null) {
			this.form.unitId = product.defaultUnitId;
		}
	}


	// ─── Internals ──────────────────────────────────────────────────────────────
	private _emptyForm(): ProductionPlanMaterialRequest {
		return {
			productionPlanId: this._productionPlanDto()?.id ?? null,
			productionPlanCalculationId: null,
			productId: 0,
			unitId: 0,
			requiredQty: 0,
			reservedQty: 0,
			onHandQty: 0,
			blockedQty: 0,
			availableQty: 0,
			incomingQty: 0,
			shortageQty: 0,
			status: PRODUCTION_PLAN_MATERIAL_STATUS_ENUM.NOT_CALCULATED,
			remark: null,
			calculationGroupId: null,
		};
	}

	private _validate(): string {
		if (!this.form.productId || this.form.productId <= 0) {
			return this.i18n.t('productionPlanMaterial.err.productRequired');
		}
		if (!this.form.unitId || this.form.unitId <= 0) {
			return this.i18n.t('productionPlanMaterial.err.unitRequired');
		}
		if (this.form.requiredQty < 0) {
			return this.i18n.t('productionPlanMaterial.err.requiredQtyInvalid');
		}
		return '';
	}

	private _saveMaterial(id: number | null): Observable<ProductionPlanMaterialDto> {
		const body: ProductionPlanMaterialRequest = {
			productionPlanId: this.form.productionPlanId ?? null,
			productionPlanCalculationId: this.form.productionPlanCalculationId ?? null,
			productId: this.form.productId,
			unitId: this.form.unitId,
			requiredQty: this.form.requiredQty,
			reservedQty: this.form.reservedQty,
			onHandQty: this.form.onHandQty,
			blockedQty: this.form.blockedQty,
			availableQty: this.form.availableQty,
			incomingQty: this.form.incomingQty,
			shortageQty: this.form.shortageQty,
			status: this.form.status ?? null,
			remark: this.form.remark ?? null,
			calculationGroupId: this.form.calculationGroupId ?? null,
		};

		return id ? this.materialApi.update(id, body) : this.materialApi.create(body);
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
