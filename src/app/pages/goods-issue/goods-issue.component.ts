import { CommonModule, formatDate } from '@angular/common';
import { Component, computed, effect, inject, input, linkedSignal, OnInit, signal, untracked, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { PanelModule } from 'primeng/panel';
import { SelectModule } from 'primeng/select';
import { SplitterModule } from 'primeng/splitter';
import { Table, TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { TabsModule } from 'primeng/tabs';
import { TextareaModule } from 'primeng/textarea';
import { ToastModule } from 'primeng/toast';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { HasPermissionDirective } from '../../shared/directives/has-permission.directive';
import { ConfirmationService, MessageService, SelectItem, SelectItemGroup } from 'primeng/api';
import { PermissionAwarePage } from '../../core/auth/permission-aware-page';
import { ProductApiService, UnitApiService, UnitCategoryApiService, UnitConversionApiService, UnitConversionPartnerApiService } from '../../core/services/product-api.service';
import { WarehouseApiService, WarehouseLocationApiService } from '../../core/services/warehouse-api.service';
import { CustomerApiService, FactoryApiService, SupplierApiService } from '../../core/services/master-data-api.service';
import { EmployeeApiService } from '../../core/services/employee-api.service';
import { ProductionPlanApiService, ProductionPlanCalculationApiService } from '../../core/services/production-api.service';
import { ProductionOrderApiService } from '../../core/services/production-order-api.service';
import { GoodsIssueApiService, GoodsIssueDetailApiService } from '../../core/services/goods-issue-api.service';
import { I18nService } from '../../core/services/i18n.service';
import { SplitStateService } from '../../core/services/split-state.service';
import { getGoodsIssueIssueTypeOf, getGoodsIssueStatusOf, GOODS_ISSUE_STATUS_ENUM, GOODS_ISSUE_STATUSES, GOODS_ISSUE_TYPE_ENUM, GOODS_ISSUE_TYPES, GoodsIssueDetailDto, GoodsIssueDto, GoodsIssueRequest } from '../../domain/models/goods-issue.model';
import { ProductionPlanMaterialDto } from '../../domain/models/production.model';
import { PERMISSIONS } from '../../core/auth/permissions';
import { finalize, forkJoin, Observable } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { GoodsReceiptDetailApiService } from '../../core/services/goods-receipt-api.service';
import { AutoCompleteCompleteEvent, AutoCompleteModule } from 'primeng/autocomplete';
import { CONVERSION_PARTNER_TYPE_ENUM, FORMULA_TYPE_ENUM, productStatusOf, UnitConversionDto, UnitConversionPartnerDto } from '../../domain/models/product.model';
import { InventoryApiService, InventoryReservationApiService } from '../../core/services/inventory-api.service';
import { Checkbox } from 'primeng/checkbox';
import { ProductionPlanMaterialReservationDetailApiService } from '../../core/services/production-api.service';
import { nextDatedCode } from '../../shared/utils/code-generator';

type EntityKind = 'goodsIssue' | 'goodsIssueDetail';

/** `<input type="datetime-local">` accepts nothing else — a space instead of the `T` and
 *  the browser silently blanks the field, which used to leave the date box empty. */
const DATETIME_LOCAL = "yyyy-MM-dd'T'HH:mm";
const DATETIME_SHOW = "dd/MM/yyyy HH:mm";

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

interface LocationOption {
    value: number;
    label: string;
    code: string;
    name: string;
    availableQuantity: number;
    disabled: boolean;
}

interface SerialNoSelectItem extends SelectItem {
    daysRemaining?: number;
}

@Component({
    selector: 'app-goods-issue',
    standalone: true,
    imports: [
        CommonModule, FormsModule,
        TableModule, SplitterModule, ButtonModule, DialogModule, ConfirmDialogModule, ToastModule,
        InputTextModule, TextareaModule, SelectModule, TagModule, TabsModule, ToggleSwitchModule,
        HasPermissionDirective, PanelModule, CardModule, InputNumberModule, AutoCompleteModule, Checkbox
    ],
    providers: [MessageService, ConfirmationService],
    templateUrl: './goods-issue.component.html',
    styleUrl: './goods-issue.component.scss',
})
export class GoodsIssueComponent extends PermissionAwarePage implements OnInit {
    readonly _productionPlanMaterialDtos = input<ProductionPlanMaterialDto[] | null>([]);
    readonly planMaterialDtos = linkedSignal<ProductionPlanMaterialDto[]>(() => this._productionPlanMaterialDtos() ?? []);

    private readonly productApi = inject(ProductApiService);
    private readonly unitApi = inject(UnitApiService);
    private readonly unitCategoryApi = inject(UnitCategoryApiService);
    private readonly warehouseApi = inject(WarehouseApiService);
    private readonly locationApi = inject(WarehouseLocationApiService);
    // private readonly supplierApi = inject(SupplierApiService);
    private readonly inventoryApi = inject(InventoryApiService);
    private readonly materialReservationApi = inject(ProductionPlanMaterialReservationDetailApiService);
    private readonly unitConversionApi = inject(UnitConversionApiService);
    private readonly unitConversionPartnerApi = inject(UnitConversionPartnerApiService);
    private readonly customerApi = inject(CustomerApiService);
    private readonly employeeApi = inject(EmployeeApiService);
    private readonly factoryApi = inject(FactoryApiService);
    private readonly calculationApi = inject(ProductionPlanCalculationApiService);
    private readonly productionPlanApi = inject(ProductionPlanApiService);
    private readonly productionOrderApi = inject(ProductionOrderApiService);

    private readonly goodsIssueApi = inject(GoodsIssueApiService);
    private readonly goodsIssueDetailApi = inject(GoodsIssueDetailApiService);
    private readonly goodsReceiptDetailApi = inject(GoodsReceiptDetailApiService);

    private readonly messages = inject(MessageService);
    private readonly confirm = inject(ConfirmationService);
    readonly i18n = inject(I18nService);
    readonly split = inject(SplitStateService);
    readonly filteredSerialNoGroups = signal<SelectItemGroup[]>([]);

    readonly loading = computed(() => this.goodsIssueApi.loading() || this.goodsIssueDetailApi.loading());

    statusOf = getGoodsIssueStatusOf;
    typeOf = getGoodsIssueIssueTypeOf;

    protected readonly Math = Math;

    /** Ordered the way the product screen's type picker will show them. */
    readonly types = computed(() =>
        [...this.goodsIssueApi.items()].sort((a, b) =>
            (a.id ?? Number.MAX_SAFE_INTEGER) - (b.id ?? Number.MAX_SAFE_INTEGER)
            || a.issueNo.localeCompare(b.issueNo)));

    // ─── Lookups ────────────────────────────────────────────────────────────────

    unitLabel(id?: number | null): string {
        const unit = this.unitApi.items().find(u => u.id === id);
        return unit ? (unit.symbol || unit.unitCode) : '';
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

    customerLabel(id?: number | null): string {
        const customer = this.customerApi.items().find(l => l.id === id);
        return customer ? `${customer.customerCode} . ${customer.customerName}` : '';
    }

    employeeLabel(id?: number | null): string {
        if (id == null) return '';
        const employee = this.employeeApi.items().find(e => e.id === id);
        return employee ? `${employee.employeeCode} · ${employee.fullName}` : '';
    }

    factoryLabel(id?: number | null): string {
        if (id == null) return '';
        const factory = this.factoryApi.items().find(f => f.id === id);
        return factory ? `${factory.factoryName}` : '';
    }

    private readonly calculationLabelMap = computed(
        () => new Map(this.calculationOptions().map(o => [o.value, o.label])),
    );

    calculationLabel(calculationGroupId?: number | null): string {
        if (calculationGroupId == null) return '';
        return this.calculationLabelMap().get(calculationGroupId) ?? '';
    }

    productionPlanLabel(id?: number | null): string {
        if (id == null) return '';
        const plan = this.productionPlanApi.items().find(p => p.id === id);
        return plan ? `${plan.planNo}` : '';
    }

    productionOrderLabel(id?: number | null): string {
        if (id == null) return '';
        const order = this.productionOrderApi.items().find(o => o.id === id);
        return order ? (order.productName ? `${order.orderNo}` : order.orderNo) : '';
    }

    // supplierLabel(id?: number | null): string {
    //     const supplier = this.supplierApi.items().find(s => s.id === id);
    //     return supplier ? `${supplier.supplierCode} · ${supplier.supplierName}` : '';
    // }

    issueTypeLabel(value: number): string {
        const type = GOODS_ISSUE_TYPES.find(s => s.value === value);
        return type ? this.i18n.t(type.labelKey) : '';
    }

    statusLabel(value: number): string {
        const type = GOODS_ISSUE_STATUSES.find(s => s.value === value);
        return type ? this.i18n.t(type.labelKey) : '';
    }

    productName(id?: number | null): string {
        if (id == null) return '';
        return this.productApi.items().find(p => p.id === id)?.productName ?? '';
    }

    // readonly unitOptions = computed(() =>
    //     this.unitApi.items()
    //         .filter(u => u.isActive)
    //         .map(u => ({ label: `${u.unitCode}`, value: u.id })));
    readonly unitOptions = (customerId: number | null | undefined) => {
        const categories = new Map(
            this.unitCategoryApi.items().map(c => [c.id, `${c.unitCategoryCode} · ${c.unitCategoryName}`]),
        );
        const groups = new Map<number | string, { label: string; items: { label: string; value: number, isCustomer: boolean }[] }>();

        const unitConversions = this.unitConversionPartnerApi.items()
            .filter(x => x.partnerType === CONVERSION_PARTNER_TYPE_ENUM.CUSTOMER && x.partnerId == customerId && x.isActive);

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
                isCustomer: unitConversions.some(x => x.toUnitId == unit.id)
            });
        }

        return Array.from(groups.values());
    };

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

    readonly getSerialNoSuggestions = (
        productId: number
    ): SelectItemGroup[] => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const data = this.goodsReceiptDetailApi
            .items()
            .filter(x =>
                x.serialNo &&
                x.productId === productId
            )
            .map(x => {
                const expireDate = x.expireDate
                    ? new Date(x.expireDate)
                    : null;

                const receiptDate = x.receiptDate
                    ? new Date(x.receiptDate)
                    : null;

                expireDate?.setHours(0, 0, 0, 0);
                receiptDate?.setHours(0, 0, 0, 0);

                const daysRemaining = expireDate
                    ? Math.round(
                        (expireDate.getTime() - today.getTime()) /
                        (1000 * 60 * 60 * 24)
                    )
                    : undefined;

                return {
                    serialNo: x.serialNo!,
                    expireDate,
                    receiptDate,
                    daysRemaining
                };
            });

        const expired: SerialNoSelectItem[] = [];
        const expiring: SerialNoSelectItem[] = [];
        const valid: SerialNoSelectItem[] = [];
        const noExpiry: SerialNoSelectItem[] = [];

        for (const item of data) {
            const selectItem: SerialNoSelectItem = {
                label: item.serialNo,
                value: item.serialNo,
                daysRemaining: item.daysRemaining
            };

            if (item.daysRemaining === undefined) {
                noExpiry.push(selectItem);
            } else if (item.daysRemaining < 0) {
                expired.push(selectItem);
            } else if (item.daysRemaining <= 30) {
                expiring.push(selectItem);
            } else {
                valid.push(selectItem);
            }
        }

        // FEFO
        const sortFefo = (
            a: SerialNoSelectItem,
            b: SerialNoSelectItem
        ) => {
            const itemA = data.find(x => x.serialNo === a.value);
            const itemB = data.find(x => x.serialNo === b.value);

            if (!itemA || !itemB) return 0;

            if (itemA.expireDate && itemB.expireDate) {
                const diff =
                    itemA.expireDate.getTime() -
                    itemB.expireDate.getTime();

                if (diff !== 0) {
                    return diff;
                }
            }

            if (itemA.receiptDate && itemB.receiptDate) {
                return (
                    itemA.receiptDate.getTime() -
                    itemB.receiptDate.getTime()
                );
            }

            if (itemA.receiptDate) return -1;
            if (itemB.receiptDate) return 1;

            return 0;
        };

        expired.sort(sortFefo);
        expiring.sort(sortFefo);
        valid.sort(sortFefo);

        noExpiry.sort((a, b) => {
            const itemA = data.find(x => x.serialNo === a.value);
            const itemB = data.find(x => x.serialNo === b.value);

            if (!itemA || !itemB) return 0;

            if (itemA.receiptDate && itemB.receiptDate) {
                return (
                    itemA.receiptDate.getTime() -
                    itemB.receiptDate.getTime()
                );
            }

            if (itemA.receiptDate) return -1;
            if (itemB.receiptDate) return 1;

            return 0;
        });

        return [
            {
                label: '🔴 Đã hết hạn',
                value: 'EXPIRED',
                items: expired
            },
            {
                label: '🟠 Sắp hết hạn',
                value: 'EXPIRING',
                items: expiring
            },
            {
                label: '🟢 Còn hạn',
                value: 'VALID',
                items: valid
            },
            {
                label: '⚪ Không có hạn sử dụng',
                value: 'NO_EXPIRY',
                items: noExpiry
            }
        ].filter(group => group.items.length > 0);
    };

    readonly typeOptions = computed(() =>
        GOODS_ISSUE_TYPES.map(s => ({ label: this.i18n.t(s.labelKey), value: s.value })));

    readonly statusOptions = computed(() =>
        GOODS_ISSUE_STATUSES.map(s => ({ label: this.i18n.t(s.labelKey), value: s.value })));

    readonly warehouseOptions = computed(() =>
        this.warehouseApi.items()
            .filter(w => w.isActive)
            .map(w => ({ label: `${w.warehouseName}`, value: w.id })));

    readonly customerOptions = computed(() =>
        this.customerApi.items()
            .filter(w => w.isActive)
            .map(w => ({ label: `${w.customerCode} . ${w.customerName}`, value: w.id })));

    readonly employeeOptions = computed(() =>
        this.employeeApi.items().map(e => ({ label: `${e.employeeCode} · ${e.fullName}`, value: e.id })));

    readonly factoryOptions = computed(() =>
        this.factoryApi.items().map(f => ({ label: `${f.factoryName}`, value: f.id })));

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
                ? `# ${calculationGroupId} (${Array.from(codes).join(', ')})`
                : `# ${calculationGroupId}`,
            value: calculationGroupId,
        }));
    });

    readonly productionPlanOptions = computed(() =>
        this.productionPlanApi.items().map(p => ({ label: `${p.planNo}`, value: p.id })));

    readonly productionOrderOptions = computed(() =>
        this.productionOrderApi.items().map(o => ({
            label: o.productName ? `${o.orderNo}` : o.orderNo,
            value: o.id,
        })));

    // readonly locationOptions = computed(() =>
    //     this.locationApi.items()
    //         .filter(l => l.isActive)
    //         .map(l => ({ label: `${l.warehouseLocationCode} · ${l.warehouseLocationName}`, value: l.id })));

    // readonly locationOptions = (warehouseId: number | null, productId: number | null) => {
    //     return this.inventoryApi.items()
    //         .filter(x => x.productId == productId)
    //         .map(x => ({ label: `${x.warehouseLocationCode} · ${x.warehouseLocationName}`, value: x.locationId }));

    //     // console.log('inventorys:', inventorys, this.inventoryApi.items());
    //     // console.log('productId:', productId);

    //     // const locations = this.locationApi.items()
    //     //     .filter(x => x.isActive && x.warehouseId === warehouseId);

    //     // const groups = new Map<string, {
    //     //     label: string;
    //     //     items: { label: string; value: number }[];
    //     // }>();

    //     // for (const location of locations) {
    //     //     const zoneCode = location.warehouseZoneCode ?? '';
    //     //     const zoneName = location.warehouseZoneName ?? '';

    //     //     if (!groups.has(zoneCode)) {
    //     //         groups.set(zoneCode, {
    //     //             label: `${zoneCode} · ${zoneName}`,
    //     //             items: []
    //     //         });
    //     //     }

    //     //     groups.get(zoneCode)!.items.push({
    //     //         label: `${location.warehouseLocationCode} · ${location.warehouseLocationName}`,
    //     //         // value: location.id
    //     //         value: location.locationId ?? 0
    //     //     });
    //     // }

    //     // return Array.from(groups.values());

    // };

    readonly locationOptions = (productId: number | null): LocationOption[] => {
        if (!productId) {
            return [];
        }

        const locations = this.inventoryApi.items()
            .filter(x => x.productId === productId)
            .map(p => ({
                value: p.locationId ?? 0,
                label: `${p.warehouseLocationName}`,
                code: p.warehouseLocationCode ?? '',
                name: p.warehouseLocationName ?? '',
                availableQuantity: p.availableQuantity ?? 0,
                disabled: (p.availableQuantity ?? 0) <= 0,
            }));

        // console.log('locations:', locations);

        return locations;
    };

    // readonly supplierOptions = computed(() =>
    //   this.supplierApi.items()
    //     // .filter(s => s.a)
    //     .map(s => ({ label: `${s.supplierCode} · ${s.supplierName}`, value: s.id })));

    // ─── Selection ──────────────────────────────────────────────────────────────

    readonly selectedIssue = signal<GoodsIssueDto | null>(null);
    readonly selectedDetail = signal<GoodsIssueDetailDto | null>(null);

    /** Type filter above the product list — the first thing an operator reaches for. */
    readonly typeFilter = signal<string | null>(null);


    readonly issue = computed(() => {
        const typeId = this.typeFilter();
        const all = this.goodsIssueApi.items();
        return typeId === null ? all : all.filter(p => p.issueNo === typeId);
    });

    readonly issueDetail = computed(() => {
        const issueId = this.selectedIssue()?.id;
        if (issueId == null) return [];
        return this.goodsIssueDetailApi.items().filter(b => b.goodsIssueId === issueId);
    });

    /** Receipts the backend holds with no id. No panel here can reach them. */
    readonly unassignedReceipts = computed(() =>
        this.goodsIssueApi.items().filter(b => b.id == null).length);

    constructor() {
        // The toolbar still gates through `*appHasPermission`: its `<ng-template>` already
        // binds a `canAdd` context variable meaning "a row can be added right now", which
        // would shadow the inherited signal of the same name.
        super(PERMISSIONS.goodsIssue);

        effect(() => {
            const issue = this.issue();
            untracked(() => this.selectedIssue.set(this._reconcile(this.selectedIssue(), issue)));
        });

        effect(() => {
            const details = this.issueDetail();
            untracked(() => this.selectedDetail.set(this._reconcile(this.selectedDetail(), details)));
        });
    }

    ngOnInit(): void {
        this.reload();
    }

    reload(): void {
        // Products and units are not just labels here — the detail grid's row pickers are
        // driven from them, so an empty list would leave every line unfillable.
        forkJoin({
            issue: this.goodsIssueApi.load(),
            details: this.goodsIssueDetailApi.load(),
            products: this.productApi.load(),
            productReceipts: this.goodsReceiptDetailApi.load(),
            units: this.unitApi.load(),
            warehouse: this.warehouseApi.load(),
            location: this.locationApi.load(),
            inventorys: this.inventoryApi.load(),
            unitConversions: this.unitConversionApi.load(),
            customers: this.customerApi.load(),
            employees: this.employeeApi.load(),
            factories: this.factoryApi.load(),
            calculations: this.calculationApi.load(),
            productionPlans: this.productionPlanApi.load(),
            productionOrders: this.productionOrderApi.load(),
            materialReservations: this.materialReservationApi.load(),
            unitCategories: this.unitCategoryApi.load(),
            unitConversionPartners: this.unitConversionPartnerApi.load(),
        }).subscribe({
            error: (err: HttpErrorResponse) => this._fail(this.i18n.t('goodsIssue.err.load'), err),
        });
    }

    // ─── Global filter ──────────────────────────────────────────────────────────

    private readonly issueTable = viewChild<Table>('issueTable');
    private readonly detailTable = viewChild<Table>('detailTable');

    readonly filterFields: Record<EntityKind, string[]> = {
        goodsIssue: ['issueNo'],
        goodsIssueDetail: [],
    };

    applyFilter(kind: EntityKind, value: string): void {
        const table = { goodsIssue: this.issueTable(), goodsIssueDetail: this.detailTable() }[kind];
        table?.filterGlobal(value, 'contains');
    }

    onFiltered(kind: EntityKind, rows: unknown[] | null | undefined): void {
        const visible = (rows ?? []) as { id: number }[];
        if (kind === 'goodsIssue') {
            this.selectedIssue.set(this._reconcile(this.selectedIssue(), visible as GoodsIssueDto[]));
        } else if (kind === 'goodsIssueDetail') {
            this.selectedDetail.set(this._reconcile(this.selectedDetail(), visible as GoodsIssueDetailDto[]));
        }
    }

    selectIssue(issue: GoodsIssueDto): void {
        if (this.selectedIssue()?.id === issue.id) return;
        this.selectedIssue.set(issue);
    }

    selectDetail(detail: GoodsIssueDetailDto): void {
        this.selectedDetail.set(detail);
    }

    // ─── Dialog ─────────────────────────────────────────────────────────────────

    readonly dialogOpen = signal(false);
    readonly editingId = signal<number | null>(null);
    readonly saving = signal(false);
    readonly formError = signal('');
    form = this._emptyForm();
    activeTab: 'general' | 'request' = 'general';

    /**
     * Working copy of the issue's lines while the dialog is open. Editing happens in the
     * grid itself, so these must be clones — binding straight to `goodsIssueDetailApi.items()`
     * would rewrite the service's cache before anything reached the server, and cancelling
     * would leave the page showing edits that were never saved.
     *
     * Lines the operator adds get a negative id so the grid can key them apart; `_saveIssue()`
     * sends those as 0, which the backend reads as "new".
     */
    readonly detailRows = signal<GoodsIssueDetailDto[]>([]);
    private _tempDetailId = 0;
    _isExportByCustomer: 'subheader' | 'rowspan' | undefined = undefined;

    readonly dialogTitle = computed(() =>
        this.i18n.t(this.editingId() ? 'plant.dialog.edit' : 'plant.dialog.add', {
            entity: this.i18n.t('goodsIssue.lower'),
        }));

    /**
     * Running total of the lines — the number the operator checks against the delivery note.
     * A method rather than a `computed`: the grid edits row objects in place so the array
     * identity never changes, and rebuilding it on every keystroke would re-render the rows
     * and pull focus out of the cell being typed into.
     */
    detailTotal(): number {
        return this.detailRows().reduce((sum, row) => sum + (row.defaultQuantity ?? 0) * (row.unitPrice ?? 0), 0);
    }

    defaultQuantityTotal(source: GoodsIssueDetailDto[], productId?: number | null): number {
        if (source.length <= 0) return 0;

        if (productId) {
            const totalQuntity = source
                .filter(x => x.productId == productId)
                .reduce((sum, row) => sum + (row.defaultQuantity ?? 0), 0);

            return totalQuntity;
        }
        return source.reduce((sum, row) => sum + (row.defaultQuantity ?? 0), 0);
    }

    quantityTotal(source: GoodsIssueDetailDto[], productId?: number | null): number {
        if (source.length <= 0) return 0;

        if (productId) {
            const totalQuntity = source
                .filter(x => x.productId == productId)
                .reduce((sum, row) => sum + (row.quantity ?? 0), 0);

            return totalQuntity;
        }
        return source.reduce((sum, row) => sum + (row.quantity ?? 0), 0);
    }

    openCreate(): void {
        this.editingId.set(null);
        this.formError.set('');
        this.form = { ...this._emptyForm(), issueNo: this._nextIssueNo() };
        // An issue with no line is meaningless, so start the operator on one.
        this._handleRequest();
        this.dialogOpen.set(true);
    }

    openEdit(): void {
        const row = this.selectedIssue();
        if (!row) return;
        this.editingId.set(row.id);
        this.formError.set('');

        this.form = {
            issueNo: row.issueNo ?? '',
            issueType: row.issueType ?? null,
            warehouseId: row.warehouseId ?? 0,
            referenceType: row.referenceType?.trim() ?? '',
            referenceId: row.referenceId ?? null,
            issueDate: this._toLocalInput(row.issueDate) ?? formatDate(new Date(), DATETIME_LOCAL, 'en-US'),
            status: row.status ?? 1,
            remark: row.remark?.trim() || '',
            // Carried untouched: the backend maps the whole payload onto the entity, so leaving
            // these out of the PUT would blank the approval and posting trail.
            approvedBy: row.approvedBy ?? null,
            approvedDate: this._toLocalInput(row.approvedDate) ?? null,
            postedBy: row.postedBy ?? null,
            postedDate: this._toLocalInput(row.postedDate) ?? null,
            customerId: row.customerId ?? null,
            requestDate: this._toLocalInput(row.requestDate) ?? null,
            requiredDate: this._toLocalInput(row.requiredDate) ?? null,
            requestBy: row.requestBy ?? null,
            factoryId: row.factoryId ?? null,
            calculationGroupId: row.calculationGroupId ?? null,
            productionPlanId: row.productionPlanId ?? null,
            productionOrderId: row.productionOrderId ?? null,
            rejectedBy: row.rejectedBy ?? null,
            rejectedDate: this._toLocalInput(row.rejectedDate) ?? null,
            rejectedReason: row.rejectedReason ?? null,
        };

        this._isExportByCustomer = row.isExportByCustomer ? 'subheader' : undefined;

        this.detailRows.set(
            this.goodsIssueDetailApi.items()
                .filter(d => d.goodsIssueId === row.id)
                .map(d => ({ ...d })));
        this.dialogOpen.set(true);
    }

    // ─── Detail grid ────────────────────────────────────────────────────────────

    addDetailRow(): void {
        this.detailRows.update(rows => [...rows, this._emptyDetailRow()]);
        console.log('_isExportByCustomer:', this._isExportByCustomer);
    }

    removeDetailRow(row: GoodsIssueDetailDto): void {
        // No bookkeeping for lines the server already stores: the save sends the whole set and
        // the backend deletes whatever is missing from it.
        this.detailRows.update(rows => rows.filter(r => r !== row));
    }

    /** Picking a product pulls in its default unit; the operator can still override it. */
    onDetailProductChange(row: GoodsIssueDetailDto, productId: number | null): void {
        row.productId = productId ?? 0;
        const product = this.productApi.items().find(p => p.id === productId);
        // const receipDetail = this.goodsReceiptDetailApi.items().find(p => p.productId === productId);

        row.defaultUnitId = product?.defaultUnitId ?? row.defaultUnitId;
        this.onUnitChange(row);
    }

    onDetailQuantityChange(row: GoodsIssueDetailDto, defaultQuantity: number | null): void {
        // const prev = row.defaultQuantity ?? 0;
        // const next = defaultQuantity ?? 0;
        // if (row.receivedQty === prev) {
        //     row.receivedQty = next;
        // }
        // row.defaultQuantity = next;
        this.onUnitChange(row);
    }

    /** Quy đổi ngược khi nhập trực tiếp `quantity` (theo `unitId` -> `defaultUnitId`). */
    onConvertedQuantityChange(row: GoodsIssueDetailDto, quantity: number | null): void {
        const nextQty = quantity ?? 0;
        row.quantity = nextQty;
        row.defaultQuantity = this._resolveConvertedQuantity(
            row,
            row.unitId ?? 0,
            row.defaultUnitId ?? 0,
            nextQty,
        ) ?? 0;
    }

    onUnitChange(row: GoodsIssueDetailDto, unitId?: number | null): void {
        // defaultUnitId = ĐVT gốc (fromUnit), unitId = ĐVT sau quy đổi của khách hàng (toUnit)
        if (unitId !== undefined) row.unitId = unitId ?? 0;

        const defaultQty = row.defaultQuantity ?? 0;
        const converted = this._resolveConvertedQuantity(
            row,
            row.defaultUnitId ?? 0,
            row.unitId ?? 0,
            defaultQty,
        );
        row.quantity = converted ?? 0;
    }

    private _resolveConvertedQuantity(
        row: GoodsIssueDetailDto,
        fromUnitId: number,
        toUnitId: number,
        quantity: number,
    ): number | null {
        if (!fromUnitId || !toUnitId || fromUnitId == toUnitId) {
            return quantity;
        }

        // 1. Ưu tiên bảng quy đổi theo khách hàng (UnitConversionPartnerDto):
        //    lọc theo customerId, isActive, effectiveFrom/effectiveTo (theo ngày so với issueDate),
        //    ưu tiên isDefault, khớp đúng productId trước rồi mới tới quy đổi chung (productId == null).
        const customerId = this.form.customerId;
        if (customerId) {
            const parsedRef = this.form.issueDate ? new Date(this.form.issueDate) : new Date();
            const refDate = isNaN(parsedRef.getTime()) ? new Date() : parsedRef;

            const partnerRules = this.unitConversionPartnerApi.items()
                .filter(x =>
                    x.partnerType === CONVERSION_PARTNER_TYPE_ENUM.CUSTOMER
                    && x.partnerId == customerId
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
        // Chiều thuận: fromUnit (ĐVT gốc) -> toUnit (ĐVT khách hàng)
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
        const error = this._validate() || this._validateDetails();
        if (error) {
            this.formError.set(error);
            return;
        }

        this.saving.set(true);
        this.formError.set('');

        const id = this.editingId();

        // One call carrying the header and every line: the backend writes them in a single
        // transaction, so a rejected line cannot leave a receipt behind.
        this._saveIssue(id).subscribe({
            next: () => {
                this.saving.set(false);
                this.dialogOpen.set(false);
                this.reload();
                this._ok(this.i18n.t(id ? 'plant.ok.updated' : 'plant.ok.created', {
                    entity: this.i18n.t('goodsIssue.lower'),
                }));
                this.planMaterialDtos.set([]);
            },
            error: (err: HttpErrorResponse) => {
                this.saving.set(false);
                this.formError.set(err.error?.message
                    || this.i18n.t('plant.err.saveFailed', { entity: this.i18n.t('goodsIssue.lower') }));
            },
        });
    }


    askDelete(): void {
        const row = this.selectedIssue();
        if (!row) return;

        this.confirm.confirm({
            header: this.i18n.t('plant.confirm.title', { entity: this.i18n.t('goodsIssue.lower') }),
            message: `${this.i18n.t('plant.confirm.message', { label: row.issueNo })} ${this.i18n.t('common.notUndoable')}`,
            acceptLabel: this.i18n.t('common.delete'),
            rejectLabel: this.i18n.t('common.cancel'),
            acceptButtonStyleClass: 'p-button-danger',
            rejectButtonStyleClass: 'p-button-text',
            // The backend owns the "still used by products" rule and returns its own message.
            accept: () => this.goodsIssueApi.remove(row.id).subscribe({
                next: () => { this.reload(); this._ok(this.i18n.t('plant.ok.deleted', { label: row.issueNo })); },
                error: (err: HttpErrorResponse) =>
                    this._fail(this.i18n.t('plant.err.deleteFailed', { entity: this.i18n.t('goodsIssue.lower') }), err),
            }),
        });
    }


    askApprove(isApprove: boolean): void {
        const row = this.selectedIssue();
        if (!row || this.saving()) return;

        const entity = this.i18n.t('goodsIssue.lower');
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
            message: this.i18n.t(cfg.message, { label: row.issueNo }),
            acceptLabel: this.i18n.t(cfg.acceptLabel),
            rejectLabel: this.i18n.t('common.cancel'),
            acceptButtonStyleClass: cfg.acceptClass,
            rejectButtonStyleClass: 'p-button-text',
            accept: () => {
                this.saving.set(true);
                this._approveIssue(row, isApprove)
                    .pipe(finalize(() => this.saving.set(false)))
                    .subscribe({
                        next: () => {
                            this.dialogOpen.set(false);
                            this.reload();
                            this._ok(this.i18n.t(cfg.okMessage, { label: row.issueNo }));
                        },
                        error: (err: HttpErrorResponse) =>
                            this._fail(this.i18n.t('plant.err.saveFailed', { entity }), err),
                    });
            },
        });
    }


    onSearchSerialNo(
        event: AutoCompleteCompleteEvent,
        productId: number
    ) {
        const query = event.query?.toLowerCase().trim() ?? '';

        const groups = this.getSerialNoSuggestions(productId);

        if (!query) {
            this.filteredSerialNoGroups.set(groups);
            return;
        }

        this.filteredSerialNoGroups.set(
            groups
                .map(group => ({
                    ...group,
                    items: group.items.filter(item =>
                        String(item.label)
                            .toLowerCase()
                            .includes(query)
                    )
                }))
                .filter(group => group.items.length > 0)
        );

    }

    onSerialFocus(
        autoComplete: any,
        productId: number
    ) {
        this.onSearchSerialNo(
            { query: '' } as AutoCompleteCompleteEvent,
            productId
        );

        autoComplete.show();
    }

    // ─── Internals ──────────────────────────────────────────────────────────────
    private _emptyForm() {
        return {
            issueNo: '',
            issueType: null as number | null,
            warehouseId: 0,
            referenceType: '',
            referenceId: null as number | null,
            issueDate: formatDate(new Date(), DATETIME_LOCAL, 'en-US'),
            status: 1,
            remark: '',
            approvedBy: null as number | null,
            approvedDate: null as string | null,
            postedBy: null as number | null,
            postedDate: null as string | null,
            customerId: null as number | null,
            requestDate: null as string | null,
            requiredDate: null as string | null,
            requestBy: null as number | null,
            factoryId: null as number | null,
            calculationGroupId: null as number | null,
            productionPlanId: null as number | null,
            productionOrderId: null as number | null,
            rejectedBy: null as number | null,
            rejectedDate: null as string | null,
            rejectedReason: null as string | null,
        };
    }

    private _emptyDetailRow(): GoodsIssueDetailDto {
        return {
            id: --this._tempDetailId,
            goodsIssueId: this.editingId() ?? 0,
            productId: 0,
            unitId: 0,
            locationId: 0,
            lotNo: '',
            serialNo: '',
            quantity: 0,
            unitPrice: 0,
            remark: '',
            defaultUnitId: 0,
            defaultQuantity: 1,
            requestedQty: 0,
            approvedQty: 0,
            inventoryLotId: null,
            inventoryReservationId: null,
            productionPlanMaterialId: null,
        };
    }

    /** The backend sends an ISO string with seconds and an offset; the input wants neither. */
    private _toLocalInput(value: string | null | undefined): string | null {
        if (!value) return null;
        const date = new Date(value);
        return isNaN(date.getTime()) ? null : formatDate(date, DATETIME_LOCAL, 'en-US');
    }

    private _nextIssueNo(): string {
        return nextDatedCode('GI', this.issue().map(r => r.issueNo));
    }


    private _validate(): string {
        const issueNo = this.form.issueNo.trim();

        if (!issueNo) {
            return this.i18n.t('goodsIssue.err.issueNoRequired');
        }

        if (!this.form.issueDate) {
            return this.i18n.t('goodsIssue.err.issueDateRequired');
        }

        if (!this.form.status) {
            return this.i18n.t('goodsIssue.err.statusRequired');
        }

        // IssueNo is unique across the entire goods issue list.
        const clash = this.goodsIssueApi.items().find(
            issue =>
                issue.issueNo.toLowerCase() === issueNo.toLowerCase() &&
                issue.id !== this.editingId(),
        );

        return clash
            ? this.i18n.t('goodsIssue.err.issueNoTaken', { issueNo })
            : '';
    }

    /** Reports the first bad line by its position — the operator reads the grid by row, not by id. */
    private _validateDetails(): string {
        const rows = this.detailRows();
        if (rows.length === 0) return this.i18n.t('goodsIssueDetail.err.linesRequired');

        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            const line = i + 1;

            if (!row.productId) return this.i18n.t('goodsIssueDetail.err.productRequired', { line });
            if (!row.defaultUnitId) return this.i18n.t('goodsIssueDetail.err.unitRequired', { line });
            if (!row.locationId) return this.i18n.t('goodsIssueDetail.err.locationRequired', { line });
            if (!row.serialNo) return this.i18n.t('goodsIssueDetail.err.serialNoRequired', { line });
            if (!row.defaultQuantity || row.defaultQuantity <= 0) return this.i18n.t('goodsIssueDetail.err.quantityRequired', { line });

        }

        return '';
    }

    private _saveIssue(id: number | null): Observable<GoodsIssueDto> {
        const body: GoodsIssueRequest = {
            issueNo: this.form.issueNo.trim(),
            issueType: this.form.issueType ?? 1,
            warehouseId: this.form.warehouseId,
            referenceType: this.form.referenceType?.trim() || null,
            referenceId: this.form.referenceId ?? null,
            issueDate: this.form.issueDate,
            status: this.form.status ?? 1,
            remark: this.form.remark?.trim() || null,
            approvedBy: this.form.approvedBy ?? null,
            approvedDate: this.form.approvedDate ?? null,
            postedBy: this.form.postedBy ?? null,
            postedDate: this.form.postedDate ?? null,
            customerId: this.form.customerId ?? null,
            isExportByCustomer: this._isExportByCustomer === 'subheader',
            requestDate: this.form.requestDate ?? null,
            requiredDate: this.form.requiredDate ?? null,
            requestBy: this.form.requestBy ?? null,
            factoryId: this.form.factoryId ?? null,
            calculationGroupId: this.form.calculationGroupId ?? null,
            productionPlanId: this.form.productionPlanId ?? null,
            productionOrderId: this.form.productionOrderId ?? null,
            rejectedBy: this.form.rejectedBy ?? null,
            rejectedDate: this.form.rejectedDate ?? null,
            rejectedReason: this.form.rejectedReason?.trim() || null,
            // The whole line set every time: the backend replaces what it holds, which is how a
            // line the operator removed from the grid gets deleted.
            goodsIssueDetails: this.detailRows().map(row => ({
                // Drafts carry a negative id so the grid can key them; the server reads 0 as "new".
                id: row.id > 0 ? row.id : 0,
                goodsIssueId: row.goodsIssueId ?? 0,
                productId: row.productId,
                unitId: row.unitId,
                locationId: row.locationId ?? null,
                lotNo: row.lotNo?.trim() || null,
                serialNo: row.serialNo?.trim() || null,
                quantity: row.quantity ?? 0,
                unitPrice: row.unitPrice ?? null,
                remark: row.remark?.trim() || null,
                defaultUnitId: row.defaultUnitId,
                defaultQuantity: row.defaultQuantity ?? 0,
                requestedQty: row.requestedQty ?? 0,
                approvedQty: row.approvedQty ?? 0,
                inventoryLotId: row.inventoryLotId ?? null,
                inventoryReservationId: row.inventoryReservationId ?? null,
                productionPlanMaterialId: row.productionPlanMaterialId ?? null,
            })),
        };
        // console.log('body:', body);
        return id ? this.goodsIssueApi.update(id, body) : this.goodsIssueApi.create(body);
    }

    private _approveIssue(row: GoodsIssueDto, isApprove: boolean): Observable<GoodsIssueDto> {
        const { id, ...rest } = row;
        const now = formatDate(new Date(), DATETIME_LOCAL, 'en-US');
        const parsedId = Number(this.currentUser()?.id);
        const userId = Number.isFinite(parsedId) && parsedId > 0 ? parsedId : null;

        const body: GoodsIssueRequest = {
            ...rest,
            issueType: row.issueType ?? 1,
            status: isApprove ? GOODS_ISSUE_STATUS_ENUM.APPROVED : GOODS_ISSUE_STATUS_ENUM.CANCELLED,
            ...(isApprove
                ? { approvedBy: userId, approvedDate: now }
                : { rejectedBy: userId, rejectedDate: now }),
        };

        return this.goodsIssueApi.update(id, body);
    }

    private _handleRequest(): void {
        const materials = this.planMaterialDtos();
        if (materials?.length) {
            const first = materials[0];
            this.form = {
                ...this.form,
                issueType: this.form.issueType ?? GOODS_ISSUE_TYPE_ENUM.PRODUCTION_MATERIAL_ISSUE,
                requestDate: this.form.requestDate ?? formatDate(new Date(), DATETIME_LOCAL, 'en-US'),
                productionPlanId: first.productionPlanId ?? null,
                calculationGroupId: first.calculationGroupId ?? null,
            };

            const details: GoodsIssueDetailDto[] = materials
                .filter(m => (m.requiredQty ?? 0) > 0)
                .map(m => {
                    const reservation = this.materialReservationApi.items().find(x => x.productionPlanMaterialId == m.id);
                    return {
                        ...this._emptyDetailRow(),
                        productId: m.productId,
                        unitId: m.unitId,
                        defaultUnitId: m.unitId,
                        defaultQuantity: m.requiredQty ?? 0,
                        quantity: m.requiredQty ?? 0,
                        requestedQty: m.requiredQty ?? 0,
                        productionPlanMaterialId: m.id,
                        inventoryReservationId: reservation?.id ?? null,
                        remark: m.remark ?? '',
                    };
                });

            this.detailRows.set(details.length ? details : [this._emptyDetailRow()]);
        } else {
            this.detailRows.set([this._emptyDetailRow()]);
        }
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
