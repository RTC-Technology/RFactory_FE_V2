import { Component, computed, effect, inject, input, linkedSignal, OnInit, signal, untracked, viewChild } from '@angular/core';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { Table, TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { TextareaModule } from 'primeng/textarea';
import { ToastModule } from 'primeng/toast';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { I18nService } from '../../core/services/i18n.service';
import { PermissionAwarePage } from '../../core/auth/permission-aware-page';
import { PERMISSIONS } from '../../core/auth/permissions';
import { GoodsReceiptApiService, GoodsReceiptDetailApiService } from '../../core/services/goods-receipt-api.service';
import {
	GOODS_RECEIPT_STATUS_ENUM,
	GOODS_RECEIPT_STATUSES, GOODS_RECEIPT_TYPES, GoodsReceiptDetailDto, GoodsReceiptDto, GoodsReceiptRequest, GoodsReceiptQcPrefillDto,
	getGoodsReceiptStatusOf,

} from '../../domain/models/goods-receipt.model';
import { InspectionExecutionApiService } from '../../core/services/quality-api.service';
import { isApprovedForWarehouse } from '../../domain/models/quality.model';
import { HttpErrorResponse } from '@angular/common/http';
import { CommonModule, formatDate } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HasPermissionDirective } from '../../shared/directives/has-permission.directive';
import { finalize, forkJoin, Observable, throwError } from 'rxjs';
import { SplitterModule } from 'primeng/splitter';
import { SelectModule } from 'primeng/select';
import { SplitStateService } from '../../core/services/split-state.service';
import { ProductApiService, UnitApiService, UnitCategoryApiService, UnitConversionApiService, UnitConversionPartnerApiService } from '../../core/services/product-api.service';
import { CONVERSION_PARTNER_TYPE_ENUM, FORMULA_TYPE_ENUM, productStatusOf, UnitConversionDto, UnitConversionPartnerDto } from '../../domain/models/product.model';
import { PanelModule } from 'primeng/panel';
import { CardModule } from 'primeng/card';
import { WarehouseApiService, WarehouseLocationApiService } from '../../core/services/warehouse-api.service';
import { InputNumberModule } from 'primeng/inputnumber';
import { SupplierApiService } from '../../core/services/master-data-api.service';
import { PurchaseOrderDto } from '../../domain/models/purchase-order.model';
import { TabsModule } from 'primeng/tabs';
import { SystemSettingApiService } from '../../core/services/system-setting-api.service';
import { nextDatedCode } from '../../shared/utils/code-generator';

type EntityKind = 'goodsReceipt' | 'goodsReceiptDetail';

/** `<input type="datetime-local">` accepts nothing else — a space instead of the `T` and
 *  the browser silently blanks the field, which used to leave the date box empty. */
const DATETIME_LOCAL = "yyyy-MM-dd'T'HH:mm";

/**
 * One row of the product picker in the line grid. The dropdown lays these out as columns,
 * so the fields stay apart instead of being flattened into a single label — `filterBy`
 * then searches each of them, which is how typing a drawing number finds the product.
 * `label` is still what the closed select and the accessibility layer read.
 */
interface ProductOption {
	value: number;
	label: string;
	code: string;
	name: string;
	unit: string;
	drawingNo: string;
	statusLabel: string;
	statusSeverity: 'success' | 'danger' | undefined;
}


@Component({
	selector: 'app-goods-receipt',
	standalone: true,
	imports: [
		CommonModule, FormsModule,
		TableModule, SplitterModule, ButtonModule, DialogModule, ConfirmDialogModule, ToastModule,
		InputTextModule, TextareaModule, SelectModule, TagModule, ToggleSwitchModule,
		HasPermissionDirective, PanelModule, CardModule, InputNumberModule, TabsModule
	],
	providers: [MessageService, ConfirmationService],
	templateUrl: './goods-receipt.component.html',
	styleUrl: './goods-receipt.component.scss',
})
export class GoodsReceiptComponent extends PermissionAwarePage implements OnInit {
	readonly _purchaseOrderDtos = input<PurchaseOrderDto[] | null>([]);
	readonly purchaseOrderDtos = linkedSignal<PurchaseOrderDto[]>(() => this._purchaseOrderDtos() ?? [],);

	private readonly productApi = inject(ProductApiService);
	private readonly unitApi = inject(UnitApiService);
	private readonly unitCategoryApi = inject(UnitCategoryApiService);
	private readonly warehouseApi = inject(WarehouseApiService);
	private readonly locationApi = inject(WarehouseLocationApiService);
	private readonly supplierApi = inject(SupplierApiService);

	private readonly goodsReceiptApi = inject(GoodsReceiptApiService);
	private readonly goodsReceiptDetailApi = inject(GoodsReceiptDetailApiService);
	private readonly unitConversionApi = inject(UnitConversionApiService);
	private readonly unitConversionPartnerApi = inject(UnitConversionPartnerApiService);

	private readonly messages = inject(MessageService);
	private readonly confirm = inject(ConfirmationService);
	readonly i18n = inject(I18nService);
	readonly split = inject(SplitStateService);

	readonly loading = computed(() => this.goodsReceiptApi.loading() || this.goodsReceiptDetailApi.loading());
	statusOf = getGoodsReceiptStatusOf;

	/** Ordered the way the product screen's type picker will show them. */
	readonly types = computed(() =>
		[...this.goodsReceiptApi.items()].sort((a, b) =>
			(a.id ?? Number.MAX_SAFE_INTEGER) - (b.id ?? Number.MAX_SAFE_INTEGER)
			|| a.receiptNo.localeCompare(b.receiptNo)));


	// ─── Lookups ────────────────────────────────────────────────────────────────

	unitLabel(id?: number | null): string {
		const unit = this.unitApi.items().find(u => u.id === id);
		return unit ? `${unit.unitCode}` : '';
	}

	productLabel(id?: number | null): string {
		const product = this.productApi.items().find(p => p.id === id);
		return product ? `${product.productCode}\n${product.productName}` : '';
	}

	warehouseLabel(id?: number | null): string {
		const warehouse = this.warehouseApi.items().find(w => w.id === id);
		return warehouse ? `${warehouse.warehouseName}` : '';
	}

	locationLabel(id?: number | null): string {
		const location = this.locationApi.items().find(l => l.id === id);
		return location ? `${location.warehouseLocationName}` : '';
	}

	supplierLabel(id?: number | null): string {
		const supplier = this.supplierApi.items().find(s => s.id === id);
		return supplier ? `${supplier.supplierName}` : '';
	}

	typeLabel(value: number): string {
		const type = GOODS_RECEIPT_TYPES.find(s => s.value === value);
		return type ? this.i18n.t(type.labelKey) : '';
	}

	statusLabel(value?: number | null): string {
		const status = GOODS_RECEIPT_STATUSES.find(s => s.value === value);
		return status ? this.i18n.t(status.labelKey) : '';
	}

	productName(id?: number | null): string {
		if (id == null) return '';
		return this.productApi.items().find(p => p.id === id)?.productName ?? '';
	}

	// readonly unitOptions = computed(() => {
	readonly unitOptions = (supplierId: number | null | undefined) => {
		const categories = new Map(
			this.unitCategoryApi.items().map(c => [c.id, `${c.unitCategoryCode} · ${c.unitCategoryName}`]),
		);
		const groups = new Map<number | string, { label: string; items: { label: string; value: number, isSuppier: boolean }[] }>();

		const unitConversions = this.unitConversionPartnerApi.items()
			.filter(x => x.partnerType === CONVERSION_PARTNER_TYPE_ENUM.SUPPLIER && x.partnerId == supplierId && x.isActive);

		for (const unit of this.unitApi.items()) {
			if (!unit.isActive) continue;
			const catId = unit.unitCategoryId ?? 'uncategorized';
			if (!groups.has(catId)) {
				const catLabel = unit.unitCategoryId != null
					? (categories.get(unit.unitCategoryId) ?? `#${unit.unitCategoryId}`)
					: '—';
				groups.set(catId, { label: catLabel, items: [] });
			}
			groups.get(catId)!.items.push({
				label: `${unit.unitCode}`,
				value: unit.id,
				isSuppier: unitConversions.some(x => x.fromUnitId == unit.id)
			});
		}

		return Array.from(groups.values());
	};

	/**
	 * Feeds the per-row picker in the detail grid, which renders them as a small table.
	 * The unit is resolved through a map rather than `unitLabel`: that helper scans the unit
	 * list per call, and the picker asks for it once per product on every recompute.
	 */
	readonly productOptions = computed<ProductOption[]>(() => {
		const units = new Map(this.unitApi.items().map(u => [u.id, u.symbol || u.unitCode]));

		return this.productApi.items().map(p => {
			const status = productStatusOf(p.status);
			return {
				value: p.id,
				label: `${p.productCode}`,
				code: p.productCode,
				name: p.productName,
				unit: (p.defaultUnitId != null ? units.get(p.defaultUnitId) : '') ?? '',
				drawingNo: p.drawingNo ?? '',
				statusLabel: status ? this.i18n.t(status.labelKey) : '',
				statusSeverity: status?.severity,
			};
		});
	});

	readonly typeOptions = computed(() =>
		GOODS_RECEIPT_TYPES.map(s => ({ label: this.i18n.t(s.labelKey), value: s.value })));

	readonly statusOptions = computed(() =>
		GOODS_RECEIPT_STATUSES.map(s => ({ label: this.i18n.t(s.labelKey), value: s.value })));

	readonly warehouseOptions = computed(() =>
		this.warehouseApi.items()
			.filter(w => w.isActive)
			.map(w => ({ label: `${w.warehouseName}`, value: w.id })));

	// readonly locationOptions = computed(() =>
	//   this.locationApi.items()
	//     .filter(l => l.isActive)
	//     .map(l => ({ label: `${l.warehouseLocationCode} · ${l.warehouseLocationName}`, value: l.id })));

	// readonly locationOptions = (warehouseId: number | null) =>
	//   this.locationApi.items()
	//     .filter(s => s.isActive && s.warehouseId === warehouseId)
	//     .map(l => ({ label: `${l.warehouseLocationCode} · ${l.warehouseLocationName}`, value: l.id }));

	readonly locationOptions = (warehouseId: number | null) => {
		const locations = this.locationApi.items()
			.filter(x => x.isActive && x.warehouseId === warehouseId);

		const groups = new Map<string, {
			label: string;
			items: { label: string; value: number }[];
		}>();

		for (const location of locations) {
			const zoneCode = location.warehouseZoneCode ?? '';
			const zoneName = location.warehouseZoneName ?? '';

			if (!groups.has(zoneCode)) {
				groups.set(zoneCode, {
					label: `${zoneCode} · ${zoneName}`,
					items: []
				});
			}

			groups.get(zoneCode)!.items.push({
				// label: `${location.warehouseLocationCode} · ${location.warehouseLocationName}`,
				label: `${location.warehouseLocationName}`,
				value: location.id
			});
		}

		return Array.from(groups.values());
	};

	readonly supplierOptions = computed(() =>
		this.supplierApi.items()
			.map(s => ({ label: `${s.supplierName}`, value: s.id })));

	// ─── Selection ──────────────────────────────────────────────────────────────

	readonly selectedReceipt = signal<GoodsReceiptDto | null>(null);
	readonly selectedDetail = signal<GoodsReceiptDetailDto | null>(null);

	/** Type filter above the product list — the first thing an operator reaches for. */
	readonly typeFilter = signal<string | null>(null);


	readonly receipt = computed(() => {
		const typeId = this.typeFilter();
		const all = this.goodsReceiptApi.items();
		return typeId === null ? all : all.filter(p => p.receiptNo === typeId);
	});

	readonly receiptDetail = computed(() => {
		const receiptId = this.selectedReceipt()?.id;
		if (receiptId == null) return [];
		return this.goodsReceiptDetailApi.items().filter(b => b.goodsReceiptId === receiptId);
	});

	/** Receipts the backend holds with no id. No panel here can reach them. */
	readonly unassignedReceipts = computed(() =>
		this.goodsReceiptApi.items().filter(b => b.id == null).length);

	constructor() {
		// The toolbar still gates through `*appHasPermission`: its `<ng-template>` already
		// binds a `canAdd` context variable meaning "a row can be added right now", which
		// would shadow the inherited signal of the same name.
		super(PERMISSIONS.goodsReceipt);

		effect(() => {
			const receipt = this.receipt();
			untracked(() => this.selectedReceipt.set(this._reconcile(this.selectedReceipt(), receipt)));
		});

		effect(() => {
			const details = this.receiptDetail();
			untracked(() => this.selectedDetail.set(this._reconcile(this.selectedDetail(), details)));
		});
	}

	ngOnInit(): void {
		this.reload();
		// Cổng KTCL chỉ là gợi ý trên màn hình này — việc chặn vẫn do máy chủ quyết định.
		this.loadQcGateSettings();
	}

	reload(): void {
		// Products and units are not just labels here — the detail grid's row pickers are
		// driven from them, so an empty list would leave every line unfillable.
		forkJoin({
			receipt: this.goodsReceiptApi.load(),
			details: this.goodsReceiptDetailApi.load(),
			products: this.productApi.load(),
			units: this.unitApi.load(),
			unitCategories: this.unitCategoryApi.load(),
			unitConversions: this.unitConversionApi.load(),
			unitConversionPartners: this.unitConversionPartnerApi.load(),
			warehouse: this.warehouseApi.load(),
			location: this.locationApi.load(),
			supplier: this.supplierApi.load(),
		}).subscribe({
			error: (err: HttpErrorResponse) => this._fail(this.i18n.t('product.err.load'), err),
		});
	}

	// ─── Global filter ──────────────────────────────────────────────────────────

	private readonly receiptTable = viewChild<Table>('receiptTable');
	private readonly detailTable = viewChild<Table>('detailtTable');

	readonly filterFields: Record<EntityKind, string[]> = {
		goodsReceipt: ['receiptNo'],
		goodsReceiptDetail: [],
	};

	applyFilter(kind: EntityKind, value: string): void {
		const table = { goodsReceipt: this.receiptTable(), goodsReceiptDetail: this.detailTable() }[kind];
		table?.filterGlobal(value, 'contains');
	}

	onFiltered(kind: EntityKind, rows: unknown[] | null | undefined): void {
		const visible = (rows ?? []) as { id: number }[];
		if (kind === 'goodsReceipt') {
			this.selectedReceipt.set(this._reconcile(this.selectedReceipt(), visible as GoodsReceiptDto[]));
		} else if (kind === 'goodsReceiptDetail') {
			this.selectedDetail.set(this._reconcile(this.selectedDetail(), visible as GoodsReceiptDetailDto[]));
		}
	}

	selectReceipt(receipt: GoodsReceiptDto): void {
		if (this.selectedReceipt()?.id === receipt.id) return;
		this.selectedReceipt.set(receipt);
	}

	selectDetail(detail: GoodsReceiptDetailDto): void {
		this.selectedDetail.set(detail);
	}


	// ─── Dialog ─────────────────────────────────────────────────────────────────

	readonly dialogOpen = signal(false);
	readonly editingId = signal<number | null>(null);
	readonly saving = signal(false);
	readonly formError = signal('');
	form = this._emptyForm();

	/**
	 * Working copy of the receipt's lines while the dialog is open. Editing happens in the
	 * grid itself, so these must be clones — binding straight to `goodsReceiptDetailApi.items()`
	 * would rewrite the service's cache before anything reached the server, and cancelling
	 * would leave the page showing edits that were never saved.
	 *
	 * Lines the operator adds get a negative id so the grid can key them apart; `_saveReceipt`
	 * sends those as 0, which the backend reads as "new".
	 */
	readonly detailRows = signal<GoodsReceiptDetailDto[]>([]);
	private _tempDetailId = 0;

	tabs: { title: string; value: number; content: GoodsReceiptDto }[] = [];

	addNewTab(tab: { title: string; value: number; content: GoodsReceiptDto }): void {
		this.tabs.push(tab);
	}

	readonly dialogTitle = computed(() =>
		this.i18n.t(this.editingId() ? 'plant.dialog.edit' : 'plant.dialog.add', {
			entity: this.i18n.t('goodsReceipt.lower'),
		}));

	/**
	 * Running total of the lines — the number the operator checks against the delivery note.
	 * A method rather than a `computed`: the grid edits row objects in place so the array
	 * identity never changes, and rebuilding it on every keystroke would re-render the rows
	 * and pull focus out of the cell being typed into.
	 */
	detailTotal(tab: { content: GoodsReceiptDto }): number {
		return tab.content.goodsReceiptDetails.reduce((sum, row) => sum + (row.receivedQty ?? 0) * (row.unitPrice ?? 0), 0);
	}

	openCreate(): void {
		this.editingId.set(null);
		this.formError.set('');
		this.tabs = [];
		this._receiptNos = [];
		this._handlePurchaseOrder();
		this.dialogOpen.set(true);
	}

	openEdit(): void {
		const row = this.selectedReceipt();
		if (!row) return;
		this.editingId.set(row.id);
		this.formError.set('');
		this.tabs = [];

		const receipt: GoodsReceiptDto = {
			id: row.id,
			receiptNo: row.receiptNo ?? '',
			warehouseId: row.warehouseId ?? 0,
			supplierId: row.supplierId ?? null,
			referenceType: row.referenceType?.trim() ?? '',
			referenceId: row.referenceId ?? null,
			receiptDate: this._toLocalInput(row.receiptDate),
			remark: row.remark?.trim() || '',
			receiptType: row.receiptType ?? 1,
			status: row.status ?? 1,
			// Carried untouched: the backend maps the whole payload onto the entity, so leaving
			// these out of the PUT would blank the approval and posting trail.
			approvedBy: row.approvedBy ?? null,
			approvedDate: row.approvedDate ?? null,
			postedBy: row.postedBy ?? null,
			postedDate: row.postedDate ?? null,
			goodsReceiptDetails: this.goodsReceiptDetailApi.items()
				.filter(d => d.goodsReceiptId === row.id)
				.map(d => ({ ...d })),
		};
		this.addNewTab({ title: row.receiptNo, value: 0, content: receipt });

		this.dialogOpen.set(true);
	}

	// ─── Detail grid ────────────────────────────────────────────────────────────

	addDetailRow(tab: { content: GoodsReceiptDto }): void {
		tab.content.goodsReceiptDetails = [...tab.content.goodsReceiptDetails, this._emptyDetailRow()];
	}
	/**
	 * Phiếu nhập kho thành phẩm luôn tham chiếu Lệnh sản xuất — cổng KTCL đọc `ReferenceId` theo
	 * đúng nghĩa đó — nên khoá sẵn `ReferenceType` khi chọn loại phiếu thay vì để người dùng gõ tay
	 * một giá trị mà máy chủ sẽ bỏ qua (`_saveReceipt` cũng chuẩn hoá lại lần nữa).
	 * Không xoá giá trị khi đổi sang loại phiếu khác: phiếu mua hàng có thể đang sửa tham chiếu sẵn.
	 */
	onReceiptTypeChange(receiptType: number | null | undefined): void {
		this.form.receiptType = receiptType ?? 1;
		if (this.form.receiptType === 2) this.form.referenceType = 'ProductionOrder';
	}

	removeDetailRow(tab: { content: GoodsReceiptDto }, row: GoodsReceiptDetailDto): void {
		// No bookkeeping for lines the server already stores: the save sends the whole set and
		// the backend deletes whatever is missing from it.
		tab.content.goodsReceiptDetails = tab.content.goodsReceiptDetails.filter(r => r !== row);
	}

	/** Picking a product pulls in its default unit; the operator can still override it. */
	onDetailProductChange(row: GoodsReceiptDetailDto, productId: number | null): void {
		row.productId = productId ?? 0;
		const product = this.productApi.items().find(p => p.id === productId);
		// row.defaultUnitId = product?.defaultUnitId ?? row.defaultUnitId;
		row.unitId = product?.defaultUnitId ?? row.unitId;
		this.onUnitChange(row);
	}

	// onDetailUnitChange(row: GoodsReceiptDetailDto, unitId: number | null): void {
	// 	row.unitId = unitId ?? 0;
	// 	this.onUnitChange(row);
	// }

	/**
	 * Received quantity is a mirror of the ordered one, never a second number: the grid no longer
	 * offers it for editing because the gate and the stock ledger both read `quantity`.
	 */
	onDetailQuantityChange(row: GoodsReceiptDetailDto, _quantity: number | null): void {
		this.onUnitChange(row);
		row.receivedQty = row.quantity;
	}

	/** Quy đổi ngược khi nhập trực tiếp `quantity` (theo `unitId` -> `defaultUnitId`). */
	onConvertedQuantityChange(row: GoodsReceiptDetailDto, quantity: number | null): void {
		const nextQty = quantity ?? 0;
		row.quantity = nextQty;
		row.receivedQty = nextQty;
		row.defaultQuantity = this._resolveConvertedQuantity(
			row,
			row.unitId ?? 0,
			row.defaultUnitId,
			nextQty,
		) ?? 0;
	}

	onUnitChange(row: GoodsReceiptDetailDto, defaultUnitId?: number | null): void {
		// defaultUnitId = ĐVT NCC (fromUnit), unitId = ĐVT sau khi quy đổi (toUnit)
		if (defaultUnitId !== undefined) row.defaultUnitId = defaultUnitId ?? 0;

		const defaultQty = row.defaultQuantity ?? 0;
		const converted = this._resolveConvertedQuantity(
			row,
			row.defaultUnitId,
			row.unitId ?? 0,
			defaultQty,
		);

		row.quantity = converted ?? 0;
		row.receivedQty = !row.receivedQty ? row.quantity : row.receivedQty;
	}

	private _resolveConvertedQuantity(
		row: GoodsReceiptDetailDto,
		fromUnitId: number,
		toUnitId: number,
		quantity: number,
	): number | null {
		if (!fromUnitId || !toUnitId || fromUnitId == toUnitId) {
			return quantity;
		}

		// 1. Ưu tiên bảng quy đổi theo nhà cung cấp (UnitConversionPartnerDto):
		//    lọc theo supplier, isActive, effectiveFrom/effectiveTo (theo ngày so với receiptDate),
		//    ưu tiên isDefault, khớp đúng product trước rồi mới tới quy đổi chung (productId == null).
		const receipt = this.tabs.find(t => t.content.goodsReceiptDetails.some(d => d === row))?.content;
		const supplierId = receipt?.supplierId;
		if (supplierId) {
			const parsedRef = receipt?.receiptDate ? new Date(receipt.receiptDate) : new Date();
			const refDate = isNaN(parsedRef.getTime()) ? new Date() : parsedRef;

			const partnerRules = this.unitConversionPartnerApi.items()
				.filter(x =>
					x.partnerType === CONVERSION_PARTNER_TYPE_ENUM.SUPPLIER
					&& x.partnerId == supplierId
					&& this._isPartnerRuleEffective(x, refDate),
				)
				.sort((a, b) => Number(!!b.isDefault) - Number(!!a.isDefault));

			if (row.productId) {
				const productQty = this._convertQuantity(
					partnerRules.filter(x => x.productId == row.productId),
					fromUnitId,
					toUnitId,
					quantity,
				);
				if (productQty !== null) return productQty;
			}

			const generalPartnerQty = this._convertQuantity(
				partnerRules.filter(x => x.productId == null),
				fromUnitId,
				toUnitId,
				quantity,
			);
			if (generalPartnerQty !== null) return generalPartnerQty;
		}

		// 2. Fallback sang bảng quy đổi chung (UnitConversionDto, chỉ lấy bản ghi isActive).
		const activeConversions = this.unitConversionApi.items().filter(x => x.isActive);
		return this._convertQuantity(activeConversions, fromUnitId, toUnitId, quantity);
	}

	private _convertQuantity(
		conversions: ReadonlyArray<Pick<UnitConversionDto, 'fromUnitId' | 'toUnitId' | 'formulaType' | 'multiplyValue' | 'divideValue' | 'factor'>>,
		fromUnitId: number,
		toUnitId: number,
		quantity: number,
	): number | null {
		// Chiều thuận: fromUnit (ĐVT NCC) -> toUnit (ĐVT sau quy đổi)
		const forward = conversions.find(x => x.fromUnitId == fromUnitId && x.toUnitId == toUnitId);
		if (forward) {
			const value = forward.formulaType === FORMULA_TYPE_ENUM.DIVIDE
				? (forward.divideValue ?? forward.factor ?? 0)
				: (forward.multiplyValue ?? forward.factor ?? 0);
			if (forward.formulaType === FORMULA_TYPE_ENUM.MULTIPLY) return quantity * value;
			return value ? quantity / value : 0;
		}

		// Chiều nghịch: toUnit -> fromUnit (đảo ngược phép tính)
		const reverse = conversions.find(x => x.fromUnitId == toUnitId && x.toUnitId == fromUnitId);
		if (reverse) {
			const value = reverse.formulaType === FORMULA_TYPE_ENUM.DIVIDE
				? (reverse.divideValue ?? reverse.factor ?? 0)
				: (reverse.multiplyValue ?? reverse.factor ?? 0);
			if (reverse.formulaType === FORMULA_TYPE_ENUM.MULTIPLY) return value ? quantity / value : 0;
			return quantity * value;
		}

		return null;
	}

	private _isPartnerRuleEffective(rule: UnitConversionPartnerDto, refDate: Date): boolean {
		if (!rule.isActive) return false;
		const refDay = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate()).getTime();
		if (rule.effectiveFrom) {
			const from = new Date(rule.effectiveFrom);
			if (!isNaN(from.getTime())) {
				const fromDay = new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime();
				if (refDay < fromDay) return false;
			}
		}
		if (rule.effectiveTo) {
			const to = new Date(rule.effectiveTo);
			if (!isNaN(to.getTime())) {
				const toDay = new Date(to.getFullYear(), to.getMonth(), to.getDate()).getTime();
				if (refDay > toDay) return false;
			}
		}
		return true;
	}

	save(): void {
		for (let i = 0; i < this.tabs.length; i++) {
			const tab = this.tabs[i];

			const error = this._validate(tab) || this._validateDetails(tab);
			if (error) {
				this.formError.set(error);
				return;
			}
		}

		this.saving.set(true);
		this.formError.set('');

		const id = this.editingId();

		// One call carrying the header and every line: the backend writes them in a single
		// transaction, so a rejected line cannot leave a receipt behind.
		forkJoin(this.tabs.map(tab => this._saveReceipt(id, tab))).subscribe({
			next: () => {
				this.saving.set(false);
				this.dialogOpen.set(false);
				this.reload();
				this._ok(this.i18n.t(id ? 'plant.ok.updated' : 'plant.ok.created', {
					entity: this.i18n.t('goodsReceipt.lower'),
				}));
				this.tabs = [];
				this.purchaseOrderDtos.set([]);
			},
			error: (err: HttpErrorResponse) => {
				this.saving.set(false);
				this.formError.set(err.error?.message
					|| this.i18n.t('plant.err.saveFailed', { entity: this.i18n.t('goodsReceipt.lower') }));
			},
		});
	}


	askDelete(): void {
		const row = this.selectedReceipt();
		if (!row) return;

		this.confirm.confirm({
			header: this.i18n.t('plant.confirm.title', { entity: this.i18n.t('goodsReceipt.lower') }),
			message: `${this.i18n.t('plant.confirm.message', { label: row.receiptNo })} ${this.i18n.t('common.notUndoable')}`,
			acceptLabel: this.i18n.t('common.delete'),
			rejectLabel: this.i18n.t('common.cancel'),
			acceptButtonStyleClass: 'p-button-danger',
			rejectButtonStyleClass: 'p-button-text',
			// The backend owns the "still used by products" rule and returns its own message.
			accept: () => this.goodsReceiptApi.remove(row.id).subscribe({
				next: () => { this.reload(); this._ok(this.i18n.t('plant.ok.deleted', { label: row.receiptNo })); },
				error: (err: HttpErrorResponse) =>
					this._fail(this.i18n.t('plant.err.deleteFailed', { entity: this.i18n.t('goodsReceipt.lower') }), err),
			}),
		});
	}

	askApprove(isApprove: boolean): void {
		const row = this.selectedReceipt();
		if (!row || this.saving()) return;

		const entity = this.i18n.t('goodsReceipt.lower');
		const cfg = isApprove
			? {
				header: 'plant.confirm.approve.title',
				message: 'plant.confirm.approve.message',
				acceptLabel: 'common.approve',
				acceptClass: 'p-button-success',
				okMessage: 'plant.ok.approved',
			}
			: {
				header: 'plant.confirm.unapprove.title',
				message: 'plant.confirm.unapprove.message',
				acceptLabel: 'common.unapprove',
				acceptClass: 'p-button-danger',
				okMessage: 'plant.ok.unapproved',
			};

		this.confirm.confirm({
			header: this.i18n.t(cfg.header, { entity }),
			message: this.i18n.t(cfg.message, { label: row.receiptNo }),
			acceptLabel: this.i18n.t(cfg.acceptLabel),
			rejectLabel: this.i18n.t('common.cancel'),
			acceptButtonStyleClass: cfg.acceptClass,
			rejectButtonStyleClass: 'p-button-text',
			accept: () => {
				this.saving.set(true);
				this._approveReceipt(row, isApprove)
					.pipe(finalize(() => this.saving.set(false)))
					.subscribe({
						next: () => {
							this.dialogOpen.set(false);
							this.reload();
							this._ok(this.i18n.t(cfg.okMessage, { label: row.receiptNo }));
						},
						error: (err: HttpErrorResponse) =>
							this._fail(this.i18n.t('plant.err.saveFailed', { entity }), err),
					});
			},
		});
	}

	// ─── Lập phiếu nhập kho thành phẩm từ KTCL (Guide #8) ───────────────────────

	private readonly inspectionExecutionApi = inject(InspectionExecutionApiService);
	private readonly systemSettingApi = inject(SystemSettingApiService);

	readonly qcDialogOpen = signal(false);
	readonly qcExecutionId = signal<number | null>(null);
	readonly qcPrefill = signal<GoodsReceiptQcPrefillDto | null>(null);
	readonly qcLoading = signal(false);
	readonly qcError = signal('');

	/**
	 * Cổng KTCL trước nhập kho đang bật? Màn hình chỉ dùng cờ này để nhắc trước và mở luồng
	 * "Tạo phiếu từ KTCL"; chặn hay không vẫn do `QcWarehouseGateService` quyết định ở máy chủ.
	 */
	readonly qcGateRequired = signal(false);

	/**
	 * `GET api/settings/qc-warehouse/active` là bản đọc không cần quyền `settings.view`, nên
	 * người lập phiếu nhập kho biết được cổng đang bật mà không phải là người quản trị thiết lập.
	 */
	loadQcGateSettings(): void {
		this.systemSettingApi.getActiveQcWarehouseSettings().subscribe({
			next: settings => this.qcGateRequired.set(!!settings?.requireBeforeWarehouseReceipt),
			// Fail-open: một lần đọc thiết lập lỗi chỉ làm mất phần nhắc nhở, không được chặn
			// người dùng — máy chủ vẫn kiểm tra lại khi lưu phiếu.
			error: () => this.qcGateRequired.set(false),
		});
	}

	/**
	 * Cổng chỉ đứng trước phiếu nhập kho thành phẩm (loại 2), nên chỉ nhắc khi người dùng đang
	 * lập đúng loại phiếu đó.
	 */
	showQcGateHint(): boolean {
		return this.qcGateRequired() && this.form.receiptType === 2;
	}

	/**
	 * Chỉ phiếu kiểm tra đã kết luận "Đồng ý nhập kho" mới lập được phiếu nhập thành phẩm,
	 * nên danh sách chọn lọc sẵn — backend vẫn là nơi quyết định cuối cùng qua
	 * `canCreateReceipt` trong dữ liệu gợi ý.
	 */
	readonly qcExecutionOptions = computed(() => {
		const products = new Map(this.productApi.items().map(p => [p.id, `${p.productCode} · ${p.productName}`]));

		return this.inspectionExecutionApi.items()
			// Cùng quy tắc với backend: cờ rõ ràng thắng, còn phiếu Đạt / Đạt một phần mà chưa
			// kết luận thì mặc định được phép nhập kho.
			.filter(e => isApprovedForWarehouse(e))
			.map(e => ({
				value: e.id,
				label: `${e.executionNo}${products.has(e.productId) ? ` · ${products.get(e.productId)}` : ''}`,
			}));
	});

	openQcDialog(): void {
		this.qcDialogOpen.set(true);
		this.qcExecutionId.set(null);
		this.qcPrefill.set(null);
		this.qcError.set('');

		// Danh sách phiếu kiểm tra thường chưa được tải trên màn hình này.
		if (this.inspectionExecutionApi.items().length === 0) {
			this.inspectionExecutionApi.load().subscribe({
				error: (err: HttpErrorResponse) => this._fail(this.i18n.t('goodsReceipt.qc.errLoad'), err),
			});
		}
	}

	onQcExecutionChange(executionId: number | null): void {
		this.qcExecutionId.set(executionId);
		this.qcPrefill.set(null);
		this.qcError.set('');

		if (executionId == null) return;

		this.qcLoading.set(true);
		this.goodsReceiptApi.buildFromQc(executionId).subscribe({
			next: prefill => {
				this.qcLoading.set(false);
				this.qcPrefill.set(prefill);
			},
			error: (err: HttpErrorResponse) => {
				this.qcLoading.set(false);
				this.qcError.set(err.error?.message || this.i18n.t('goodsReceipt.qc.errLoad'));
			},
		});
	}

	/**
	 * Đổ dữ liệu gợi ý vào form tạo phiếu. Đây vẫn chỉ là bản nháp — phiếu chỉ được ghi
	 * khi người dùng bấm Lưu, nên có thể sửa kho, vị trí, số lô trước khi lưu.
	 */
	applyQcPrefill(): void {
		const prefill = this.qcPrefill();
		if (!prefill?.canCreateReceipt) return;

		// `ReferenceId` của phiếu nhập kho thành phẩm là Lệnh sản xuất, KHÔNG phải phiếu kiểm
		// tra: `QcWarehouseGateService` đọc chính trường này để đối chiếu Trạng thái KTCL và để
		// cộng số lượng đã nhập trước đó. Ghi id phiếu kiểm tra vào đây sẽ làm cổng báo
		// "Không tìm thấy Lệnh sản xuất" và vô hiệu hoá phần giảm trừ số lượng.
		const productionOrderId = prefill.productionOrderId ?? null;
		if (!productionOrderId) {
			this.qcError.set(this.i18n.t('goodsReceipt.qc.errNoProductionOrder'));
			return;
		}

		this.editingId.set(null);
		this.formError.set('');
		this.form = {
			...this._emptyForm(),
			receiptNo: this._nextReceiptNo(),
			// 2 = Nhập kho thành phẩm; phiếu sinh ra từ phiếu kiểm tra chất lượng.
			receiptType: 2,
			referenceType: 'ProductionOrder',
			referenceId: productionOrderId,
			remark: prefill.remark?.trim()
				|| (prefill.executionNo ? `${this.i18n.t('goodsReceipt.qc.reference')}: ${prefill.executionNo}` : ''),
		};

		const row = this._emptyDetailRow();
		row.productId = prefill.productId;
		row.unitId = prefill.unitId ?? 0;
		row.defaultUnitId = this.productApi.items().find(p => p.id === prefill.productId)?.defaultUnitId ?? row.unitId;
		row.lotNo = prefill.lotNo ?? '';
		// Số lượng còn được nhập = Đã kiểm tra đạt - Đã nhập trước đó.
		row.quantity = prefill.remainingQuantity > 0 ? prefill.remainingQuantity : prefill.quantity;
		row.receivedQty = row.quantity;
		this.onUnitChange(row);

		this.detailRows.set([row]);
		this.qcDialogOpen.set(false);
		this.dialogOpen.set(true);
	}

	// ─── Internals ──────────────────────────────────────────────────────────────

	private _emptyForm() {
		return {
			receiptNo: '',
			warehouseId: 0,
			supplierId: null as number | null,
			referenceType: '',
			referenceId: null as number | null,
			receiptDate: formatDate(new Date(), DATETIME_LOCAL, 'en-US'),
			remark: '',
			receiptType: 1,
			status: 1,
			approvedBy: null as number | null,
			approvedDate: null as string | null,
			postedBy: null as number | null,
			postedDate: null as string | null,
		};
	}

	private _emptyDetailRow(): GoodsReceiptDetailDto {
		return {
			id: --this._tempDetailId,
			goodsReceiptId: this.editingId() ?? 0,
			productId: 0,
			unitId: 0,
			locationId: null,
			lotNo: '',
			serialNo: '',
			quantity: 0,
			receivedQty: 0,
			unitPrice: 0,
			remark: '',
			receiptDate: null,
			expireDate: null,
			defaultUnitId: 0,
			defaultQuantity: 0,
		};
	}

	/** The backend sends an ISO string with seconds and an offset; the input wants neither. */
	private _toLocalInput(value: string | null | undefined): string {
		if (!value) return '';
		const date = new Date(value);
		return isNaN(date.getTime()) ? '' : formatDate(date, DATETIME_LOCAL, 'en-US');
	}

	private _receiptNos: string[] = [];
	private _nextReceiptNo(): string {
		const receiptNo = nextDatedCode('GD', [
			...this.receipt().map(r => r.receiptNo),
			...this._receiptNos,
		]);
		this._receiptNos.push(receiptNo);
		return receiptNo;
	}

	private _handlePurchaseOrder(): void {
		const data = this.purchaseOrderDtos() ?? [];
		if (data.length) {
			const grouped = Array.from(
				data.reduce((map, item) => {
					const key = item.supplierId ?? null;
					let list = map.get(key);
					if (!list) {
						list = [];
						map.set(key, list);
					}
					list.push(item);
					return map;
				}, new Map<number | null, PurchaseOrderDto[]>()),
				([supplierId, orders]) => ({ supplierId, orders }),
			);

			for (let i = 0; i < grouped.length; i++) {
				const group = grouped[i];
				const receiptNo = this._nextReceiptNo();
				const details: GoodsReceiptDetailDto[] = group.orders
					.flatMap(order => order.purchaseOrderDetails ?? [])
					.map(d => ({
						...this._emptyDetailRow(),
						productId: d.productId ?? 0,
						defaultUnitId: d.unitId ?? 0,
						defaultQuantity: d.quantity ?? 0,

						unitId: d.unitId ?? 0,
						quantity: d.quantity ?? 0,
						receivedQty: d.receivedQuantity ?? 0,

						unitPrice: d.unitPrice ?? 0,
						purchaseOrderDetailId: d.id ?? null,
					}));

				const receipt = {
					...this._emptyForm(),
					id: 0,
					receiptNo,
					supplierId: group.supplierId,
					goodsReceiptDetails: details.length ? details : [this._emptyDetailRow()],
				};
				this.addNewTab({ title: receiptNo, value: i, content: receipt });
			}
		} else {
			const receiptNo = this._nextReceiptNo();
			const receipt = {
				...this._emptyForm(),
				id: 0,
				receiptNo,
				goodsReceiptDetails: [this._emptyDetailRow()],
			};
			this.addNewTab({ title: receiptNo, value: 0, content: receipt });
		}
	}


	private _validate(tab: { content: GoodsReceiptDto }): string {
		const content = tab.content;
		const receiptNo = content.receiptNo.trim();

		if (!receiptNo) {
			return this.i18n.t('goodsReceipt.err.receiptNoRequired');
		}

		if (!content.receiptDate) {
			return this.i18n.t('goodsReceipt.err.receiptDateRequired');
		}

		if (!content.receiptType) {
			return this.i18n.t('goodsReceipt.err.receiptTypeRequired');
		}

		if (!content.warehouseId) {
			return this.i18n.t('goodsReceipt.err.warehouseRequired');
		}

		// ReceiptNo is unique across the entire goods receipt list.
		const clash = this.goodsReceiptApi.items().find(
			receipt =>
				receipt.receiptNo.toLowerCase() === receiptNo.toLowerCase() &&
				receipt.id !== this.editingId(),
		);

		return clash
			? this.i18n.t('goodsReceipt.err.receiptNoTaken', { receiptNo })
			: '';
	}

	/** Reports the first bad line by its position — the operator reads the grid by row, not by id. */
	private _validateDetails(tab: { content: GoodsReceiptDto }): string {
		const rows = tab.content.goodsReceiptDetails;
		if (rows.length === 0) return this.i18n.t('goodsReceiptDetail.err.linesRequired');

		for (let i = 0; i < rows.length; i++) {
			const row = rows[i];
			const line = i + 1;

			if (!row.productId) return this.i18n.t('goodsReceiptDetail.err.productRequired', { line });
			if (!row.locationId) return this.i18n.t('goodsReceiptDetail.err.locationRequired', { line });
			if (!row.serialNo) return this.i18n.t('goodsReceiptDetail.err.serialNoRequired', { line });
			if (!row.defaultUnitId) return this.i18n.t('goodsReceiptDetail.err.unitRequired', { line });
			if (!(row.defaultQuantity > 0)) return this.i18n.t('goodsReceiptDetail.err.quantityRequired', { line });
			if (row.receivedQty == null || row.receivedQty < 0) {
				return this.i18n.t('goodsReceiptDetail.err.receivedQtyInvalid', { line });
			}
			// if (!row.expireDate) return this.i18n.t('goodsReceiptDetail.err.expireDateRequired', { line });
		}

		return '';
	}

	private _saveReceipt(id: number | null, tab: { content: GoodsReceiptDto }): Observable<GoodsReceiptDto> {
		const content = tab.content;
		const body: GoodsReceiptRequest = {
			receiptNo: content.receiptNo.trim(),
			warehouseId: content.warehouseId,
			supplierId: content.supplierId,
			// referenceType: content.referenceType?.trim() || null,
			referenceType: content.receiptType === 2 && !this._keepsLegacyReference(id)
				? 'ProductionOrder'
				: this.form.referenceType?.trim() || null,
			referenceId: content.referenceId,
			receiptDate: content.receiptDate,
			remark: content.remark?.trim() || null,
			approvedBy: content.approvedBy,
			approvedDate: content.approvedDate,
			postedBy: content.postedBy,
			postedDate: content.postedDate,
			receiptType: content.receiptType ?? 1,
			status: content.status ?? 1,
			// The whole line set every time: the backend replaces what it holds, which is how a
			// line the operator removed from the grid gets deleted.
			goodsReceiptDetails: content.goodsReceiptDetails.map(row => ({
				// Drafts carry a negative id so the grid can key them; the server reads 0 as "new".
				id: row.id > 0 ? row.id : 0,
				goodsReceiptId: row.goodsReceiptId ?? 0,
				productId: row.productId,
				unitId: row.unitId ?? 0,
				locationId: row.locationId ?? null,
				lotNo: row.lotNo?.trim() || null,
				serialNo: row.serialNo?.trim() || null,
				quantity: row.quantity,
				receivedQty: row.receivedQty,
				unitPrice: row.unitPrice ?? null,
				remark: row.remark?.trim() || null,
				receiptDate: row.receiptDate,
				expireDate: row.expireDate ? formatDate(row.expireDate, DATETIME_LOCAL, 'en-US') : null,
				defaultUnitId: row.defaultUnitId ?? null,
				defaultQuantity: row.defaultQuantity ?? null,
				purchaseOrderDetailId: row.purchaseOrderDetailId ?? null
			})),
		};
		return id ? this.goodsReceiptApi.update(id, body) : this.goodsReceiptApi.create(body);
	}

	private _approveReceipt(row: GoodsReceiptDto, isApprove: boolean): Observable<GoodsReceiptDto> {
		const { id, ...rest } = row;
		const body: GoodsReceiptRequest = {
			...rest,
			goodsReceiptDetails: [],
			status: isApprove ? GOODS_RECEIPT_STATUS_ENUM.APPROVED : GOODS_RECEIPT_STATUS_ENUM.CANCELLED,
			approvedDate: formatDate(new Date(), DATETIME_LOCAL, 'en-US'),
			approvedBy: parseInt(this.currentUser()?.id ?? '0'),
		};

		return this.goodsReceiptApi.approve(id, body);
	}

	private _keepsLegacyReference(id: number | null): boolean {
		return id != null && this.form.referenceType?.trim().toLowerCase() === 'inspectionexecution';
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
