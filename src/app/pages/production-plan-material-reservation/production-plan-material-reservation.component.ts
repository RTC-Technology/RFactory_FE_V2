import { CommonModule, formatDate } from '@angular/common';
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
import { forkJoin, Observable } from 'rxjs';
import { PermissionAwarePage } from '../../core/auth/permission-aware-page';
import { PERMISSIONS } from '../../core/auth/permissions';
import { I18nService } from '../../core/services/i18n.service';
import { InventoryApiService, InventoryReservationApiService } from '../../core/services/inventory-api.service';
import { ProductApiService, UnitApiService } from '../../core/services/product-api.service';
import {
	ProductionPlanCalculationApiService,
	ProductionPlanMaterialApiService,
	ProductionPlanMaterialReservationApiService,
	ProductionPlanMaterialReservationDetailApiService,
} from '../../core/services/production-api.service';
import { SplitStateService } from '../../core/services/split-state.service';
import { WarehouseApiService } from '../../core/services/warehouse-api.service';
import { ProductOption, productStatusOf } from '../../domain/models/product.model';
import {
	getProductionPlanMaterialReservationDetailStatusOf,
	getProductionPlanMaterialReservationStatusOf,
	PRODUCTION_PLAN_MATERIAL_RESERVATION_DETAIL_STATUS_ENUM,
	PRODUCTION_PLAN_MATERIAL_RESERVATION_DETAIL_STATUSES,
	PRODUCTION_PLAN_MATERIAL_RESERVATION_STATUS_ENUM,
	PRODUCTION_PLAN_MATERIAL_RESERVATION_STATUSES,
	ProductionPlanMaterialDto,
	ProductionPlanMaterialReservationDetailDto,
	ProductionPlanMaterialReservationDto,
	ProductionPlanMaterialReservationRequest,
} from '../../domain/models/production.model';
import { HasPermissionDirective } from '../../shared/directives/has-permission.directive';

type EntityKind = 'reservation' | 'reservationDetail';
const DATETIME_LOCAL = 'yyyy-MM-dd';

@Component({
	selector: 'app-production-plan-material-reservation',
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
	templateUrl: './production-plan-material-reservation.component.html',
	styleUrl: './production-plan-material-reservation.component.scss',
})
export class ProductionPlanMaterialReservationComponent extends PermissionAwarePage implements OnInit {
	readonly _productionPlanMaterialDto = input<ProductionPlanMaterialDto | null>(null);

	private readonly materialReservationApi = inject(ProductionPlanMaterialReservationApiService);
	private readonly materialReservationDetailApi = inject(ProductionPlanMaterialReservationDetailApiService);

	private readonly materialApi = inject(ProductionPlanMaterialApiService);
	private readonly inventoryReservationApi = inject(InventoryReservationApiService);
	private readonly inventoryApi = inject(InventoryApiService);
	private readonly warehouseApi = inject(WarehouseApiService);
	private readonly productionPlanCalApi = inject(ProductionPlanCalculationApiService);

	private readonly productApi = inject(ProductApiService);
	private readonly unitApi = inject(UnitApiService);

	private readonly messages = inject(MessageService);
	private readonly confirm = inject(ConfirmationService);
	readonly i18n = inject(I18nService);
	readonly split = inject(SplitStateService);
	readonly loading = computed(() => false);

	materialReservationStatusSeverity = getProductionPlanMaterialReservationStatusOf;
	materialReservationDetailStatusSeverity = getProductionPlanMaterialReservationDetailStatusOf;

	// ─── Lookups ────────────────────────────────────────────────────────────────
	calculationGroupLabel(groupId?: number | null): string {
		if (groupId == null) return '';
		const calculation = this.productionPlanCalApi.items().find(u => u.calculationGroupId === groupId);
		return calculation?.calculationNo ?? `#${groupId}`;
	}

	materialLabel(id?: number | null): string {
		if (id == null) return '';
		const material = this.materialApi.items().find(u => u.id === id);
		return material ? this.productLabel(material.productId) : '';
	}

	inventoryReservationLabel(id?: number | null): string {
		if (id == null) return '';
		const reservation = this.inventoryReservationApi.items().find(u => u.id === id);
		return reservation ? `${reservation.referenceType ?? ''} #${reservation.id}`.trim() : '';
	}

	inventoryLotLabel(id?: number | null): string {
		if (id == null) return '';
		const lot = this.inventoryApi.items().find(u => u.id === id);
		return lot?.lotNo ?? `#${id}`;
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

	reservationStatusLabel(id?: number | null): string {
		if (id == null) return '';
		const status = PRODUCTION_PLAN_MATERIAL_RESERVATION_STATUSES.find(u => u.value === id);
		return status ? this.i18n.t(status.labelKey) : '';
	}

	reservationDetailStatusLabel(id?: number | null): string {
		if (id == null) return '';
		const status = PRODUCTION_PLAN_MATERIAL_RESERVATION_DETAIL_STATUSES.find(u => u.value === id);
		return status ? this.i18n.t(status.labelKey) : '';
	}

	readonly calculationGroupOptions = computed(() => {
		const seen = new Set<number>();
		const options: { label: string; value: number }[] = [];
		for (const cal of this.productionPlanCalApi.items()) {
			if (cal.calculationGroupId != null && !seen.has(cal.calculationGroupId)) {
				seen.add(cal.calculationGroupId);
				options.push({
					label: cal.calculationNo ? `${cal.calculationNo} (#${cal.calculationGroupId})` : `#${cal.calculationGroupId}`,
					value: cal.calculationGroupId,
				});
			}
		}
		return options;
	});

	readonly materialOptions = computed(() =>
		this.materialApi.items().map(m => ({
			label: this.productLabel(m.productId) || `#${m.id}`,
			value: m.id,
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

	readonly reservationStatusOptions = computed(() =>
		PRODUCTION_PLAN_MATERIAL_RESERVATION_STATUSES.map(u => ({
			label: this.i18n.t(u.labelKey),
			value: u.value,
		})));

	readonly reservationDetailStatusOptions = computed(() =>
		PRODUCTION_PLAN_MATERIAL_RESERVATION_DETAIL_STATUSES.map(u => ({
			label: this.i18n.t(u.labelKey),
			value: u.value,
		})));

	// ─── Selection ──────────────────────────────────────────────────────────────
	readonly selectedReservation = signal<ProductionPlanMaterialReservationDto | null>(null);
	readonly selectedDetail = signal<ProductionPlanMaterialReservationDetailDto | null>(null);
	readonly selectedReservations = signal<ProductionPlanMaterialReservationDto[]>([]);

	readonly reservations = computed(() => this.materialReservationApi.items());

	readonly reservationDetails = computed(() => {
		const id = this.selectedReservation()?.id;
		if (id == null) return [];
		return this.materialReservationDetailApi.items().filter(d => d.productionPlanMaterialReservationId === id);
	});

	// ─── Global filter ──────────────────────────────────────────────────────────
	private readonly reservationTable = viewChild<Table>('reservationTable');
	private readonly detailTable = viewChild<Table>('detailTable');

	readonly filterFields: Record<EntityKind, string[]> = {
		reservation: ['reservationNo', 'remark'],
		reservationDetail: ['remark', 'productId', 'warehouseId', 'inventoryLotId'],
	};

	applyFilter(kind: EntityKind, value: string): void {
		const table = {
			reservation: this.reservationTable(),
			reservationDetail: this.detailTable(),
		}[kind];
		table?.filterGlobal(value, 'contains');
	}

	onFiltered(kind: EntityKind, rows: unknown[] | null | undefined): void {
		const visible = (rows ?? []) as { id: number }[];
		if (kind === 'reservation') {
			this.selectedReservation.set(this._reconcile(this.selectedReservation(), visible as ProductionPlanMaterialReservationDto[]));
		} else if (kind === 'reservationDetail') {
			this.selectedDetail.set(this._reconcile(this.selectedDetail(), visible as ProductionPlanMaterialReservationDetailDto[]));
		}
	}

	selectReservation(reservation: ProductionPlanMaterialReservationDto): void {
		if (this.selectedReservation()?.id === reservation.id) return;
		this.selectedReservation.set(reservation);
	}

	selectDetail(detail: ProductionPlanMaterialReservationDetailDto): void {
		if (this.selectedDetail()?.id === detail.id) return;
		this.selectedDetail.set(detail);
	}

	constructor() {
		super(PERMISSIONS.productionPlan);

		effect(() => {
			const rows = this.reservations();
			untracked(() => this.selectedReservation.set(this._reconcile(this.selectedReservation(), rows)));
		});

		effect(() => {
			const details = this.reservationDetails();
			untracked(() => this.selectedDetail.set(this._reconcile(this.selectedDetail(), details)));
		});
	}

	ngOnInit(): void {
		this.reload();
	}

	reload(): void {
		forkJoin({
			reservations: this.materialReservationApi.load(),
			reservationDetails: this.materialReservationDetailApi.load(),
			materials: this.materialApi.load(),
			inventoryReservations: this.inventoryReservationApi.load(),
			inventories: this.inventoryApi.load(),
			warehouses: this.warehouseApi.load(),
			calculations: this.productionPlanCalApi.load(),
			products: this.productApi.load(),
			units: this.unitApi.load(),
		}).subscribe({
			error: (err: HttpErrorResponse) => this._fail(this.i18n.t('productionPlanMaterialReservation.err.load'), err),
		});
	}

	// ─── Dialog ─────────────────────────────────────────────────────────────────
	readonly dialogOpen = signal(false);
	readonly editingId = signal<number | null>(null);
	readonly saving = signal(false);
	readonly formError = signal('');

	form = this._emptyForm();
	readonly detailRows = signal<ProductionPlanMaterialReservationDetailDto[]>([]);
	private _tempDetailId = -1;

	readonly dialogTitle = computed(() =>
		this.i18n.t(this.editingId() ? 'plant.dialog.edit' : 'plant.dialog.add', {
			entity: this.i18n.t('productionPlanMaterialReservation.lower'),
		}));

	openCreate(): void {
		this.editingId.set(null);
		this.formError.set('');
		this.form = {
			...this._emptyForm(),
			reservationNo: this._nextReservationNo(),
		};
		this.detailRows.set([]);
		this.dialogOpen.set(true);
	}

	openEdit(): void {
		const row = this.selectedReservation();
		if (!row) return;

		this.editingId.set(row.id);
		this.formError.set('');

		this.form = {
			reservationNo: row.reservationNo,
			calculationGroupId: row.calculationGroupId,
			reservationDate: this._toLocalInput(row.reservationDate) ?? formatDate(new Date(), DATETIME_LOCAL, 'en-US'),
			status: row.status,
			remark: row.remark ?? null,
			totalRequestedQty: row.totalRequestedQty,
			totalReservedQty: row.totalReservedQty,
			totalReleasedQty: row.totalReleasedQty,
		};

		this.detailRows.set(
			this.materialReservationDetailApi.items()
				.filter(d => d.productionPlanMaterialReservationId === row.id)
				.map(d => ({ ...d })));

		this.dialogOpen.set(true);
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
		this._saveReservation(id).subscribe({
			next: () => {
				this.saving.set(false);
				this.dialogOpen.set(false);
				this.reload();
				this._ok(this.i18n.t(id ? 'plant.ok.updated' : 'plant.ok.created', {
					entity: this.i18n.t('productionPlanMaterialReservation.lower'),
				}));
			},
			error: (err: HttpErrorResponse) => {
				this.saving.set(false);
				this.formError.set(err.error?.message
					|| this.i18n.t('plant.err.saveFailed', { entity: this.i18n.t('productionPlanMaterialReservation.lower') }));
			},
		});
	}

	askDelete(): void {
		const row = this.selectedReservation();
		if (!row) return;

		const label = row.reservationNo || `#${row.id}`;
		this.confirm.confirm({
			header: this.i18n.t('plant.confirm.title', { entity: this.i18n.t('productionPlanMaterialReservation.lower') }),
			message: `${this.i18n.t('plant.confirm.message', { label })} ${this.i18n.t('common.notUndoable')}`,
			acceptLabel: this.i18n.t('common.delete'),
			rejectLabel: this.i18n.t('common.cancel'),
			acceptButtonStyleClass: 'p-button-danger',
			rejectButtonStyleClass: 'p-button-text',
			accept: () => this.materialReservationApi.remove(row.id).subscribe({
				next: () => {
					this.reload();
					this._ok(this.i18n.t('plant.ok.deleted', { label }));
				},
				error: (err: HttpErrorResponse) =>
					this._fail(this.i18n.t('plant.err.deleteFailed', { entity: this.i18n.t('productionPlanMaterialReservation.lower') }), err),
			}),
		});
	}

	// ─── Detail grid ────────────────────────────────────────────────────────────
	addDetailRow(): void {
		this.detailRows.update(rows => [...rows, this._emptyDetailRow()]);
	}

	removeDetailRow(row: ProductionPlanMaterialReservationDetailDto): void {
		this.detailRows.update(rows => rows.filter(r => r !== row));
	}

	onMaterialChange(materialId: number | null, row: ProductionPlanMaterialReservationDetailDto): void {
		const material = this.materialApi.items().find(m => m.id === materialId);
		if (material) {
			row.productId = material.productId;
			row.requestedQty = material.requiredQty;
		}
	}

	// ─── Internals ──────────────────────────────────────────────────────────────
	private _emptyForm(): Omit<ProductionPlanMaterialReservationRequest, 'details'> {
		return {
			reservationNo: '',
			calculationGroupId: 0,
			reservationDate: formatDate(new Date(), DATETIME_LOCAL, 'en-US'),
			status: PRODUCTION_PLAN_MATERIAL_RESERVATION_STATUS_ENUM.DRAFT,
			remark: null,
			totalRequestedQty: 0,
			totalReservedQty: 0,
			totalReleasedQty: 0,
		};
	}

	private _emptyDetailRow(): ProductionPlanMaterialReservationDetailDto {
		return {
			id: this._tempDetailId--,
			productionPlanMaterialReservationId: this.editingId() ?? 0,
			productionPlanMaterialId: 0,
			inventoryReservationId: null,
			inventoryLotId: 0,
			warehouseId: 0,
			productId: 0,
			requestedQty: 0,
			reservedQty: 0,
			releasedQty: 0,
			activeReservedQty: 0,
			status: PRODUCTION_PLAN_MATERIAL_RESERVATION_DETAIL_STATUS_ENUM.RESERVED,
			remark: null,
		};
	}

	private _validate(): string {
		const reservationNo = this.form.reservationNo?.trim();
		if (!reservationNo) {
			return this.i18n.t('productionPlanMaterialReservation.err.reservationNoRequired');
		}
		if (!this.form.calculationGroupId || this.form.calculationGroupId <= 0) {
			return this.i18n.t('productionPlanMaterialReservation.err.calculationGroupRequired');
		}
		if (!this.form.reservationDate) {
			return this.i18n.t('productionPlanMaterialReservation.err.reservationDateRequired');
		}

		const clash = this.reservations().find(
			r => r.reservationNo?.toLowerCase() === reservationNo.toLowerCase() && r.id !== this.editingId(),
		);
		return clash
			? this.i18n.t('productionPlanMaterialReservation.err.reservationNoTaken', { reservationNo })
			: '';
	}

	private _saveReservation(id: number | null): Observable<ProductionPlanMaterialReservationDto> {
		const details = this.detailRows().map(d => ({
			id: d.id > 0 ? d.id : 0,
			productionPlanMaterialReservationId: d.productionPlanMaterialReservationId,
			productionPlanMaterialId: d.productionPlanMaterialId,
			inventoryReservationId: d.inventoryReservationId ?? null,
			inventoryLotId: d.inventoryLotId,
			warehouseId: d.warehouseId,
			productId: d.productId,
			requestedQty: d.requestedQty,
			reservedQty: d.reservedQty,
			releasedQty: d.releasedQty,
			activeReservedQty: d.activeReservedQty ?? 0,
			status: d.status,
			remark: d.remark ?? null,
		}));

		const totalRequestedQty = details.reduce((sum, d) => sum + (d.requestedQty || 0), 0);
		const totalReservedQty = details.reduce((sum, d) => sum + (d.reservedQty || 0), 0);
		const totalReleasedQty = details.reduce((sum, d) => sum + (d.releasedQty || 0), 0);

		const body: ProductionPlanMaterialReservationRequest = {
			reservationNo: this.form.reservationNo?.trim(),
			calculationGroupId: this.form.calculationGroupId,
			reservationDate: this.form.reservationDate,
			status: this.form.status,
			remark: this.form.remark ?? null,
			totalRequestedQty: details.length > 0 ? totalRequestedQty : this.form.totalRequestedQty,
			totalReservedQty: details.length > 0 ? totalReservedQty : this.form.totalReservedQty,
			totalReleasedQty: details.length > 0 ? totalReleasedQty : this.form.totalReleasedQty,
			details,
		};

		return id ? this.materialReservationApi.update(id, body) : this.materialReservationApi.create(body);
	}

	private _nextReservationNo(): string {
		const prefix = 'MR';
		const datePart = formatDate(new Date(), 'yyyyMMdd', 'en-US');
		const prefixWithDate = `${prefix}_${datePart}_`;

		const existing = this.reservations().filter(r => r.reservationNo?.startsWith(prefixWithDate));
		let stt = 1;
		if (existing.length > 0) {
			const numbers = existing
				.map(r => {
					const match = r.reservationNo?.match(new RegExp(`^${prefix}_${datePart}_(\\d+)$`));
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
