import { CommonModule, formatDate } from '@angular/common';
import { Component, computed, effect, inject, input, linkedSignal, OnInit, signal, untracked, viewChild } from '@angular/core';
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
import { PermissionAwarePage } from '../../core/auth/permission-aware-page';
import { HasPermissionDirective } from '../../shared/directives/has-permission.directive';
import { PurchaseRequestApiService, PurchaseRequestDetailApiService } from '../../core/services/purchase-order-api.service';
import { ProductionPlanCalculationApiService, ProductionPlanMaterialApiService } from '../../core/services/production-api.service';
import { FactoryApiService } from '../../core/services/master-data-api.service';
import { ProductApiService, UnitApiService } from '../../core/services/product-api.service';
import { I18nService } from '../../core/services/i18n.service';
import { SplitStateService } from '../../core/services/split-state.service';
import {
	getPurchaseRequestPriorityOf,
	getPurchaseRequestStatusOf,
	PURCHASE_REQUEST_PRIORITIES,
	PURCHASE_REQUEST_PRIORITY_ENUM,
	PURCHASE_REQUEST_STATUS_ENUM,
	PURCHASE_REQUEST_STATUSES,
	PurchaseRequestDetailDto,
	PurchaseRequestDetailRequest,
	PurchaseRequestDto,
	PurchaseRequestRequest,
} from '../../domain/models/purchase-order.model';
import { ProductDto, ProductOption, productStatusOf } from '../../domain/models/product.model';
import { forkJoin, Observable } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { PERMISSIONS } from '../../core/auth/permissions';
import { ProductionPlanMaterialDto } from '../../domain/models/production.model';
import { PurchaseOrderComponent } from '../purchase-order/purchase-order.component';

type EntityKind = 'purchaseRequest' | 'purchaseRequestDetail';
const DATETIME_LOCAL = "yyyy-MM-dd";

@Component({
	selector: 'app-purchase-request',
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
		PurchaseOrderComponent
	],
	providers: [MessageService, ConfirmationService],
	standalone: true,
	templateUrl: './purchase-request.component.html',
	styleUrl: './purchase-request.component.scss',
})
export class PurchaseRequestComponent extends PermissionAwarePage implements OnInit {
	readonly _productionPlanMaterialDtos = input<ProductionPlanMaterialDto[] | null>([]);
	readonly planMaterialDtos = linkedSignal<ProductionPlanMaterialDto[]>(() => this._productionPlanMaterialDtos() ?? [],);

	private readonly purchaseRequestApi = inject(PurchaseRequestApiService);
	private readonly purchaseRequestDetailApi = inject(PurchaseRequestDetailApiService);

	private readonly calculationApi = inject(ProductionPlanCalculationApiService);
	private readonly planMaterialApi = inject(ProductionPlanMaterialApiService);

	private readonly factoryApi = inject(FactoryApiService);

	private readonly productApi = inject(ProductApiService);
	private readonly unitApi = inject(UnitApiService);

	private readonly messages = inject(MessageService);
	private readonly confirm = inject(ConfirmationService);
	readonly i18n = inject(I18nService);
	readonly split = inject(SplitStateService);
	readonly loading = computed(() => false);

	prioritySeverity = getPurchaseRequestPriorityOf;
	statusSeverity = getPurchaseRequestStatusOf;

	// ─── Lookups ────────────────────────────────────────────────────────────────
	private readonly calculationLabelMap = computed(
		() => new Map(this.calculationOptions().map(o => [o.value, o.label])),
	);

	calculationLabel(calculationGroupId?: number | null): string {
		if (calculationGroupId == null) return '';
		return this.calculationLabelMap().get(calculationGroupId) ?? '';
	}

	planMaterialLabel(id?: number | null): string {
		if (id == null) return '';
		const material = this.planMaterialApi.items().find(u => u.id === id);
		return material ? `${material.productId ?? ''} · ${material.unitId ?? ''}`.trim() : '';
	}

	factoryLabel(id?: number | null): string {
		if (id == null) return '';
		const factory = this.factoryApi.items().find(u => u.id === id);
		return factory ? `${factory.factoryCode} · ${factory.factoryName}` : '';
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


	priorityLabel(id?: number | null): string {
		if (id == null) return '';
		const priority = PURCHASE_REQUEST_PRIORITIES.find(u => u.value === id);
		return priority ? this.i18n.t(priority.labelKey) : '';
	}

	statusLabel(id?: number | null): string {
		if (id == null) return '';
		const status = PURCHASE_REQUEST_STATUSES.find(u => u.value === id);
		return status ? this.i18n.t(status.labelKey) : '';
	}


	readonly calculationOptions = computed(() => {
		const groups = new Map<number, Set<string>>();

		for (const item of this.calculationApi.items()) {
			const calculationGroupId = item.calculationGroupId;
			if (calculationGroupId == null) continue;

			let codes = groups.get(calculationGroupId);
			if (!codes) {
				codes = new Set<string>();
				groups.set(calculationGroupId, codes);
			}
			if (item.calculationNo) {
				codes.add(item.calculationNo);
			}
		}

		return Array.from(groups, ([calculationGroupId, codes]) => ({
			label: codes.size
				? `# ${calculationGroupId}\n(${Array.from(codes).join(', ')})`
				: `# ${calculationGroupId}`,
			value: calculationGroupId,
		}));
	});

	private toProductOption(
		value: number,
		product: ProductDto | undefined,
		unitId: number | null | undefined,
		units: Map<number, string>,
	): ProductOption {
		const status = productStatusOf(product?.status);
		return {
			value,
			label: product ? `${product.productCode} · ${product.productName}` : '',
			code: product?.productCode ?? '',
			name: product?.productName ?? '',
			unit: (unitId != null ? units.get(unitId) : '') ?? '',
			drawingNo: product?.drawingNo ?? '',
			statusLabel: status ? this.i18n.t(status.labelKey) : '',
			statusSeverity: status?.severity,
		};
	}

	private readonly planMaterialOptionsByGroup = computed(() => {
		const units = new Map(this.unitApi.items().map(u => [u.id, u.symbol || u.unitCode]));
		const products = new Map(this.productApi.items().map(p => [p.id, p]));
		const grouped = new Map<number | null, ProductOption[]>();

		for (const m of this.planMaterialApi.items()) {
			const groupKey = m.calculationGroupId ?? null;
			let list = grouped.get(groupKey);
			if (!list) {
				list = [];
				grouped.set(groupKey, list);
			}
			list.push(this.toProductOption(m.id, products.get(m.productId), m.unitId, units));
		}

		return grouped;
	});

	planMaterialOptions(calculationGroupId?: number | null): ProductOption[] {
		return this.planMaterialOptionsByGroup().get(calculationGroupId ?? null) ?? [];
	}

	readonly factoryOptions = computed(() =>
		this.factoryApi.items().map(u => ({ label: `${u.factoryCode} · ${u.factoryName}`, value: u.id })));

	readonly productOptions = computed<ProductOption[]>(() => {
		const units = new Map(this.unitApi.items().map(u => [u.id, u.symbol || u.unitCode]));
		return this.productApi.items().map(p => this.toProductOption(p.id, p, p.defaultUnitId, units));
	});

	readonly unitOptions = computed(() =>
		this.unitApi.items().map(u => ({ label: `${u.unitCode} · ${u.unitName}`, value: u.id })));

	readonly priorityOptions = computed(() =>
		PURCHASE_REQUEST_PRIORITIES.map(u => ({ label: `${this.i18n.t(u.labelKey)}`, value: u.value })));

	readonly statusOptions = computed(() =>
		PURCHASE_REQUEST_STATUSES.map(u => ({ label: `${this.i18n.t(u.labelKey)}`, value: u.value })));

	// ─── Selection ──────────────────────────────────────────────────────────────
	readonly selectedRequest = signal<PurchaseRequestDto | null>(null);
	readonly selectedDetail = signal<PurchaseRequestDetailDto | null>(null);
	readonly selectedRequests = signal<PurchaseRequestDto[] | []>([]);
	readonly selectedDetails = signal<PurchaseRequestDetailDto[] | []>([]);

	readonly purchaseRequests = computed(() => {
		const all = this.purchaseRequestApi.items();
		return all;
	});

	readonly purchaseRequestDetails = computed(() => {
		const id = this.selectedRequest()?.id;
		if (id == null) return [];
		return this.purchaseRequestDetailApi.items().filter(e => e.purchaseRequestId === id);
	});

	// ─── Global filter ──────────────────────────────────────────────────────────
	private readonly requestTable = viewChild<Table>('requestTable');
	private readonly detailTable = viewChild<Table>('detailTable');

	readonly filterFields: Record<EntityKind, string[]> = {
		purchaseRequest: [''],
		purchaseRequestDetail: [''],
	};

	applyFilter(kind: EntityKind, value: string): void {
		const table = {
			purchaseRequest: this.requestTable(),
			purchaseRequestDetail: this.detailTable(),
		}[kind];
		table?.filterGlobal(value, 'contains');
	}

	onFiltered(kind: EntityKind, rows: unknown[] | null | undefined): void {
		const visible = (rows ?? []) as { id: number }[];
		if (kind === 'purchaseRequest') {
			this.selectedRequest.set(this._reconcile(this.selectedRequest(), visible as PurchaseRequestDto[]));
		} else if (kind === 'purchaseRequestDetail') {
			this.selectedDetail.set(this._reconcile(this.selectedDetail(), visible as PurchaseRequestDetailDto[]));
		}
	}

	selectRequest(plan: PurchaseRequestDto): void {
		if (this.selectedRequest()?.id === plan.id) return;
		this.selectedRequest.set(plan);
	}

	selectDetail(detail: PurchaseRequestDetailDto): void {
		if (this.selectedDetail()?.id === detail.id) return;
		this.selectedDetail.set(detail);
	}

	constructor() {
		// The combinations below each drive one list inside the detail modal, so the selected
		// row has to stay valid when the underlying set changes (filter, reload, delete).
		super(PERMISSIONS.purchaseRequest);

		effect(() => {
			const plans = this.purchaseRequests();
			untracked(() => this.selectedRequest.set(this._reconcile(this.selectedRequest(), plans)));
		});

		effect(() => {
			const details = this.purchaseRequestDetails();
			untracked(() => this.selectedDetail.set(this._reconcile(this.selectedDetail(), details)));
		});
	}

	ngOnInit(): void {
		this.reload();
	}

	reload(): void {
		forkJoin({
			purchaseRequests: this.purchaseRequestApi.load(),
			purchaseRequestDetails: this.purchaseRequestDetailApi.load(),

			calculations: this.calculationApi.load(),
			planMaterials: this.planMaterialApi.load(),
			factories: this.factoryApi.load(),

			products: this.productApi.load(),
			units: this.unitApi.load(),
		}).subscribe({
			error: (err: HttpErrorResponse) => this._fail(this.i18n.t('purchaseRequest.err.load'), err),
		});
	}

	// ─── Dialog ─────────────────────────────────────────────────────────────────
	readonly dialogOpen = signal(false);
	readonly purchaseOrderOpen = signal(false);
	readonly editingId = signal<number | null>(null);
	readonly saving = signal(false);
	readonly formError = signal('');

	// form = this._emptyForm();
	tabs: { title: string; value: number; content: PurchaseRequestDto }[] = [];

	// readonly requestRows = signal<PurchaseRequestRequest[]>([]);
	// readonly detailRows = signal<PurchaseRequestDetailDto[]>([]);

	private _tempDetailId = 0;

	readonly dialogTitle = computed(() =>
		this.i18n.t(this.editingId() ? 'plant.dialog.edit' : 'plant.dialog.add', {
			entity: this.i18n.t('purchaseRequest.lower'),
		}));

	openCreate(): void {
		this.editingId.set(null);
		this.formError.set('');
		this.tabs = [];
		this._requestNos = [];

		// this.form = {
		// 	...this._emptyForm(),
		// 	requestNo: this._nextRequestNo(),
		// };

		this._handlePlanMaterial();
		// if (this._productionRequestDto() && this._productionRequestDto().length > 0) {
		// 	const demands = this._productionRequestDto()
		// 		.flatMap(r => (r.productionRequestItems ?? [])
		// 			.map(item => ({
		// 				...this._emptyDemandRow(),
		// 				demandSourceType: PRODUCTION_PLAN_DEMAND_SOURCE_TYPE_ENUM.PRODUCTION_REQUEST,
		// 				demandSourceId: r.id,
		// 				demandSourceDetailId: item.id,
		// 				demandNo: r.requestNo,
		// 				demandQty: item.requestedQuantity - item.plannedQuantity - item.producedQuantity,
		// 				allocatedQty: item.requestedQuantity - item.plannedQuantity - item.producedQuantity,
		// 				productId: item.productId,
		// 			})))

		// 	this.demandRows.set(demands);
		// 	this.onSummaryPlanDetail();
		// } else {
		// this.detailRows.set([this._emptyDetailRow()]);
		// }

		// this.detailRows.set([this._emptyDetailRow()]);

		this.dialogOpen.set(true);
	}

	openEdit(): void {
		const row = this.selectedRequest();
		if (!row) return;
		this.editingId.set(row.id);
		this.formError.set('');
		this.tabs = [];

		const today = formatDate(new Date(), DATETIME_LOCAL, 'en-US');
		// this.form = {
		// 	requestNo: row.requestNo,
		// 	calculationGroupId: row.calculationGroupId ?? null,
		// 	factoryId: row.factoryId ?? null,
		// 	requestDate: this._toLocalInput(row.requestDate) ?? today,
		// 	requiredDate: this._toLocalInput(row.requiredDate) ?? null,
		// 	priority: row.priority ?? PURCHASE_REQUEST_PRIORITY_ENUM.NORMAL,
		// 	status: row.status ?? PURCHASE_REQUEST_STATUS_ENUM.DRAFT,
		// 	description: row.description ?? null,
		// 	note: row.note ?? null,

		// };

		// this.detailRows.set(
		// 	this.purchaseRequestDetailApi.items()
		// 		.filter(d => d.purchaseRequestId === row.id)
		// 		.map(d => ({
		// 			...d,
		// 			requiredDate: this._toLocalInput(d.requiredDate),
		// 		})));

		const request = {
			id: row.id,
			requestNo: row.requestNo,
			calculationGroupId: row.calculationGroupId ?? null,
			factoryId: row.factoryId ?? null,
			requestDate: this._toLocalInput(row.requestDate) ?? today,
			requiredDate: this._toLocalInput(row.requiredDate) ?? null,
			priority: row.priority ?? PURCHASE_REQUEST_PRIORITY_ENUM.NORMAL,
			status: row.status ?? PURCHASE_REQUEST_STATUS_ENUM.DRAFT,
			description: row.description ?? null,
			note: row.note ?? null,
			purchaseRequestDetails: this.purchaseRequestDetailApi.items()
				.filter(d => d.purchaseRequestId === row.id)
				.map(d => ({
					...d,
					requiredDate: this._toLocalInput(d.requiredDate),
				}))
		}

		this.addNewTab({ title: row.requestNo, value: 0, content: request });

		this.dialogOpen.set(true);
	}

	openPurchaseOrder() {
		const details = this.selectedDetails();
		this.selectedRequests.update(requests =>
			requests.map(r => ({
				...r,
				purchaseRequestDetails: details.filter(x => x.purchaseRequestId === r.id),
			})),
		);
		// console.log('requests:', this.selectedRequests());

		this.purchaseOrderOpen.set(true);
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

		// One call carrying the header and every line: the backend writes them in a single
		// transaction, so a rejected line cannot leave a receipt behind.
		this.tabs.forEach(tab => {
			this._saveRequest(id, tab).subscribe({
				next: () => {
					this.saving.set(false);
					this.dialogOpen.set(false);
					this.reload();
					this._ok(this.i18n.t(id ? 'plant.ok.updated' : 'plant.ok.created', {
						entity: this.i18n.t('purchaseRequest.lower'),
					}));

					this.tabs = [];
					this.planMaterialDtos.set([]);
				},
				error: (err: HttpErrorResponse) => {
					this.saving.set(false);
					this.formError.set(err.error?.message
						|| this.i18n.t('plant.err.saveFailed', { entity: this.i18n.t('purchaseRequest.lower') }));
				},
			});
		});

	}

	askDelete(): void {
		const row = this.selectedRequest();
		if (!row) return;

		this.confirm.confirm({
			header: this.i18n.t('plant.confirm.title', { entity: this.i18n.t('purchaseRequest.lower') }),
			message: `${this.i18n.t('plant.confirm.message', { label: row.requestNo })} ${this.i18n.t('common.notUndoable')}`,
			acceptLabel: this.i18n.t('common.delete'),
			rejectLabel: this.i18n.t('common.cancel'),
			acceptButtonStyleClass: 'p-button-danger',
			rejectButtonStyleClass: 'p-button-text',
			// The backend owns the "still used by products" rule and returns its own message.
			accept: () => this.purchaseRequestApi.remove(row.id).subscribe({
				next: () => { this.reload(); this._ok(this.i18n.t('plant.ok.deleted', { label: row.requestNo })); },
				error: (err: HttpErrorResponse) =>
					this._fail(this.i18n.t('plant.err.deleteFailed', { entity: this.i18n.t('purchaseRequest.lower') }), err),
			}),
		});
	}

	changeStatus(status: number): void {
		const request = this.selectedRequest();

		if (this.selectedRequests().length <= 0 && request) this.selectedRequests.set([request]);
		const targets = this.selectedRequests();
		if (targets.length <= 0) return;

		this.saving.set(true);
		forkJoin(targets.map(item => this._saveStatus(item.id, { ...item, status }))).subscribe({
			next: () => {
				this.saving.set(false);
				this.reload();
				const statusText = this.statusLabel(status);
				const baseMsg = this.i18n.t('plant.ok.updated', {
					entity: this.i18n.t('purchaseRequest.lower'),
				});
				this._ok(statusText ? `${baseMsg} (${statusText})` : baseMsg);
			},
			error: (err: HttpErrorResponse) => {
				this.saving.set(false);
				this._fail(this.i18n.t('plant.err.saveFailed', { entity: this.i18n.t('purchaseRequest.lower') }), err);
			},
		});
	}

	onRequestSelectionChange(requests: PurchaseRequestDto[]): void {
		const prevIds = new Set(this.selectedRequests().map(r => r.id));
		const nextIds = new Set(requests.map(r => r.id));

		const addedIds = new Set([...nextIds].filter(id => !prevIds.has(id)));
		const removedIds = new Set([...prevIds].filter(id => !nextIds.has(id)));

		this.selectedRequests.set(requests);

		if (addedIds.size === 0 && removedIds.size === 0) return;

		const allDetails = this.purchaseRequestDetailApi.items();
		this.selectedDetails.update(current => {
			const kept = current.filter(d => !removedIds.has(d.purchaseRequestId) && !addedIds.has(d.purchaseRequestId));
			const added = allDetails.filter(d => addedIds.has(d.purchaseRequestId));
			return [...kept, ...added];
		});
	}

	onDetailSelectionChange(details: PurchaseRequestDetailDto[]): void {
		const currentRequestId = this.selectedRequest()?.id;
		const currentVisibleIds = new Set(this.purchaseRequestDetails().map(d => d.id));
		const nextForCurrent = details.filter(d => currentVisibleIds.has(d.id));

		this.selectedDetails.update(prev => {
			const otherDetails = prev.filter(d => !currentVisibleIds.has(d.id));
			return [...otherDetails, ...nextForCurrent];
		});

		const hasAnyForCurrent = nextForCurrent.length > 0;

		this.selectedRequests.update(current => {
			if (currentRequestId == null) return current;
			const currentIds = new Set(current.map(r => r.id));

			if (hasAnyForCurrent && !currentIds.has(currentRequestId)) {
				const req = this.purchaseRequests().find(r => r.id === currentRequestId);
				return req ? [...current, req] : current;
			}
			if (!hasAnyForCurrent && currentIds.has(currentRequestId)) {
				return current.filter(r => r.id !== currentRequestId);
			}
			return current;
		});
	}

	addNewTab(tab: { title: string; value: number; content: PurchaseRequestDto }) {
		this.tabs.push(tab);
	}

	// ─── item grid ────────────────────────────────────────────────────────────
	addDetailRow(tab: { content: PurchaseRequestRequest }): void {
		tab.content.purchaseRequestDetails = [
			...(tab.content.purchaseRequestDetails ?? []),
			this._emptyDetailRow(),
		];
	}

	removeDetailRow(tab: { content: PurchaseRequestDto }, row: PurchaseRequestDetailRequest): void {
		tab.content.purchaseRequestDetails = (tab.content.purchaseRequestDetails ?? []).filter(r => r !== row);
	}

	onProductionPlanMaterialChange(productionPlanMaterialId: number | null, row: PurchaseRequestDetailDto): void {
		const planMaterial = this.planMaterialApi.items().find(m => m.id === productionPlanMaterialId);
		row.productId = planMaterial?.productId ?? row.productId;
		row.unitId = planMaterial?.unitId ?? row.unitId;
	}

	onProductChange(productId: number | null, row: PurchaseRequestDetailDto): void {
		const product = this.productApi.items().find(m => m.id === productId);
		row.unitId = product?.defaultUnitId ?? row.unitId;
	}

	// ─── Internals ──────────────────────────────────────────────────────────────
	private _emptyForm() {
		return {
			requestNo: '',
			calculationGroupId: null as number | null,
			factoryId: null as number | null,
			requestDate: formatDate(new Date(), DATETIME_LOCAL, 'en-US'),
			requiredDate: null as string | null,
			priority: PURCHASE_REQUEST_PRIORITY_ENUM.NORMAL as number | null,
			status: PURCHASE_REQUEST_STATUS_ENUM.DRAFT as number | null,
			description: null as string | null,
			note: null as string | null,
		};
	}

	private _emptyDetailRow(): PurchaseRequestDetailDto {
		return {
			id: this._tempDetailId--,
			purchaseRequestId: 0,
			productionPlanMaterialId: null as number | null,
			productId: 0,
			unitId: 0,
			requiredQty: 0,
			reservedQty: 0,
			requestedQty: 0,
			orderedQty: 0,
			receivedQty: 0,
			cancelledQty: 0,
			requiredDate: null as string | null,
			note: null as string | null,
		};
	}

	private _validate(): string {
		for (let i = 0; i < this.tabs.length; i++) {
			const tab = this.tabs[i];

			const requestNo = tab.content.requestNo.trim();

			if (!requestNo) {
				return this.i18n.t('purchaseRequest.err.requestNoRequired');
			}

			if (!tab.content.requestDate) {
				return this.i18n.t('purchaseRequest.err.requestDateRequired');
			}

			// RequestNo is unique across the entire purchase request list.
			const clash = this.purchaseRequests().find(
				req =>
					req.requestNo.toLowerCase() === requestNo.toLowerCase() &&
					req.id !== this.editingId(),
			);

			if (clash) {
				return this.i18n.t('purchaseRequest.err.requestNoTaken', { requestNo });
			}

			// DECIMAL(18, 6) max value is 999999999999.999999 (12 integer digits).
			const maxDecimal18_6 = 999999999999.999999;
			const qtyKeys: (keyof PurchaseRequestDetailRequest)[] = [
				'requiredQty',
				'reservedQty',
				'requestedQty',
				'orderedQty',
				'receivedQty',
				'cancelledQty',
			];
			const details = tab.content.purchaseRequestDetails;
			for (let i = 0; i < details.length; i++) {
				const row = details[i];
				if (!row.productId || row.productId <= 0) {
					return this.i18n.t('purchaseRequest.err.productRequired', { row: i + 1 });
				}
				if (!row.unitId || row.unitId <= 0) {
					return this.i18n.t('purchaseRequest.err.unitRequired', { row: i + 1 });
				}
				for (const key of qtyKeys) {
					const val = row[key] as number | null | undefined;
					if (val != null && (val < 0 || val > maxDecimal18_6)) {
						return this.i18n.t('purchaseRequest.err.qtyOutOfRange', { row: i + 1 });
					}
				}
			}
		}

		return '';
	}
	/** Reports the first bad line by its position — the operator reads the grid by row, not by id. */

	private _saveRequest(id: number | null, tab: { content: PurchaseRequestDto }): Observable<PurchaseRequestDto> {
		const body: PurchaseRequestRequest = {
			requestNo: tab.content.requestNo.trim(),
			calculationGroupId: tab.content.calculationGroupId ?? null,
			factoryId: tab.content.factoryId ?? null,
			requestDate: tab.content.requestDate,
			requiredDate: tab.content.requiredDate ?? null,
			priority: tab.content.priority ?? null,
			status: tab.content.status ?? null,
			description: tab.content.description ?? null,
			note: tab.content.note ?? null,

			purchaseRequestDetails: tab.content.purchaseRequestDetails.map(r => ({
				id: r.id <= 0 ? 0 : r.id,
				purchaseRequestId: r.purchaseRequestId ?? 0,
				productionPlanMaterialId: r.productionPlanMaterialId ?? null,
				productId: r.productId,
				unitId: r.unitId,
				requiredQty: r.requiredQty ?? 0,
				reservedQty: r.reservedQty ?? 0,
				requestedQty: r.requestedQty ?? 0,
				orderedQty: r.orderedQty ?? 0,
				receivedQty: r.receivedQty ?? 0,
				cancelledQty: r.cancelledQty ?? 0,
				requiredDate: r.requiredDate ?? null,
				note: r.note ?? null,
			})),
		};

		return id ? this.purchaseRequestApi.update(id, body) : this.purchaseRequestApi.create(body);
	}

	private _saveStatus(id: number, request: PurchaseRequestRequest): Observable<PurchaseRequestDto> {
		const body: PurchaseRequestRequest = {
			requestNo: request.requestNo.trim(),
			requestDate: request.requestDate,
			status: request.status ?? null,
			purchaseRequestDetails: []
		};

		return this.purchaseRequestApi.updateStatus(id, body);
	}

	_requestNos: string[] = [];
	private _nextRequestNo(): string {
		const prefix = 'PR';

		const datePart = formatDate(new Date(), 'yyyyMMdd', 'en-US');
		const prefixWithDate = `${prefix}_${datePart}_`;

		const existing = this.purchaseRequestApi.items()
			.filter(r => r.requestNo.startsWith(prefixWithDate))
			.map(r => r.requestNo);

		const allNos = [...existing, ...this._requestNos];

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

		const requestNo = `${prefixWithDate}${String(stt).padStart(3, '0')}`;
		this._requestNos.push(requestNo);
		return requestNo;
	}

	private _handlePlanMaterial() {
		if (this.planMaterialDtos()?.length) {
			const data = this.planMaterialDtos() || [];
			const grouped = Array.from(
				data.reduce((map, item) => {
					const key = item.calculationGroupId ?? null;
					if (!map.has(key)) map.set(key, []);

					map.get(key)!.push(item);
					return map;
				}, new Map<number | null, typeof data>()),
				([calculationGroupId, items]) => ({ calculationGroupId, items })
			);

			for (let i = 0; i < grouped.length; i++) {

				const material = grouped[i];

				const requestNo = this._nextRequestNo();
				const request = {
					...this._emptyForm(),
					id: 0,
					requestNo: requestNo,
					calculationGroupId: material.calculationGroupId ?? 0,
					purchaseRequestDetails: material.items
						.map(item => ({
							...this._emptyDetailRow(),
							productionPlanMaterialId: item.id ?? 0,
							productId: item.productId ?? 0,
							unitId: item.unitId ?? 0,
							requiredQty: item.requiredQty ?? 0,
							reservedQty: item.reservedQty ?? 0,
							requestedQty: item.shortageQty ?? 0
						}))
				};
				this.addNewTab({ title: requestNo, value: i, content: request });
			}


		} else {
			// this.detailRows.set([this._emptyDetailRow()]);
			const requestNo = this._nextRequestNo();
			const request = {
				...this._emptyForm(),
				id: 0,
				requestNo: requestNo,
				purchaseRequestDetails: [this._emptyDetailRow()]
			};
			this.addNewTab({ title: requestNo, value: 0, content: request });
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
