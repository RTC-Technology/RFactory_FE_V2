import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { MultiSelectModule } from 'primeng/multiselect';
import { ProgressBarModule } from 'primeng/progressbar';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { TextareaModule } from 'primeng/textarea';
import { ToastModule } from 'primeng/toast';
import { PermissionAwarePage } from '../../core/auth/permission-aware-page';
import { PERMISSIONS } from '../../core/auth/permissions';
import { EmployeeApiService } from '../../core/services/employee-api.service';
import { LabelTemplateApiService } from '../../core/services/label-template-api.service';
import { FactoryApiService } from '../../core/services/master-data-api.service';
import { PackingBomApiService } from '../../core/services/packing-bom-api.service';
import { PackingOrderApiService } from '../../core/services/packing-order-api.service';
import { ProductApiService, UnitApiService } from '../../core/services/product-api.service';
import { ProductionOrderApiService } from '../../core/services/production-order-api.service';
import { SystemSettingApiService } from '../../core/services/system-setting-api.service';
import { WarehouseApiService } from '../../core/services/warehouse-api.service';
import { LabelTemplateDto } from '../../domain/models/label-template.model';
import { PackingBomDto } from '../../domain/models/packing-bom.model';
import {
  PACKING_ORDER_STATUS_MAP,
  PackingOrderDto,
  PackingOrderPackageDto,
  PackingOrderStatusCountsDto,
  RecordPackingResultLineRequest,
  SavePackingOrderPrePackItemRequest,
  SavePackingOrderRequest,
} from '../../domain/models/packing-order.model';
import { DEFAULT_PACKING_SETTINGS, PackingSettingsDto } from '../../domain/models/system-setting.model';
import { QrGeneratorComponent } from '../../shared/components/qr-generator.component';

interface RecordDraftLine {
  packageId: number;
  packageCode: string;
  productName: string;
  actualPrePackQty: number;
  qcResult: number; // 1=Đạt, 2=Lỗi
  scanPayload?: string;
}

@Component({
  selector: 'app-packing-order',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TableModule,
    ButtonModule,
    DialogModule,
    ConfirmDialogModule,
    ToastModule,
    TagModule,
    SelectModule,
    MultiSelectModule,
    ProgressBarModule,
    InputTextModule,
    InputNumberModule,
    TextareaModule,
    CheckboxModule,
    QrGeneratorComponent,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './packing-order.component.html',
  styleUrl: './packing-order.component.scss',
})
export class PackingOrderComponent extends PermissionAwarePage implements OnInit {
  private readonly orderApi = inject(PackingOrderApiService);
  private readonly bomApi = inject(PackingBomApiService);
  private readonly prodOrderApi = inject(ProductionOrderApiService);
  private readonly factoryApi = inject(FactoryApiService);
  private readonly employeeApi = inject(EmployeeApiService);
  private readonly productApi = inject(ProductApiService);
  private readonly unitApi = inject(UnitApiService);
  private readonly warehouseApi = inject(WarehouseApiService);
  private readonly labelTemplateApi = inject(LabelTemplateApiService);
  private readonly settingApi = inject(SystemSettingApiService);
  private readonly messages = inject(MessageService);
  private readonly confirm = inject(ConfirmationService);

  readonly orders = this.orderApi.items;
  readonly loading = this.orderApi.loading;
  readonly statusCounts = signal<PackingOrderStatusCountsDto>({
    all: 0,
    notStarted: 0,
    inProgress: 0,
    completed: 0,
    paused: 0,
    cancelled: 0,
  });

  readonly packingSettings = signal<PackingSettingsDto>({ ...DEFAULT_PACKING_SETTINGS });
  readonly selectedOrder = signal<PackingOrderDto | null>(null);
  readonly bottomTab = signal<'prepack' | 'packages' | 'materials'>('prepack');

  // Master data dropdowns
  readonly factoryOptions = computed(() =>
    this.factoryApi.items().map(f => ({ label: `${f.factoryCode} - ${f.factoryName}`, value: f.id }))
  );
  readonly employeeOptions = computed(() =>
    this.employeeApi.items().map(e => ({ label: `${e.employeeCode} - ${e.fullName}`, value: e.id }))
  );
  readonly productOptions = computed(() =>
    this.productApi.items().map(p => ({ label: `${p.productCode} - ${p.productName}`, value: p.id }))
  );
  readonly unitOptions = computed(() =>
    this.unitApi.items().map(u => ({ label: u.unitName, value: u.id }))
  );
  readonly productionOrderOptions = computed(() =>
    this.prodOrderApi.items().map(p => ({ label: `${p.orderNo} (${p.productName ?? 'SP #' + p.productId})`, value: p.id }))
  );
  readonly warehouseOptions = computed(() =>
    this.warehouseApi.items().map(w => ({ label: `${w.warehouseCode} - ${w.warehouseName}`, value: w.id }))
  );
  readonly packingBoms = signal<PackingBomDto[]>([]);

  // Filters
  activeStatusFilter = signal<number | null>(null);
  searchKeyword = signal<string>('');
  filterFactoryId = signal<number | null>(null);

  readonly statusTabs: Array<{ label: string; value: number | null; countKey: keyof PackingOrderStatusCountsDto }> = [
    { label: 'Tất cả', value: null, countKey: 'all' },
    { label: 'Chưa thực hiện', value: 1, countKey: 'notStarted' },
    { label: 'Đang thực hiện', value: 2, countKey: 'inProgress' },
    { label: 'Đã hoàn thành', value: 3, countKey: 'completed' },
    { label: 'Tạm dừng', value: 4, countKey: 'paused' },
    { label: 'Hủy bỏ', value: 5, countKey: 'cancelled' },
  ];

  readonly statusDropdownOptions = [
    { label: 'Chưa thực hiện', value: 1 },
    { label: 'Đang thực hiện', value: 2 },
    { label: 'Đã hoàn thành', value: 3 },
    { label: 'Tạm dừng', value: 4 },
    { label: 'Hủy bỏ', value: 5 },
  ];

  readonly priorityOptions = [
    { label: 'Thấp', value: 1 },
    { label: 'Vừa', value: 2 },
    { label: 'Cao', value: 3 },
  ];

  readonly sourceTypeOptions = [
    { label: 'Lệnh sản xuất', value: 'PRODUCTION_ORDER' },
    { label: 'Nhập thủ công', value: 'MANUAL' },
  ];

  // Create / Edit Form Dialog
  readonly formOpen = signal<boolean>(false);
  readonly editingOrder = signal<PackingOrderDto | null>(null);
  readonly formTab = signal<'prepack' | 'materials' | 'packages'>('prepack');
  readonly formSaving = signal<boolean>(false);
  readonly formError = signal<string>('');

  formOrderNo = signal<string>('');
  formOrderDate = signal<string>(new Date().toISOString().slice(0, 10));
  formSourceType = signal<string>('PRODUCTION_ORDER');
  selectedSourceProdOrderIds = signal<number[]>([]);
  formFactoryId = signal<number | null>(null);
  formAssigneeId = signal<number | null>(null);
  formDurationHours = signal<number>(8);
  formDurationMins = signal<number>(0);
  formDueDate = signal<string>('');
  formPriority = signal<number>(2);
  formDescription = signal<string>('');
  formPrePackItems = signal<SavePackingOrderPrePackItemRequest[]>([]);

  // Package selection (for batch printing)
  selectedPackagesForPrint = signal<PackingOrderPackageDto[]>([]);

  // Progress Modal
  readonly progressOpen = signal<boolean>(false);
  readonly progressOrder = signal<PackingOrderDto | null>(null);
  readonly progressTab = signal<'prepack' | 'materials' | 'packages' | 'employee'>('prepack');

  // Record Results Modal
  readonly recordOpen = signal<boolean>(false);
  readonly recordEmployeeId = signal<number | null>(null);
  readonly recordHours = signal<number>(1);
  readonly recordMinutes = signal<number>(0);
  readonly recordScanInput = signal<string>('');
  readonly recordLines = signal<RecordDraftLine[]>([]);
  readonly recordSaving = signal<boolean>(false);

  // Label Print Preview Modal
  readonly printOpen = signal<boolean>(false);
  readonly printTemplates = signal<LabelTemplateDto[]>([]);
  readonly selectedTemplateId = signal<number | null>(null);
  readonly packagesToPrint = signal<PackingOrderPackageDto[]>([]);
  readonly printOrderContext = signal<PackingOrderDto | null>(null);

  // Warehouse Doc Modal (Goods Issue / Goods Receipt)
  readonly warehouseDocOpen = signal<boolean>(false);
  readonly warehouseDocMode = signal<'ISSUE' | 'RECEIPT'>('ISSUE');
  readonly warehouseDocOrderId = signal<number | null>(null);
  readonly selectedWarehouseId = signal<number | null>(null);
  readonly warehouseDocRemark = signal<string>('');
  readonly warehouseDocBusy = signal<boolean>(false);

  constructor() {
    super(PERMISSIONS.packingOrder);
  }

  ngOnInit(): void {
    this.factoryApi.load().subscribe();
    this.employeeApi.load().subscribe();
    this.productApi.load().subscribe();
    this.unitApi.load().subscribe();
    this.warehouseApi.load().subscribe();
    this.prodOrderApi.load().subscribe();
    this.bomApi.load({ isActive: true }).subscribe({ next: b => this.packingBoms.set(b) });
    this.labelTemplateApi.load().subscribe({
      next: list => {
        const pkgTemplates = list.filter(t => t.entityType === 'PACKING_PACKAGE' || t.entityType === 'PRODUCT');
        this.printTemplates.set(pkgTemplates);
        const def = pkgTemplates.find(t => t.entityType === 'PACKING_PACKAGE' && t.isDefault) ?? pkgTemplates[0];
        if (def) this.selectedTemplateId.set(def.id);
      },
    });
    this.settingApi.getActivePackingSettings().subscribe({ next: s => this.packingSettings.set(s) });
    this.reload();
  }

  reload(): void {
    const filter = {
      keyword: this.searchKeyword() || undefined,
      status: this.activeStatusFilter(),
      factoryId: this.filterFactoryId(),
    };
    this.orderApi.load(filter).subscribe({
      next: rows => {
        const cur = this.selectedOrder();
        if (cur) {
          this.selectedOrder.set(rows.find(r => r.id === cur.id) ?? rows[0] ?? null);
        } else {
          this.selectedOrder.set(rows[0] ?? null);
        }
      },
    });
    this.orderApi.getStatusCounts(filter).subscribe({ next: c => this.statusCounts.set(c) });
  }

  statusMeta(status: number) {
    return PACKING_ORDER_STATUS_MAP[status] ?? { label: `#${status}`, severity: 'secondary' as const };
  }

  bomOptionsForProduct(productId: number) {
    return this.packingBoms()
      .filter(b => b.productId === productId)
      .map(b => ({ label: `${b.bomCode} - ${b.bomName} (${b.conversionRate})`, value: b.id }));
  }

  openCreate(): void {
    this.editingOrder.set(null);
    this.formError.set('');
    this.formTab.set('prepack');
    this.formOrderNo.set('');
    this.formOrderDate.set(new Date().toISOString().slice(0, 10));
    this.formSourceType.set('PRODUCTION_ORDER');
    this.selectedSourceProdOrderIds.set([]);
    this.formFactoryId.set(null);
    this.formAssigneeId.set(null);
    this.formDurationHours.set(8);
    this.formDurationMins.set(0);
    this.formDueDate.set('');
    this.formPriority.set(2);
    this.formDescription.set('');
    this.formPrePackItems.set([]);
    this.formOpen.set(true);

    this.orderApi.getNextCode().subscribe({
      next: code => {
        if (!this.editingOrder() && !this.formOrderNo()) this.formOrderNo.set(code);
      },
    });
  }

  openEdit(order: PackingOrderDto): void {
    this.orderApi.getById(order.id).subscribe({
      next: full => {
        this.editingOrder.set(full);
        this.formError.set('');
        this.formTab.set('prepack');
        this.formOrderNo.set(full.orderNo);
        this.formOrderDate.set(full.orderDate.slice(0, 10));
        this.formSourceType.set(full.sourceType || 'MANUAL');
        this.selectedSourceProdOrderIds.set(full.productionOrderId ? [full.productionOrderId] : []);
        this.formFactoryId.set(full.factoryId ?? null);
        this.formAssigneeId.set(full.assigneeEmployeeId ?? null);
        this.formDurationHours.set(Math.floor(full.durationMinutes / 60));
        this.formDurationMins.set(full.durationMinutes % 60);
        this.formDueDate.set(full.dueDate ? full.dueDate.slice(0, 10) : '');
        this.formPriority.set(full.priority);
        this.formDescription.set(full.description ?? '');
        this.formPrePackItems.set(
          full.prePackItems.map(i => ({
            id: i.id,
            sourceProductionOrderId: i.sourceProductionOrderId ?? null,
            sourceProductionOrderNo: i.sourceProductionOrderNo ?? null,
            productId: i.productId,
            prePackUnitId: i.prePackUnitId,
            lotNo: i.lotNo ?? '',
            manufactureDate: i.manufactureDate ? i.manufactureDate.slice(0, 10) : null,
            expiryDate: i.expiryDate ? i.expiryDate.slice(0, 10) : null,
            prePackQty: i.prePackQty,
            packingBomId: i.packingBomId ?? null,
            packUnitId: i.packUnitId ?? null,
            conversionRate: i.conversionRate,
            minConversionRate: i.minConversionRate ?? null,
            maxConversionRate: i.maxConversionRate ?? null,
            sortOrder: i.sortOrder,
          }))
        );
        this.selectedPackagesForPrint.set([]);
        this.formOpen.set(true);
      },
    });
  }

  pullFromProductionOrders(): void {
    const ids = this.selectedSourceProdOrderIds();
    if (!ids.length) {
      this.formError.set('Chọn ít nhất một Lệnh sản xuất để lấy dữ liệu.');
      return;
    }
    this.orderApi.prefillFromProductionOrders(ids).subscribe({
      next: prefill => {
        this.formError.set('');
        if (prefill.factoryId) this.formFactoryId.set(prefill.factoryId);
        if (prefill.dueDate) this.formDueDate.set(prefill.dueDate.slice(0, 10));
        this.formPrePackItems.set(prefill.prePackItems);
      },
      error: err => this.formError.set(err.error?.message || 'Không thể lấy dữ liệu từ lệnh sản xuất.'),
    });
  }

  addManualPrePackRow(): void {
    this.formPrePackItems.update(list => [
      ...list,
      {
        productId: 0,
        prePackUnitId: 0,
        lotNo: '',
        prePackQty: 1,
        conversionRate: 1,
        sortOrder: list.length + 1,
      },
    ]);
  }

  removePrePackRow(index: number): void {
    this.formPrePackItems.update(list => list.filter((_, i) => i !== index));
  }

  onPrePackProductChanged(index: number, productId: number): void {
    const prod = this.productApi.items().find(p => p.id === productId);
    const defaultBom = this.packingBoms().find(b => b.productId === productId && b.isDefault)
      ?? this.packingBoms().find(b => b.productId === productId);

    this.formPrePackItems.update(list =>
      list.map((row, i) =>
        i === index
          ? {
              ...row,
              sourceProductionOrderId: null,
              sourceProductionOrderNo: null,
              productId,
              prePackUnitId: defaultBom?.prePackUnitId ?? prod?.defaultUnitId ?? 0,
              packingBomId: defaultBom?.id ?? null,
              packUnitId: defaultBom?.packUnitId ?? null,
              conversionRate: defaultBom?.conversionRate ?? 1,
              minConversionRate: defaultBom?.minConversionRate ?? null,
              maxConversionRate: defaultBom?.maxConversionRate ?? null,
            }
          : row
      )
    );
  }

  onPrePackBomChanged(index: number, bomId: number | null): void {
    const bom = this.packingBoms().find(b => b.id === bomId);
    this.formPrePackItems.update(list =>
      list.map((row, i) =>
        i === index && bom
          ? {
              ...row,
              packingBomId: bom.id,
              packUnitId: bom.packUnitId,
              conversionRate: bom.conversionRate,
              minConversionRate: bom.minConversionRate ?? null,
              maxConversionRate: bom.maxConversionRate ?? null,
            }
          : row
      )
    );
  }

  clearSourceOnFieldEdit(index: number, patch?: Partial<SavePackingOrderPrePackItemRequest>): void {
    this.formPrePackItems.update(list =>
      list.map((row, i) =>
        i === index ? { ...row, ...patch, sourceProductionOrderId: null, sourceProductionOrderNo: null } : row
      )
    );
  }

  updatePrePackField(index: number, patch: Partial<SavePackingOrderPrePackItemRequest>): void {
    this.formPrePackItems.update(list =>
      list.map((row, i) => (i === index ? { ...row, ...patch } : row))
    );
  }

  calcPlannedPacks(item: SavePackingOrderPrePackItemRequest): number {
    const rate = item.conversionRate > 0 ? item.conversionRate : 1;
    return Math.ceil((item.prePackQty || 0) / rate);
  }

  saveOrder(andGenerate = false): void {
    const validItems = this.formPrePackItems().filter(i => i.productId > 0 && i.prePackUnitId > 0);
    if (!validItems.length) {
      this.formError.set('Cần ít nhất 1 dòng Sản phẩm trước đóng gói hợp lệ.');
      return;
    }
    if (validItems.some(i => i.prePackQty <= 0)) {
      this.formError.set('Số lượng SP trước đóng gói phải lớn hơn 0.');
      return;
    }

    const body: SavePackingOrderRequest = {
      orderNo: this.formOrderNo().trim() || null,
      orderDate: this.formOrderDate(),
      sourceType: this.formSourceType(),
      productionOrderId: this.selectedSourceProdOrderIds()[0] ?? null,
      factoryId: this.formFactoryId(),
      assigneeEmployeeId: this.formAssigneeId(),
      durationMinutes: (this.formDurationHours() || 0) * 60 + (this.formDurationMins() || 0),
      dueDate: this.formDueDate() || null,
      priority: this.formPriority(),
      status: this.editingOrder()?.status ?? 1,
      approvalStatus: this.editingOrder()?.approvalStatus ?? 1,
      description: this.formDescription().trim() || null,
      prePackItems: validItems,
    };

    this.formSaving.set(true);
    this.formError.set('');
    const edit = this.editingOrder();
    const req$ = edit ? this.orderApi.update(edit.id, body) : this.orderApi.create(body);

    req$.subscribe({
      next: saved => {
        if (andGenerate) {
          this.orderApi.generatePackages(saved.id).subscribe({
            next: generated => {
              this.formSaving.set(false);
              this.editingOrder.set(generated);
              this.formTab.set('packages');
              this.reload();
              this.messages.add({ severity: 'success', summary: 'Thành công', detail: 'Đã lưu và sinh danh sách sản phẩm đóng gói.' });
            },
            error: err => {
              this.formSaving.set(false);
              this.editingOrder.set(saved);
              this.reload();
              this.formError.set(err.error?.message || 'Đã lưu lệnh nhưng không sinh được danh sách đóng gói.');
            },
          });
        } else {
          this.formSaving.set(false);
          this.editingOrder.set(saved);
          this.reload();
          this.messages.add({ severity: 'success', summary: 'Thành công', detail: `Đã lưu lệnh đóng gói ${saved.orderNo}.` });
        }
      },
      error: err => {
        this.formSaving.set(false);
        this.formError.set(err.error?.message || 'Lưu lệnh đóng gói thất bại.');
      },
    });
  }

  onPackageActualQtyChange(pkg: PackingOrderPackageDto, newQty: number): void {
    const cur = this.editingOrder();
    if (!cur) return;
    this.orderApi.reallocatePackageQty(cur.id, pkg.id, newQty).subscribe({
      next: updated => {
        this.editingOrder.set(updated);
        this.reload();
      },
      error: err => this.messages.add({ severity: 'error', summary: 'Lỗi', detail: err.error?.message || 'Không thể điều chỉnh SL thực tế.' }),
    });
  }

  openProgress(order: PackingOrderDto): void {
    this.orderApi.getById(order.id).subscribe({
      next: full => {
        this.progressOrder.set(full);
        this.progressTab.set('prepack');
        this.progressOpen.set(true);
      },
    });
  }

  changeStatus(order: PackingOrderDto, status: number): void {
    this.orderApi.changeStatus(order.id, status).subscribe({
      next: updated => {
        if (this.progressOrder()?.id === updated.id) this.progressOrder.set(updated);
        this.reload();
        this.messages.add({ severity: 'success', summary: 'Thành công', detail: 'Đã cập nhật trạng thái lệnh đóng gói.' });
      },
      error: err => this.messages.add({ severity: 'error', summary: 'Lỗi', detail: err.error?.message || 'Không thể đổi trạng thái.' }),
    });
  }

  askDelete(order: PackingOrderDto): void {
    this.confirm.confirm({
      header: 'Xóa lệnh đóng gói',
      message: `Bạn có chắc muốn xóa lệnh "${order.orderNo}"?`,
      acceptLabel: 'Xóa',
      rejectLabel: 'Hủy',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => {
        this.orderApi.remove(order.id).subscribe({
          next: () => {
            this.selectedOrder.set(null);
            this.reload();
            this.messages.add({ severity: 'success', summary: 'Đã xóa', detail: `Đã xóa ${order.orderNo}.` });
          },
          error: err => this.messages.add({ severity: 'error', summary: 'Lỗi', detail: err.error?.message || 'Không thể xóa.' }),
        });
      },
    });
  }

  // ── Record Results (Ghi nhận kết quả) ─────────────────────────────────────
  openRecordResults(order: PackingOrderDto): void {
    if (!order.packages?.length) {
      this.messages.add({ severity: 'warn', summary: 'Chưa sinh mã', detail: 'Vui lòng sinh danh sách sản phẩm đóng gói trước.' });
      return;
    }
    this.recordEmployeeId.set(order.assigneeEmployeeId ?? this.employeeOptions()[0]?.value ?? null);
    this.recordHours.set(0);
    this.recordMinutes.set(30);
    this.recordScanInput.set('');
    this.recordLines.set([]);
    this.recordOpen.set(true);
  }

  handleScanPackage(): void {
    const raw = this.recordScanInput().trim();
    const order = this.progressOrder();
    if (!raw || !order) return;

    const match = order.packages.find(
      p => p.packageCode.toLowerCase() === raw.toLowerCase() || (p.barcodePayload ?? '').toLowerCase() === raw.toLowerCase()
    ) ?? order.packages.find(p => raw.toLowerCase().includes(p.packageCode.toLowerCase()));

    if (!match) {
      this.messages.add({ severity: 'warn', summary: 'Không tìm thấy', detail: `Không tìm thấy mã đóng gói "${raw}" trong lệnh này.` });
      return;
    }

    this.addPackageToRecordList(match, raw);
    this.recordScanInput.set('');
  }

  addUnpackedPackagesBulk(): void {
    const order = this.progressOrder();
    if (!order) return;
    const unpacked = order.packages.filter(p => p.packingStatus === 0);
    for (const pkg of unpacked) {
      this.addPackageToRecordList(pkg);
    }
  }

  addPackageToRecordList(pkg: PackingOrderPackageDto, scanPayload?: string): void {
    if (this.recordLines().some(l => l.packageId === pkg.id)) return;
    this.recordLines.update(list => [
      ...list,
      {
        packageId: pkg.id,
        packageCode: pkg.packageCode,
        productName: `${pkg.productCode ?? ''} - ${pkg.productName ?? ''}`,
        actualPrePackQty: pkg.actualPrePackQty,
        qcResult: 1,
        scanPayload,
      },
    ]);
  }

  removeRecordLine(packageId: number): void {
    this.recordLines.update(list => list.filter(l => l.packageId !== packageId));
  }

  saveRecordResults(): void {
    const order = this.progressOrder();
    if (!order || !this.recordEmployeeId() || !this.recordLines().length) {
      this.messages.add({ severity: 'warn', summary: 'Thiếu thông tin', detail: 'Chọn nhân viên và ít nhất 1 mã đóng gói.' });
      return;
    }
    if (this.recordLines().some(l => l.actualPrePackQty < 0)) {
      this.messages.add({ severity: 'warn', summary: 'Số lượng không hợp lệ', detail: 'SL SP trước đóng gói thực tế không được âm.' });
      return;
    }

    const lines: RecordPackingResultLineRequest[] = this.recordLines().map(l => ({
      packageId: l.packageId,
      packageCode: l.packageCode,
      actualPrePackQty: l.actualPrePackQty,
      qcResult: l.qcResult,
      scanPayload: l.scanPayload ?? null,
    }));

    this.recordSaving.set(true);
    this.orderApi
      .recordResults(order.id, {
        employeeId: this.recordEmployeeId()!,
        durationSeconds: (this.recordHours() || 0) * 3600 + (this.recordMinutes() || 0) * 60,
        lines,
      })
      .subscribe({
        next: updated => {
          this.recordSaving.set(false);
          this.recordOpen.set(false);
          this.progressOrder.set(updated);
          this.reload();
          this.messages.add({ severity: 'success', summary: 'Thành công', detail: 'Đã ghi nhận kết quả đóng gói.' });
        },
        error: err => {
          this.recordSaving.set(false);
          this.messages.add({ severity: 'error', summary: 'Lỗi', detail: err.error?.message || 'Ghi nhận thất bại.' });
        },
      });
  }

  // ── Label Printing ────────────────────────────────────────────────────────
  openLabelPrint(order: PackingOrderDto, pkgs: PackingOrderPackageDto[]): void {
    if (!pkgs.length) {
      this.messages.add({ severity: 'warn', summary: 'Chưa chọn tem', detail: 'Chọn ít nhất một mã đóng gói để in tem.' });
      return;
    }

    const alreadyPrinted = pkgs.some(p => p.isPrinted);
    const proceed = () => {
      this.printOrderContext.set(order);
      this.packagesToPrint.set(pkgs);
      this.printOpen.set(true);
    };

    if (alreadyPrinted) {
      this.confirm.confirm({
        header: 'Cảnh báo in lại tem',
        message: 'Có mã đóng gói đã ở trạng thái "Đã in". Bạn có chắc chắn muốn in lại?',
        acceptLabel: 'Vẫn in',
        rejectLabel: 'Hủy',
        accept: proceed,
      });
    } else {
      proceed();
    }
  }

  confirmAndPrintLabels(): void {
    const order = this.printOrderContext();
    const pkgs = this.packagesToPrint();
    if (!order || !pkgs.length) return;

    window.print();
    this.orderApi
      .markPrinted(
        order.id,
        pkgs.map(p => p.id)
      )
      .subscribe({
        next: updated => {
          if (this.editingOrder()?.id === updated.id) this.editingOrder.set(updated);
          if (this.progressOrder()?.id === updated.id) this.progressOrder.set(updated);
          this.reload();
          this.printOpen.set(false);
          this.messages.add({ severity: 'success', summary: 'Đã in tem', detail: `Đã cập nhật trạng thái Đã in cho ${pkgs.length} tem.` });
        },
      });
  }

  // ── Warehouse Docs (Issue Materials / Receive Finished Goods) ─────────────
  openWarehouseDialog(order: PackingOrderDto, mode: 'ISSUE' | 'RECEIPT'): void {
    this.warehouseDocMode.set(mode);
    this.warehouseDocOrderId.set(order.id);
    this.selectedWarehouseId.set(this.warehouseOptions()[0]?.value ?? null);
    this.warehouseDocRemark.set('');
    this.warehouseDocOpen.set(true);
  }

  submitWarehouseDoc(): void {
    const id = this.warehouseDocOrderId();
    const whId = this.selectedWarehouseId();
    if (!id || !whId) return;

    this.warehouseDocBusy.set(true);
    const obs$ =
      this.warehouseDocMode() === 'ISSUE'
        ? this.orderApi.createGoodsIssue(id, whId, null, this.warehouseDocRemark())
        : this.orderApi.createGoodsReceipt(id, whId, null, this.warehouseDocRemark());

    obs$.subscribe({
      next: created => {
        this.warehouseDocBusy.set(false);
        this.warehouseDocOpen.set(false);
        this.orderApi.getById(id).subscribe({
          next: refreshed => {
            if (this.editingOrder()?.id === refreshed.id) this.editingOrder.set(refreshed);
            if (this.progressOrder()?.id === refreshed.id) this.progressOrder.set(refreshed);
          },
        });
        this.reload();
        this.messages.add({
          severity: 'success',
          summary: 'Thành công',
          detail: `Đã tạo chứng từ ${created.documentNo} (${created.lineCount} dòng).`,
        });
      },
      error: err => {
        this.warehouseDocBusy.set(false);
        this.messages.add({ severity: 'error', summary: 'Lỗi', detail: err.error?.message || 'Không thể tạo chứng từ kho.' });
      },
    });
  }

  exportExcel(): void {
    this.orderApi.exportExcel({ keyword: this.searchKeyword() || undefined, status: this.activeStatusFilter() }).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `LenhDongGoi_${new Date().toISOString().slice(0, 10)}.xlsx`;
        a.click();
        URL.revokeObjectURL(url);
      },
      error: () => this.messages.add({ severity: 'error', summary: 'Lỗi', detail: 'Xuất Excel thất bại.' }),
    });
  }
}
