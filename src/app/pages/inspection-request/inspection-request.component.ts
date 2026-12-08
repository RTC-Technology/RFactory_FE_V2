import { CommonModule, formatDate } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ConfirmationService, MenuItem, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { MenuModule } from 'primeng/menu';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { TabsModule } from 'primeng/tabs';
import { TagModule } from 'primeng/tag';
import { Textarea } from 'primeng/textarea';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { forkJoin } from 'rxjs';
import { PermissionAwarePage } from '../../core/auth/permission-aware-page';
import { PERMISSIONS } from '../../core/auth/permissions';
import { AuthService } from '../../core/services/auth.service';
import { EmployeeApiService } from '../../core/services/employee-api.service';
import { I18nService } from '../../core/services/i18n.service';
import { DepartmentApiService } from '../../core/services/organization-api.service';
import { ProductApiService, UnitApiService, UnitConversionApiService } from '../../core/services/product-api.service';
import { ProductionOrderApiService } from '../../core/services/production-order-api.service';
import { InspectionPlanApiService, QualityInspectionRequestApiService, triggerExcelDownload } from '../../core/services/quality-api.service';
import { ProductionOrderOperationDto } from '../../domain/models/production-order.model';
import {
  CreateExecutionFromInspectionRequestDto,
  INSPECTION_EXECUTION_STATUSES,
  INSPECTION_EXECUTION_TYPE,
  INSPECTION_REQUEST_OBJECTS,
  INSPECTION_REQUEST_PRIORITIES,
  INSPECTION_REQUEST_PURPOSES,
  INSPECTION_REQUEST_STATUSES,
  inspectionRequestPriorityOf,
  inspectionRequestStatusOf,
  QualityInspectionRequestDto,
  QualityInspectionRequestFilter,
  QualityInspectionRequestSaveRequest,
  QualityInspectionRequestStatusCounts,
} from '../../domain/models/quality.model';
import { HasPermissionDirective } from '../../shared/directives/has-permission.directive';

@Component({
  selector: 'app-inspection-request',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TableModule,
    TabsModule,
    ButtonModule,
    DialogModule,
    ConfirmDialogModule,
    ToastModule,
    InputTextModule,
    InputNumberModule,
    SelectModule,
    TagModule,
    Textarea,
    CheckboxModule,
    TooltipModule,
    MenuModule,
    HasPermissionDirective,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './inspection-request.component.html',
  styleUrl: './inspection-request.component.scss',
})
export class InspectionRequestComponent extends PermissionAwarePage implements OnInit {
  readonly api = inject(QualityInspectionRequestApiService);
  private readonly productionOrderApi = inject(ProductionOrderApiService);
  private readonly productApi = inject(ProductApiService);
  private readonly unitApi = inject(UnitApiService);
  private readonly unitConversionApi = inject(UnitConversionApiService);
  private readonly departmentApi = inject(DepartmentApiService);
  private readonly employeeApi = inject(EmployeeApiService);
  private readonly inspectionPlanApi = inject(InspectionPlanApiService);
  readonly authService = inject(AuthService);
  private readonly activatedRoute = inject(ActivatedRoute);

  private readonly messages = inject(MessageService);
  private readonly confirm = inject(ConfirmationService);
  readonly i18n = inject(I18nService);
  readonly PERMISSIONS = PERMISSIONS;

  readonly requests = this.api.items;
  readonly loading = this.api.loading;
  readonly exporting = signal(false);

  // Status counts for AMIS tabs
  readonly statusCounts = signal<QualityInspectionRequestStatusCounts>({
    all: 0,
    pending: 0,
    inProgress: 0,
    completed: 0,
    cancelled: 0,
  });

  // Filters
  readonly activeStatusTab = signal<string>('0'); // '0'=All, '1'=Pending, '2'=InProgress, '3'=Completed, '4'=Cancelled
  readonly filterKeyword = signal<string>('');
  readonly filterDatePreset = signal<string>('THIS_YEAR');
  readonly filterFromDate = signal<string>('');
  readonly filterToDate = signal<string>('');
  readonly filterObject = signal<number | null>(null);
  readonly filterDepartmentId = signal<number | null>(null);

  readonly datePresetOptions = [
    { label: 'Tháng này', value: 'THIS_MONTH' },
    { label: 'Năm nay', value: 'THIS_YEAR' },
    { label: 'Hôm nay', value: 'TODAY' },
    { label: 'Tất cả thời gian', value: 'ALL' },
    { label: 'Tùy chọn khoảng ngày', value: 'CUSTOM' },
  ];

  readonly objectFilterOptions = computed(() => [
    { label: 'Đối tượng kiểm tra: Tất cả', value: null },
    ...INSPECTION_REQUEST_OBJECTS.map(o => ({ label: this.i18n.t(o.labelKey), value: o.value })),
  ]);

  readonly departmentFilterOptions = computed(() => [
    { label: 'Đơn vị yêu cầu: Tất cả', value: null },
    ...this.departmentApi.items().map(d => ({ label: d.departmentName, value: d.id })),
  ]);

  // Dropdown options for form
  readonly purposeOptions = computed(() =>
    INSPECTION_REQUEST_PURPOSES.map(p => ({ label: this.i18n.t(p.labelKey), value: p.value }))
  );

  readonly objectOptions = computed(() =>
    INSPECTION_REQUEST_OBJECTS.map(o => ({ label: this.i18n.t(o.labelKey), value: o.value }))
  );

  readonly priorityOptions = computed(() =>
    INSPECTION_REQUEST_PRIORITIES.map(p => ({ label: this.i18n.t(p.labelKey), value: p.value }))
  );

  readonly statusOptions = computed(() =>
    INSPECTION_REQUEST_STATUSES.map(s => ({ label: this.i18n.t(s.labelKey), value: s.value }))
  );

  readonly productionOrderOptions = computed(() =>
    this.productionOrderApi.items().map(po => ({
      label: `${po.orderNo} · ${po.productCode ?? ''} ${po.productName ?? ''}`.trim(),
      value: po.id,
    }))
  );

  readonly productOptions = computed(() =>
    this.productApi.items().map(p => ({
      label: `${p.productCode} · ${p.productName}`,
      value: p.id,
    }))
  );

  readonly unitOptions = computed(() =>
    this.unitApi.items().map(u => ({
      label: u.unitName || u.symbol || u.unitCode,
      value: u.id,
    }))
  );

  readonly departmentOptions = computed(() =>
    this.departmentApi.items().map(d => ({
      label: `${d.departmentCode} · ${d.departmentName}`,
      value: d.id,
    }))
  );

  readonly employeeOptions = computed(() =>
    this.employeeApi.items().map(e => ({
      label: `${e.employeeCode} · ${e.fullName}`,
      value: e.id,
    }))
  );

  readonly executionPlanOptions = computed(() => {
    const req = this.execTargetRequest();
    const plans = this.inspectionPlanApi.items();
    const filtered = req?.productId ? plans.filter(p => p.productId === req.productId) : plans;
    const list = filtered.length > 0 ? filtered : plans;
    return list.map(p => ({ label: `${p.planCode} · ${p.planName}`, value: p.id }));
  });

  readonly executionTypeOptions = computed(() =>
    INSPECTION_EXECUTION_TYPE.map(t => ({ label: this.i18n.t(t.labelKey), value: t.value }))
  );

  readonly executionStatusOptions = computed(() =>
    INSPECTION_EXECUTION_STATUSES.map(s => ({ label: this.i18n.t(s.labelKey), value: s.value }))
  );

  // Operations for selected ProductionOrder when InspectionObject == 2 (Operation)
  readonly availableOperations = signal<ProductionOrderOperationDto[]>([]);
  readonly operationOptions = computed(() =>
    this.availableOperations().map(op => ({
      label: `${op.sequence}. ${op.operationCode} · ${op.operationName}`,
      value: op.id!,
    }))
  );

  // Create / Edit Dialog state
  readonly showFormDialog = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly saving = signal(false);
  readonly formError = signal('');

  form = this._emptyForm();
  newReferenceText = '';

  // View Detail Dialog
  readonly showDetailDialog = signal(false);
  readonly selectedRequest = signal<QualityInspectionRequestDto | null>(null);

  // Create Execution Modal
  readonly showExecDialog = signal(false);
  readonly execTargetRequest = signal<QualityInspectionRequestDto | null>(null);
  readonly creatingExec = signal(false);
  execForm = this._emptyExecForm();

  // Row context menu
  rowMenuItems: MenuItem[] = [];

  private _pendingPoId: number | null = null;
  private _refsLoaded = false;

  constructor() {
    super(PERMISSIONS.inspectionRequest);
  }

  ngOnInit(): void {
    this._applyDatePreset('THIS_YEAR', false);
    this._loadReferenceData();
    this.reload();

    this.activatedRoute.queryParamMap.subscribe(params => {
      const poIdRaw = params.get('productionOrderId');
      const poId = poIdRaw ? Number(poIdRaw) : 0;
      if (poId > 0) {
        if (this._refsLoaded) {
          this._openCreateFromProductionOrder(poId);
        } else {
          this._pendingPoId = poId;
        }
      }
    });
  }

  private _loadReferenceData(): void {
    forkJoin({
      productionOrders: this.productionOrderApi.load(),
      products: this.productApi.load(),
      units: this.unitApi.load(),
      unitConversions: this.unitConversionApi.load(),
      departments: this.departmentApi.load(),
      employees: this.employeeApi.load(),
      inspectionPlans: this.inspectionPlanApi.load(),
    }).subscribe({
      next: () => {
        this._refsLoaded = true;
        if (this._pendingPoId) {
          const poId = this._pendingPoId;
          this._pendingPoId = null;
          this._openCreateFromProductionOrder(poId);
        }
      },
      error: (err: HttpErrorResponse) =>
        this._fail('Không thể tải dữ liệu danh mục tham chiếu.', err),
    });
  }

  private _openCreateFromProductionOrder(poId: number): void {
    this.openCreate();
    this.onProductionOrderChange(poId);
    this.router.navigate([], { relativeTo: this.activatedRoute, queryParams: {}, replaceUrl: true });
  }

  reload(): void {
    const filter = this._buildFilter();
    forkJoin({
      list: this.api.load(filter),
      counts: this.api.getStatusCounts(filter),
    }).subscribe({
      next: ({ counts }) => this.statusCounts.set(counts),
      error: (err: HttpErrorResponse) =>
        this._fail('Không thể tải danh sách yêu cầu kiểm tra chất lượng.', err),
    });
  }

  exportExcel(): void {
    this.exporting.set(true);
    this.api.exportExcel(this._buildFilter()).subscribe({
      next: blob => {
        this.exporting.set(false);
        const stamp = formatDate(new Date(), 'yyyyMMdd_HHmm', 'en-US');
        triggerExcelDownload(blob, `YeuCauKiemTraChatLuong_${stamp}.xlsx`);
        this._ok('Đã xuất danh sách yêu cầu kiểm tra ra file Excel.');
      },
      error: (err: HttpErrorResponse) => {
        this.exporting.set(false);
        this._fail('Không thể xuất file Excel.', err);
      },
    });
  }

  exportDetailExcel(row: QualityInspectionRequestDto): void {
    this.exporting.set(true);
    this.api.exportDetailExcel(row.id).subscribe({
      next: blob => {
        this.exporting.set(false);
        triggerExcelDownload(blob, `YeuCauKTCL_${row.requestNo}.xlsx`);
        this._ok(`Đã xuất phiếu ${row.requestNo} ra file Excel.`);
      },
      error: (err: HttpErrorResponse) => {
        this.exporting.set(false);
        this._fail('Không thể xuất file Excel.', err);
      },
    });
  }

  onStatusTabChange(tabValue: string | number | undefined): void {
    if (tabValue == null) return;
    this.activeStatusTab.set(String(tabValue));
    this.reload();
  }

  onDatePresetChange(preset: string): void {
    this._applyDatePreset(preset, true);
  }

  private _applyDatePreset(preset: string, shouldReload: boolean): void {
    this.filterDatePreset.set(preset);
    const now = new Date();
    if (preset === 'TODAY') {
      const d = formatDate(now, 'yyyy-MM-dd', 'en-US');
      this.filterFromDate.set(d);
      this.filterToDate.set(d);
    } else if (preset === 'THIS_MONTH') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      this.filterFromDate.set(formatDate(start, 'yyyy-MM-dd', 'en-US'));
      this.filterToDate.set(formatDate(end, 'yyyy-MM-dd', 'en-US'));
    } else if (preset === 'THIS_YEAR') {
      const start = new Date(now.getFullYear(), 0, 1);
      const end = new Date(now.getFullYear(), 11, 31);
      this.filterFromDate.set(formatDate(start, 'yyyy-MM-dd', 'en-US'));
      this.filterToDate.set(formatDate(end, 'yyyy-MM-dd', 'en-US'));
    } else if (preset === 'ALL') {
      this.filterFromDate.set('');
      this.filterToDate.set('');
    }
    if (shouldReload && preset !== 'CUSTOM') {
      this.reload();
    }
  }

  private _buildFilter(): QualityInspectionRequestFilter {
    const tab = Number(this.activeStatusTab());
    return {
      keyword: this.filterKeyword().trim() || undefined,
      status: tab > 0 ? tab : null,
      inspectionObject: this.filterObject(),
      requestingDepartmentId: this.filterDepartmentId(),
      fromDate: this.filterFromDate() || undefined,
      toDate: this.filterToDate() || undefined,
    };
  }

  // ─── Form Lifecycle ──────────────────────────────────────────────────────────

  openCreate(): void {
    this.editingId.set(null);
    this.formError.set('');
    this.availableOperations.set([]);
    this.form = this._emptyForm();
    this.newReferenceText = '';

    // Default requester from current logged-in user if matching an employee
    const currentUsername = this.authService.currentUser()?.username?.toLowerCase();
    if (currentUsername) {
      const emp = this.employeeApi.items().find(
        e => e.email?.toLowerCase().startsWith(currentUsername) || e.employeeCode.toLowerCase() === currentUsername
      );
      if (emp) {
        this.form.requesterId = emp.id;
        this.form.requesterName = emp.fullName;
      }
    }

    this.api.getNextCode().subscribe({
      next: code => {
        this.form.requestNo = code;
        this.showFormDialog.set(true);
      },
      error: () => {
        this.showFormDialog.set(true);
      },
    });
  }

  openEdit(row: QualityInspectionRequestDto): void {
    this.editingId.set(row.id);
    this.formError.set('');
    this.newReferenceText = '';

    this.form = {
      requestNo: row.requestNo,
      requestDate: this._toDateInput(row.requestDate) || this._todayStr(),
      status: row.status,
      inspectionPurpose: row.inspectionPurpose,
      inspectionObject: row.inspectionObject,
      productionOrderId: row.productionOrderId ?? null,
      productionOrderNo: row.productionOrderNo ?? null,
      productionOrderOperationId: row.productionOrderOperationId ?? null,
      operationName: row.operationName ?? null,
      statisticTicketNo: row.statisticTicketNo ?? null,
      outsourcingOrderNo: row.outsourcingOrderNo ?? null,
      outsourcingSupplierName: row.outsourcingSupplierName ?? null,
      productId: row.productId ?? null,
      productCode: row.productCode ?? null,
      productName: row.productName ?? null,
      productionDeadline: this._toDateInput(row.productionDeadline),
      lotNo: row.lotNo ?? null,
      expiryDate: this._toDateInput(row.expiryDate),
      requesterId: row.requesterId ?? null,
      requesterName: row.requesterName ?? null,
      requestingDepartmentId: row.requestingDepartmentId ?? null,
      requestingDepartmentName: row.requestingDepartmentName ?? null,
      assigneeId: row.assigneeId ?? null,
      assigneeName: row.assigneeName ?? null,
      inspectionDueDate: this._toDateInput(row.inspectionDueDate) || this._todayStr(),
      priority: row.priority,
      requestedQuantity: row.requestedQuantity,
      unitId: row.unitId ?? null,
      unitName: row.unitName ?? null,
      baseUnitId: row.baseUnitId ?? null,
      baseUnitName: row.baseUnitName ?? null,
      conversionRate: row.conversionRate ?? 1,
      conversionFormula: row.conversionFormula ?? '*',
      convertedQuantity: row.convertedQuantity ?? row.requestedQuantity,
      allowMultipleExecutions: row.allowMultipleExecutions,
      description: row.description ?? null,
      references: [...(row.references ?? [])],
    };

    if (row.productionOrderId) {
      this._loadOperationsForOrder(row.productionOrderId);
    } else {
      this.availableOperations.set([]);
    }

    this.showFormDialog.set(true);
  }

  openDetail(row: QualityInspectionRequestDto): void {
    this.api.getById(row.id).subscribe({
      next: detail => {
        this.selectedRequest.set(detail);
        this.showDetailDialog.set(true);
      },
      error: (err: HttpErrorResponse) =>
        this._fail('Không thể tải chi tiết yêu cầu kiểm tra.', err),
    });
  }

  onPurposeChange(purpose: number): void {
    this.form.inspectionPurpose = purpose;
    if (purpose === 1) {
      this.form.outsourcingOrderNo = null;
      this.form.outsourcingSupplierName = null;
    } else {
      this.form.productionOrderId = null;
      this.form.productionOrderNo = null;
      this.form.productionOrderOperationId = null;
      this.form.operationName = null;
      this.form.statisticTicketNo = null;
      this.form.inspectionObject = 1;
      this.availableOperations.set([]);
    }
  }

  onProductionOrderChange(poId: number | null): void {
    this.form.productionOrderId = poId;
    this.form.productionOrderOperationId = null;
    this.form.operationName = null;
    this.availableOperations.set([]);

    if (!poId) {
      this.form.productionOrderNo = null;
      return;
    }

    const po = this.productionOrderApi.items().find(x => x.id === poId);
    if (po) {
      this.form.productionOrderNo = po.orderNo;
      this.form.productId = po.productId;
      this.form.productCode = po.productCode ?? null;
      this.form.productName = po.productName ?? null;
      this.form.productionDeadline = this._toDateInput(po.plannedEndDate);
      this.form.lotNo = po.batchNo ?? this.form.lotNo;
      if (po.unitId) {
        this.form.unitId = po.unitId;
        this.form.unitName = po.unitName ?? this._unitName(po.unitId);
      }
      if (!this.form.requestedQuantity) {
        this.form.requestedQuantity = po.completedQuantity > 0 ? po.completedQuantity : po.plannedQuantity;
      }
      this._addReferenceChip(po.orderNo);
      this._syncProductBaseUnit(po.productId);
    }

    this._loadOperationsForOrder(poId);
  }

  private _loadOperationsForOrder(poId: number): void {
    this.productionOrderApi.getById(poId).subscribe({
      next: detail => {
        this.availableOperations.set(detail.operations ?? []);
      },
      error: () => {
        this.availableOperations.set([]);
      },
    });
  }

  onOperationChange(opId: number | null): void {
    this.form.productionOrderOperationId = opId;
    const op = this.availableOperations().find(o => o.id === opId);
    this.form.operationName = op ? `${op.operationCode} · ${op.operationName}` : null;
  }

  onProductChange(productId: number | null): void {
    this.form.productId = productId;
    const prod = this.productApi.items().find(p => p.id === productId);
    if (prod) {
      this.form.productCode = prod.productCode;
      this.form.productName = prod.productName;
      if (!this.form.unitId && prod.defaultUnitId) {
        this.form.unitId = prod.defaultUnitId;
        this.form.unitName = this._unitName(prod.defaultUnitId);
      }
      this._syncProductBaseUnit(prod.id);
    }
  }

  onUnitChange(unitId: number | null): void {
    this.form.unitId = unitId;
    this.form.unitName = unitId ? this._unitName(unitId) : null;
    this._recalculateConversion();
  }

  onQuantityChange(qty: number | null): void {
    this.form.requestedQuantity = qty ?? 0;
    this._recalculateConversion();
  }

  onStatisticTicketBlur(): void {
    if (this.form.statisticTicketNo?.trim()) {
      this._addReferenceChip(this.form.statisticTicketNo.trim());
    }
  }

  onOutsourcingOrderBlur(): void {
    if (this.form.outsourcingOrderNo?.trim()) {
      this._addReferenceChip(this.form.outsourcingOrderNo.trim());
    }
  }

  addCustomReference(): void {
    const val = this.newReferenceText.trim();
    if (!val) return;
    this._addReferenceChip(val);
    this.newReferenceText = '';
  }

  removeReference(ref: string): void {
    this.form.references = (this.form.references ?? []).filter(r => r !== ref);
  }

  private _addReferenceChip(ref: string): void {
    const list = this.form.references ?? [];
    if (!list.includes(ref)) {
      this.form.references = [...list, ref];
    }
  }

  private _syncProductBaseUnit(productId: number | null | undefined): void {
    if (!productId) return;
    const prod = this.productApi.items().find(p => p.id === productId);
    if (prod?.defaultUnitId) {
      this.form.baseUnitId = prod.defaultUnitId;
      this.form.baseUnitName = this._unitName(prod.defaultUnitId);
      if (!this.form.unitId) {
        this.form.unitId = prod.defaultUnitId;
        this.form.unitName = this.form.baseUnitName;
      }
    }
    this._recalculateConversion();
  }

  private _recalculateConversion(): void {
    const qty = this.form.requestedQuantity || 0;
    const fromId = this.form.unitId;
    const toId = this.form.baseUnitId;

    if (!fromId || !toId || fromId === toId) {
      this.form.conversionRate = 1;
      this.form.conversionFormula = '*';
      this.form.convertedQuantity = qty;
      return;
    }

    const conv = this.unitConversionApi.items().find(
      c => c.fromUnitId === fromId && c.toUnitId === toId && c.isActive !== false
    );

    if (conv) {
      if (conv.formulaType === 2 && (conv.divideValue ?? 0) > 0) {
        this.form.conversionFormula = '/';
        this.form.conversionRate = conv.divideValue!;
        this.form.convertedQuantity = Number((qty / conv.divideValue!).toFixed(4));
      } else {
        const rate = conv.multiplyValue ?? 1;
        this.form.conversionFormula = '*';
        this.form.conversionRate = rate;
        this.form.convertedQuantity = Number((qty * rate).toFixed(4));
      }
    } else {
      this.form.conversionRate = 1;
      this.form.conversionFormula = '*';
      this.form.convertedQuantity = qty;
    }
  }

  save(): void {
    const err = this._validateForm();
    if (err) {
      this.formError.set(err);
      return;
    }

    // Sync display names for selected IDs
    const reqEmp = this.employeeApi.items().find(e => e.id === this.form.requesterId);
    if (reqEmp) this.form.requesterName = reqEmp.fullName;

    const assEmp = this.employeeApi.items().find(e => e.id === this.form.assigneeId);
    if (assEmp) this.form.assigneeName = assEmp.fullName;

    const dept = this.departmentApi.items().find(d => d.id === this.form.requestingDepartmentId);
    if (dept) this.form.requestingDepartmentName = dept.departmentName;

    this.saving.set(true);
    this.formError.set('');

    const id = this.editingId();
    const obs$ = id ? this.api.update(id, this.form) : this.api.create(this.form);

    obs$.subscribe({
      next: () => {
        this.saving.set(false);
        this.showFormDialog.set(false);
        this.reload();
        this._ok(id ? 'Đã cập nhật yêu cầu kiểm tra chất lượng.' : 'Đã tạo yêu cầu kiểm tra chất lượng.');
      },
      error: (httpErr: HttpErrorResponse) => {
        this.saving.set(false);
        this.formError.set(httpErr.error?.message || 'Lưu yêu cầu kiểm tra chất lượng thất bại.');
      },
    });
  }

  private _validateForm(): string {
    if (!this.form.requestNo?.trim()) return 'Số phiếu yêu cầu không được để trống.';
    if (!this.form.requestDate) return 'Ngày yêu cầu không được để trống.';
    if (!this.form.inspectionDueDate) return 'Hạn kiểm tra không được để trống.';
    if (!this.form.requesterId) return 'Vui lòng chọn Người yêu cầu.';
    if (!this.form.assigneeId) return 'Vui lòng chọn Người nhận yêu cầu.';

    if (this.form.inspectionPurpose === 1) {
      if (!this.form.productionOrderId) return 'Vui lòng chọn Lệnh sản xuất.';
      if (this.form.inspectionObject === 2 && !this.form.productionOrderOperationId) {
        return 'Vui lòng chọn Công đoạn cần kiểm tra.';
      }
    } else {
      if (!this.form.outsourcingOrderNo?.trim()) return 'Vui lòng nhập Đơn thuê gia công.';
      if (!this.form.productId) return 'Vui lòng chọn Sản phẩm.';
    }

    return '';
  }

  // ─── Row Menu & Actions ──────────────────────────────────────────────────────

  prepareRowMenu(row: QualityInspectionRequestDto): void {
    const items: MenuItem[] = [];

    if (this.canEdit()) {
      items.push({
        label: 'Sửa',
        icon: 'pi pi-pencil',
        command: () => this.openEdit(row),
      });
    }

    if (this.authService.hasPermission(PERMISSIONS.inspectionExecution.add) && row.status !== 4) {
      const blockedBySingle = !row.allowMultipleExecutions && row.activeExecutionCount > 0;
      items.push({
        label: blockedBySingle ? 'Đã lập phiếu KT (không lặp lại)' : 'Tạo phiếu kiểm tra',
        icon: 'pi pi-file-plus',
        disabled: blockedBySingle,
        command: () => this.openCreateExecution(row),
      });
    }

    if (this.canEdit()) {
      items.push({
        label: 'Chuyển trạng thái',
        icon: 'pi pi-sync',
        items: [
          {
            label: 'Chưa thực hiện',
            disabled: row.status === 1,
            command: () => this.changeStatus(row, 1),
          },
          {
            label: 'Đang thực hiện',
            disabled: row.status === 2,
            command: () => this.changeStatus(row, 2),
          },
          {
            label: 'Đã hoàn thành',
            disabled: row.status === 3,
            command: () => this.changeStatus(row, 3),
          },
          {
            label: 'Hủy bỏ',
            disabled: row.status === 4,
            command: () => this.changeStatus(row, 4),
          },
        ],
      });
    }

    if (this.canDelete()) {
      items.push({ separator: true });
      items.push({
        label: 'Xóa',
        icon: 'pi pi-trash',
        styleClass: 'text-red-500',
        command: () => this.askDelete(row),
      });
    }

    this.rowMenuItems = items;
  }

  changeStatus(row: QualityInspectionRequestDto, newStatus: number): void {
    this.api.changeStatus(row.id, newStatus).subscribe({
      next: () => {
        this.reload();
        if (this.selectedRequest()?.id === row.id) {
          this.api.getById(row.id).subscribe(d => this.selectedRequest.set(d));
        }
        this._ok(`Đã chuyển trạng thái phiếu ${row.requestNo}.`);
      },
      error: (err: HttpErrorResponse) =>
        this._fail('Không thể chuyển trạng thái yêu cầu.', err),
    });
  }

  askDelete(row: QualityInspectionRequestDto): void {
    this.confirm.confirm({
      header: 'Xác nhận xóa',
      message: `Bạn có chắc muốn xóa yêu cầu kiểm tra "${row.requestNo}"? Thao tác này không thể hoàn tác.`,
      acceptLabel: 'Xóa',
      rejectLabel: 'Hủy',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-text',
      accept: () =>
        this.api.remove(row.id).subscribe({
          next: () => {
            this.reload();
            this._ok(`Đã xóa yêu cầu ${row.requestNo}.`);
          },
          error: (err: HttpErrorResponse) =>
            this._fail('Không thể xóa yêu cầu kiểm tra.', err),
        }),
    });
  }

  // ─── Create Execution from Request ───────────────────────────────────────────

  openCreateExecution(row: QualityInspectionRequestDto): void {
    this.execTargetRequest.set(row);
    const matchingPlan = this.inspectionPlanApi.items().find(p => p.productId === row.productId);
    this.execForm = {
      executionNo: '',
      inspectionPlanId: matchingPlan?.id ?? null,
      inspectionType: row.inspectionObject === 2 ? 2 : 4,
      sampleSize: row.requestedQuantity || null,
      lotNo: row.lotNo ?? null,
      serialNo: null,
      inspectorId: row.assigneeId ?? null,
      status: 1,
      remark: row.description ?? null,
    };
    this.showExecDialog.set(true);
  }

  submitCreateExecution(): void {
    const req = this.execTargetRequest();
    if (!req) return;

    this.creatingExec.set(true);
    this.api.createExecution(req.id, this.execForm).subscribe({
      next: res => {
        this.creatingExec.set(false);
        this.showExecDialog.set(false);
        this._ok(`Đã lập phiếu kiểm tra ${res.execution.executionNo}.`);
        this.reload();

        if (res.suggestedRequestStatus && res.suggestedStatusReason) {
          this.confirm.confirm({
            header: 'Cập nhật trạng thái yêu cầu',
            message: res.suggestedStatusReason,
            acceptLabel: 'Đồng ý chuyển',
            rejectLabel: 'Giữ nguyên',
            accept: () => this.changeStatus(req, res.suggestedRequestStatus!),
          });
        }
      },
      error: (err: HttpErrorResponse) => {
        this.creatingExec.set(false);
        this._fail('Không thể lập phiếu kiểm tra chất lượng.', err);
      },
    });
  }

  // ─── Display Helpers ─────────────────────────────────────────────────────────

  statusMeta(status: number) {
    return inspectionRequestStatusOf(status);
  }

  priorityMeta(priority: number) {
    return inspectionRequestPriorityOf(priority);
  }

  executionStatusLabel(status: number): string {
    const s = INSPECTION_EXECUTION_STATUSES.find(x => x.value === status);
    return s ? this.i18n.t(s.labelKey) : String(status);
  }

  private _unitName(unitId: number): string {
    const u = this.unitApi.items().find(x => x.id === unitId);
    return u ? u.unitName || u.symbol || u.unitCode : '';
  }

  private _todayStr(): string {
    return formatDate(new Date(), 'yyyy-MM-dd', 'en-US');
  }

  private _toDateInput(val?: string | null): string | null {
    if (!val) return null;
    const d = new Date(val);
    return isNaN(d.getTime()) ? null : formatDate(d, 'yyyy-MM-dd', 'en-US');
  }

  private _emptyForm(): QualityInspectionRequestSaveRequest {
    const today = this._todayStr();
    return {
      requestNo: '',
      requestDate: today,
      status: 1,
      inspectionPurpose: 1,
      inspectionObject: 1,
      productionOrderId: null,
      productionOrderNo: null,
      productionOrderOperationId: null,
      operationName: null,
      statisticTicketNo: null,
      outsourcingOrderNo: null,
      outsourcingSupplierName: null,
      productId: null,
      productCode: null,
      productName: null,
      productionDeadline: null,
      lotNo: null,
      expiryDate: null,
      requesterId: null,
      requesterName: null,
      requestingDepartmentId: null,
      requestingDepartmentName: null,
      assigneeId: null,
      assigneeName: null,
      inspectionDueDate: today,
      priority: 2,
      requestedQuantity: 0,
      unitId: null,
      unitName: null,
      baseUnitId: null,
      baseUnitName: null,
      conversionRate: 1,
      conversionFormula: '*',
      convertedQuantity: 0,
      allowMultipleExecutions: false,
      description: null,
      references: [],
    };
  }

  private _emptyExecForm(): CreateExecutionFromInspectionRequestDto {
    return {
      executionNo: '',
      inspectionPlanId: null,
      inspectionType: 4,
      sampleSize: null,
      lotNo: null,
      serialNo: null,
      inspectorId: null,
      status: 1,
      remark: null,
    };
  }

  private _ok(detail: string): void {
    this.messages.add({ severity: 'success', summary: this.i18n.t('common.success'), detail, life: 2800 });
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
