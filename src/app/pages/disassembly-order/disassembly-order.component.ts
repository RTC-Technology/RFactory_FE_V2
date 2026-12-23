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
import { DetailedProductionPlanApiService } from '../../core/services/detailed-production-plan-api.service';
import {
  DisassemblyBomApiService,
  DisassemblyOrderApiService,
  DisassemblyStatisticApiService,
} from '../../core/services/disassembly-api.service';
import { EmployeeApiService } from '../../core/services/employee-api.service';
import { MachineApiService } from '../../core/services/equipment-api.service';
import { FactoryApiService } from '../../core/services/master-data-api.service';
import { ProductApiService, UnitApiService } from '../../core/services/product-api.service';
import { SaleOrderApiService } from '../../core/services/production-api.service';
import { ProductionOrderApiService } from '../../core/services/production-order-api.service';
import { ShiftApiService } from '../../core/services/shift-api.service';
import { SystemSettingApiService } from '../../core/services/system-setting-api.service';
import { WarehouseApiService } from '../../core/services/warehouse-api.service';
import {
  ComputeOrderFromDemandLineRequest,
  DISASSEMBLY_STATUS_MAP,
  DisassemblyBomDto,
  DisassemblyOrderDto,
  DisassemblyOrderStatusCountsDto,
  DisassemblySourceDemandLineDto,
  DisassemblyStatisticLineDto,
  SaveDisassemblyOrderRequest,
  SaveDisassemblyOrderSourceItemRequest,
} from '../../domain/models/disassembly.model';
import { MasterProductionPlanDto } from '../../domain/models/detailed-production-plan.model';

interface DemandDraftRow {
  selected: boolean;
  line: DisassemblySourceDemandLineDto;
  requestedQty: number;
  selectedBomId: number | null;
}

@Component({
  selector: 'app-disassembly-order',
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
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './disassembly-order.component.html',
  styleUrl: './disassembly-order.component.scss',
})
export class DisassemblyOrderComponent extends PermissionAwarePage implements OnInit {
  private readonly orderApi = inject(DisassemblyOrderApiService);
  private readonly bomApi = inject(DisassemblyBomApiService);
  private readonly statApi = inject(DisassemblyStatisticApiService);
  private readonly salesOrderApi = inject(SaleOrderApiService);
  private readonly mppApi = inject(DetailedProductionPlanApiService);
  private readonly prodOrderApi = inject(ProductionOrderApiService);
  private readonly factoryApi = inject(FactoryApiService);
  private readonly employeeApi = inject(EmployeeApiService);
  private readonly productApi = inject(ProductApiService);
  private readonly unitApi = inject(UnitApiService);
  private readonly warehouseApi = inject(WarehouseApiService);
  private readonly shiftApi = inject(ShiftApiService);
  private readonly machineApi = inject(MachineApiService);
  private readonly settingApi = inject(SystemSettingApiService);
  private readonly messages = inject(MessageService);
  private readonly confirm = inject(ConfirmationService);

  readonly orders = this.orderApi.items;
  readonly loading = this.orderApi.loading;
  readonly enabledSetting = signal<boolean>(true);
  readonly masterPlans = signal<MasterProductionPlanDto[]>([]);
  readonly activeBoms = signal<DisassemblyBomDto[]>([]);
  readonly selectedOrder = signal<DisassemblyOrderDto | null>(null);
  readonly bottomTab = signal<'source' | 'recovered'>('source');
  readonly statusCounts = signal<DisassemblyOrderStatusCountsDto>({
    all: 0,
    notStarted: 0,
    inProgress: 0,
    completed: 0,
    paused: 0,
    cancelled: 0,
  });

  // Filters
  activeStatusFilter = signal<number | null>(null);
  searchKeyword = signal<string>('');
  filterSourceType = signal<string | null>(null);
  filterFactoryId = signal<number | null>(null);

  readonly statusTabs: Array<{ label: string; value: number | null; countKey: keyof DisassemblyOrderStatusCountsDto }> = [
    { label: 'Tất cả', value: null, countKey: 'all' },
    { label: 'Chưa thực hiện', value: 1, countKey: 'notStarted' },
    { label: 'Đang thực hiện', value: 2, countKey: 'inProgress' },
    { label: 'Đã hoàn thành', value: 3, countKey: 'completed' },
    { label: 'Tạm dừng', value: 4, countKey: 'paused' },
    { label: 'Hủy bỏ', value: 5, countKey: 'cancelled' },
  ];

  readonly sourceTypeOptions = [
    { label: 'Khác (Thủ công)', value: 'MANUAL' },
    { label: 'Đơn đặt hàng', value: 'SALES_ORDER' },
    { label: 'Kế hoạch sản xuất tổng thể', value: 'MASTER_PLAN' },
    { label: 'Lệnh sản xuất', value: 'PRODUCTION_ORDER' },
  ];

  readonly priorityOptions = [
    { label: 'Thấp', value: 1 },
    { label: 'Vừa', value: 2 },
    { label: 'Cao', value: 3 },
  ];

  readonly statusDropdownOptions = [
    { label: 'Chưa thực hiện', value: 1 },
    { label: 'Đang thực hiện', value: 2 },
    { label: 'Đã hoàn thành', value: 3 },
    { label: 'Tạm dừng', value: 4 },
    { label: 'Hủy bỏ', value: 5 },
  ];

  readonly issueStatusOptions = [
    { label: 'Chưa nhận', value: 0 },
    { label: 'Đang nhận', value: 1 },
    { label: 'Đã nhận đủ', value: 2 },
  ];

  readonly opStatusOptions = [
    { label: 'Chưa thực hiện', value: 1 },
    { label: 'Đang thực hiện', value: 2 },
    { label: 'Đã hoàn thành', value: 3 },
  ];

  // Lookups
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
  readonly warehouseOptions = computed(() =>
    this.warehouseApi.items().map(w => ({ label: `${w.warehouseCode} - ${w.warehouseName}`, value: w.id }))
  );
  readonly shiftOptions = computed(() =>
    this.shiftApi.items().map(s => ({ label: s.shiftName, value: s.id }))
  );
  readonly machineOptions = computed(() =>
    this.machineApi.items().map(m => ({ label: `${m.machineCode} - ${m.machineName}`, value: m.id }))
  );

  readonly sourceDocOptions = computed(() => {
    switch (this.formSourceType()) {
      case 'SALES_ORDER':
        return this.salesOrderApi.items().map(s => ({ label: `${s.orderNo} (${s.orderDate?.slice(0, 10)})`, value: s.id }));
      case 'MASTER_PLAN':
        return this.masterPlans().map(p => ({ label: `${p.planCode} - ${p.planName}`, value: p.id }));
      case 'PRODUCTION_ORDER':
        return this.prodOrderApi.items().map(m => ({ label: `${m.orderNo} - ${m.productName ?? 'SP #' + m.productId}`, value: m.id }));
      default:
        return [];
    }
  });

  // Order Form Dialog
  readonly formOpen = signal<boolean>(false);
  readonly editingOrder = signal<DisassemblyOrderDto | null>(null);
  readonly formSaving = signal<boolean>(false);
  readonly formError = signal<string>('');
  readonly formTab = signal<'source' | 'recovered'>('source');

  formOrderNo = signal<string>('');
  formOrderDate = signal<string>(new Date().toISOString().slice(0, 10));
  formSourceType = signal<string>('MANUAL');
  selectedSourceDocIds = signal<number[]>([]);
  formFactoryId = signal<number | null>(null);
  formAssigneeId = signal<number | null>(null);
  formDurationHours = signal<number>(4);
  formDurationMins = signal<number>(0);
  formDueDate = signal<string>('');
  formPriority = signal<number>(2);
  formDescription = signal<string>('');
  formSourceItems = signal<SaveDisassemblyOrderSourceItemRequest[]>([]);

  // 3-step Source Demand Wizard modal
  readonly demandWizardOpen = signal<boolean>(false);
  readonly demandRows = signal<DemandDraftRow[]>([]);
  readonly demandBusy = signal<boolean>(false);

  // Progress Dashboard Dialog
  readonly progressOpen = signal<boolean>(false);
  readonly progressOrder = signal<DisassemblyOrderDto | null>(null);
  readonly progressTab = signal<'source' | 'recovered' | 'operations' | 'stats'>('source');

  // Quick Statistic Modal
  readonly statOpen = signal<boolean>(false);
  readonly statSaving = signal<boolean>(false);
  statTicketNo = signal<string>('');
  statTrackOperator = signal<boolean>(true);
  statTrackMachine = signal<boolean>(false);
  statShiftId = signal<number | null>(null);
  statRecorderId = signal<number | null>(null);
  statStartTime = signal<string>(new Date().toISOString().slice(0, 16));
  statEndTime = signal<string>(new Date().toISOString().slice(0, 16));
  statDowntimeMins = signal<number>(0);
  statRemark = signal<string>('');
  statLines = signal<DisassemblyStatisticLineDto[]>([]);

  // Warehouse Doc Modal
  readonly warehouseDocOpen = signal<boolean>(false);
  readonly warehouseDocMode = signal<'ISSUE' | 'RECEIPT'>('ISSUE');
  readonly warehouseDocOrderId = signal<number | null>(null);
  readonly selectedWarehouseId = signal<number | null>(null);
  readonly warehouseDocRemark = signal<string>('');
  readonly warehouseDocBusy = signal<boolean>(false);

  constructor() {
    super(PERMISSIONS.disassemblyOrder);
  }

  ngOnInit(): void {
    this.factoryApi.load().subscribe();
    this.employeeApi.load().subscribe();
    this.productApi.load().subscribe();
    this.unitApi.load().subscribe();
    this.warehouseApi.load().subscribe();
    this.shiftApi.load().subscribe();
    this.machineApi.load().subscribe();
    this.salesOrderApi.load().subscribe();
    this.prodOrderApi.load().subscribe();
    this.mppApi.getMasterPlans().subscribe({ next: p => this.masterPlans.set(p) });
    this.bomApi.load({ isActive: true }).subscribe({ next: b => this.activeBoms.set(b) });
    this.settingApi.getActiveDisassemblySettings().subscribe({ next: s => this.enabledSetting.set(s.enableManagement) });
    this.reload();
  }

  reload(): void {
    const filter = {
      keyword: this.searchKeyword() || undefined,
      status: this.activeStatusFilter(),
      sourceType: this.filterSourceType(),
      factoryId: this.filterFactoryId(),
    };
    this.orderApi.load(filter).subscribe({
      next: rows => {
        const cur = this.selectedOrder();
        this.selectedOrder.set(cur ? rows.find(r => r.id === cur.id) ?? rows[0] ?? null : rows[0] ?? null);
      },
    });
    this.orderApi.getStatusCounts(filter).subscribe({ next: c => this.statusCounts.set(c) });
  }

  statusMeta(status: number) {
    return DISASSEMBLY_STATUS_MAP[status] ?? { label: `#${status}`, severity: 'secondary' as const };
  }

  sourceTypeLabel(type: string): string {
    return this.sourceTypeOptions.find(o => o.value === type)?.label ?? type;
  }

  bomsForSourceProduct(productId: number) {
    return this.activeBoms()
      .filter(b => b.sourceProductId === productId)
      .map(b => ({ label: `${b.bomCode} - ${b.bomName}`, value: b.id }));
  }

  // Preview recovered items from currently chosen BOMs in Create/Edit form
  readonly previewRecoveredItems = computed(() => {
    const list: Array<{ sourceProductName: string; productName: string; nature: number; rateOrQty: number; plannedQty: number }> = [];
    for (const src of this.formSourceItems()) {
      const bom = this.activeBoms().find(b => b.id === src.disassemblyBomId);
      const srcProd = this.productApi.items().find(p => p.id === src.sourceProductId);
      if (!bom) continue;
      const lossFactor = Math.max(0, 1 - (bom.lossRatePercent || 0) / 100);
      for (const o of bom.outputs) {
        const planned = bom.bomType === 2
          ? Number(((src.sourceQty || 0) * o.fixedQuantity).toFixed(4))
          : Number(((src.sourceQty || 0) * lossFactor * (o.recoveryRatePercent / 100)).toFixed(4));
        list.push({
          sourceProductName: srcProd?.productName ?? `#${src.sourceProductId}`,
          productName: `${o.recoveredProductCode ?? ''} - ${o.recoveredProductName ?? ''}`,
          nature: o.outputNature,
          rateOrQty: bom.bomType === 2 ? o.fixedQuantity : o.recoveryRatePercent,
          plannedQty: planned,
        });
      }
    }
    return list;
  });

  openCreate(): void {
    this.editingOrder.set(null);
    this.formError.set('');
    this.formTab.set('source');
    this.formOrderNo.set('');
    this.formOrderDate.set(new Date().toISOString().slice(0, 10));
    this.formSourceType.set('MANUAL');
    this.selectedSourceDocIds.set([]);
    this.formFactoryId.set(null);
    this.formAssigneeId.set(null);
    this.formDurationHours.set(4);
    this.formDurationMins.set(0);
    this.formDueDate.set('');
    this.formPriority.set(2);
    this.formDescription.set('');
    this.formSourceItems.set([]);
    this.formOpen.set(true);

    this.orderApi.getNextCode().subscribe({
      next: c => {
        if (!this.editingOrder() && !this.formOrderNo()) this.formOrderNo.set(c);
      },
    });
  }

  openEdit(order: DisassemblyOrderDto): void {
    this.orderApi.getById(order.id).subscribe({
      next: full => {
        this.editingOrder.set(full);
        this.formError.set('');
        this.formTab.set('source');
        this.formOrderNo.set(full.orderNo);
        this.formOrderDate.set(full.orderDate.slice(0, 10));
        this.formSourceType.set(full.sourceType);
        this.selectedSourceDocIds.set([]);
        this.formFactoryId.set(full.factoryId ?? null);
        this.formAssigneeId.set(full.assigneeEmployeeId ?? null);
        this.formDurationHours.set(Math.floor(full.durationMinutes / 60));
        this.formDurationMins.set(full.durationMinutes % 60);
        this.formDueDate.set(full.dueDate ? full.dueDate.slice(0, 10) : '');
        this.formPriority.set(full.priority);
        this.formDescription.set(full.description ?? '');
        this.formSourceItems.set(
          full.sourceItems.map((s, idx) => ({
            sourceDocType: s.sourceDocType ?? null,
            sourceDocId: s.sourceDocId ?? null,
            sourceDocNo: s.sourceDocNo ?? null,
            sourceProductId: s.sourceProductId,
            unitId: s.unitId,
            conversionRate: 1,
            conversionFormula: '*',
            sourceQty: s.sourceQty,
            disassemblyBomId: s.disassemblyBomId ?? null,
            sortOrder: idx + 1,
          }))
        );
        this.formOpen.set(true);
      },
    });
  }

  openDemandWizard(): void {
    const type = this.formSourceType();
    const ids = this.selectedSourceDocIds();
    if (type === 'MANUAL' || !ids.length) {
      this.formError.set('Chọn ít nhất một chứng từ nguồn trước khi lấy nhu cầu tháo dỡ.');
      return;
    }
    this.demandBusy.set(true);
    this.orderApi.getSourceDemands(type, ids).subscribe({
      next: lines => {
        this.demandBusy.set(false);
        this.demandRows.set(
          lines.map(l => ({
            selected: l.candidateBoms.length > 0,
            line: l,
            requestedQty: l.demandQty,
            selectedBomId: l.candidateBoms[0]?.id ?? null,
          }))
        );
        this.demandWizardOpen.set(true);
      },
      error: err => {
        this.demandBusy.set(false);
        this.formError.set(err.error?.message || 'Không lấy được nhu cầu từ chứng từ nguồn.');
      },
    });
  }

  applyDemandWizard(): void {
    const picked: ComputeOrderFromDemandLineRequest[] = this.demandRows()
      .filter(r => r.selected && r.selectedBomId && r.requestedQty > 0)
      .map(r => ({
        sourceDocType: r.line.sourceDocType,
        sourceDocId: r.line.sourceDocId,
        sourceDocNo: r.line.sourceDocNo,
        recoveredProductId: r.line.recoveredProductId,
        requestedRecoveredQty: r.requestedQty,
        disassemblyBomId: r.selectedBomId!,
        dueDate: r.line.dueDate ?? null,
      }));

    if (!picked.length) {
      this.messages.add({ severity: 'warn', summary: 'Thiếu dữ liệu', detail: 'Chọn ít nhất một dòng có BOM tháo dỡ.' });
      return;
    }

    this.demandBusy.set(true);
    this.orderApi.computeFromDemands(this.formSourceType(), picked).subscribe({
      next: draft => {
        this.demandBusy.set(false);
        this.demandWizardOpen.set(false);
        this.formSourceItems.set(draft.sourceItems);
        if (draft.dueDate) this.formDueDate.set(draft.dueDate.slice(0, 10));
        if (draft.durationMinutes > 0) {
          this.formDurationHours.set(Math.floor(draft.durationMinutes / 60));
          this.formDurationMins.set(draft.durationMinutes % 60);
        }
        if (draft.description) this.formDescription.set(draft.description);
      },
      error: err => {
        this.demandBusy.set(false);
        this.messages.add({ severity: 'error', summary: 'Lỗi', detail: err.error?.message || 'Tính toán thất bại.' });
      },
    });
  }

  addManualSourceRow(): void {
    this.formSourceItems.update(list => [
      ...list,
      {
        sourceDocType: 'MANUAL',
        sourceProductId: 0,
        unitId: 0,
        conversionRate: 1,
        conversionFormula: '*',
        sourceQty: 1,
        disassemblyBomId: null,
        sortOrder: list.length + 1,
      },
    ]);
  }

  removeSourceRow(index: number): void {
    this.formSourceItems.update(list => list.filter((_, i) => i !== index));
  }

  updateSourceItemField(index: number, patch: Partial<SaveDisassemblyOrderSourceItemRequest>): void {
    this.formSourceItems.update(list =>
      list.map((s, i) => (i === index ? { ...s, ...patch } : s))
    );
  }

  onManualSourceProductChanged(index: number, prodId: number): void {
    const prod = this.productApi.items().find(p => p.id === prodId);
    const defaultBom = this.activeBoms().find(b => b.sourceProductId === prodId && b.isDefault)
      ?? this.activeBoms().find(b => b.sourceProductId === prodId);
    this.formSourceItems.update(list =>
      list.map((s, i) =>
        i === index
          ? {
              ...s,
              sourceProductId: prodId,
              unitId: defaultBom?.sourceUnitId ?? prod?.defaultUnitId ?? 0,
              disassemblyBomId: defaultBom?.id ?? null,
            }
          : s
      )
    );
  }

  saveOrder(): void {
    const valid = this.formSourceItems().filter(s => s.sourceProductId > 0 && s.unitId > 0 && s.sourceQty > 0);
    if (!valid.length) {
      this.formError.set('Cần ít nhất 1 dòng Sản phẩm tháo dỡ có sản phẩm, ĐVT và số lượng > 0.');
      return;
    }
    if (this.formSourceItems().some(s => s.sourceProductId > 0 && s.sourceQty <= 0)) {
      this.formError.set('Số lượng sản phẩm cần tháo dỡ phải lớn hơn 0.');
      return;
    }

    const body: SaveDisassemblyOrderRequest = {
      orderNo: this.formOrderNo().trim() || null,
      orderDate: this.formOrderDate(),
      sourceType: this.formSourceType(),
      factoryId: this.formFactoryId(),
      assigneeEmployeeId: this.formAssigneeId(),
      durationMinutes: (this.formDurationHours() || 0) * 60 + (this.formDurationMins() || 0),
      dueDate: this.formDueDate() || null,
      priority: this.formPriority(),
      status: this.editingOrder()?.status ?? 1,
      approvalStatus: this.editingOrder()?.approvalStatus ?? 1,
      description: this.formDescription().trim() || null,
      sourceItems: valid,
    };

    this.formSaving.set(true);
    this.formError.set('');
    const edit = this.editingOrder();
    const obs$ = edit ? this.orderApi.update(edit.id, body) : this.orderApi.create(body);
    obs$.subscribe({
      next: saved => {
        this.formSaving.set(false);
        this.formOpen.set(false);
        this.selectedOrder.set(saved);
        this.reload();
        this.messages.add({ severity: 'success', summary: 'Thành công', detail: `Đã lưu lệnh tháo dỡ ${saved.orderNo}.` });
      },
      error: err => {
        this.formSaving.set(false);
        this.formError.set(err.error?.message || 'Không thể lưu lệnh tháo dỡ.');
      },
    });
  }

  openProgress(order: DisassemblyOrderDto): void {
    this.orderApi.getById(order.id).subscribe({
      next: full => {
        this.progressOrder.set(full);
        this.progressTab.set('source');
        this.progressOpen.set(true);
      },
    });
  }

  onStatusChangeFromProgress(order: DisassemblyOrderDto, nextStatus: number): void {
    if (nextStatus === order.status) return;
    this.orderApi.changeStatus(order.id, nextStatus, 'Ask').subscribe({
      next: updated => {
        this.progressOrder.set(updated);
        this.reload();
        this.messages.add({ severity: 'success', summary: 'Thành công', detail: 'Đã cập nhật trạng thái.' });
      },
      error: err => {
        const msg = err.error?.message || '';
        if (nextStatus === 3 && msg.includes('INCOMPLETE_OPERATIONS')) {
          this.confirm.confirm({
            header: 'Công đoạn chưa hoàn thành',
            message: 'Còn công đoạn chưa hoàn thành. Chọn "Hoàn thành tất cả" để chuyển toàn bộ công đoạn sang Đã hoàn thành, hoặc "Chỉ chuyển lệnh" để giữ nguyên công đoạn.',
            acceptLabel: 'Hoàn thành tất cả',
            rejectLabel: 'Chỉ chuyển lệnh',
            accept: () => {
              this.orderApi.changeStatus(order.id, 3, 'CompleteAll').subscribe({
                next: u => {
                  this.progressOrder.set(u);
                  this.reload();
                },
                error: e => this.messages.add({ severity: 'error', summary: 'Lỗi', detail: e.error?.message || 'Không thể cập nhật trạng thái.' }),
              });
            },
            reject: () => {
              this.orderApi.changeStatus(order.id, 3, 'KeepAsIs').subscribe({
                next: u => {
                  this.progressOrder.set(u);
                  this.reload();
                },
                error: e => this.messages.add({ severity: 'error', summary: 'Lỗi', detail: e.error?.message || 'Không thể cập nhật trạng thái.' }),
              });
            },
          });
        } else {
          this.messages.add({ severity: 'error', summary: 'Lỗi', detail: msg || 'Không thể đổi trạng thái.' });
        }
      },
    });
  }

  changeOperationStatus(orderId: number, opId: number, status: number): void {
    this.orderApi.updateOperationStatus(orderId, opId, status).subscribe({
      next: updated => {
        this.progressOrder.set(updated);
        this.reload();
      },
      error: err => this.messages.add({ severity: 'error', summary: 'Lỗi', detail: err.error?.message || 'Không thể đổi trạng thái công đoạn.' }),
    });
  }

  changeIssueStatus(orderId: number, srcId: number, issueStatus: number): void {
    this.orderApi.updateSourceIssueStatus(orderId, srcId, issueStatus).subscribe({
      next: updated => {
        this.progressOrder.set(updated);
        this.reload();
      },
      error: err => this.messages.add({ severity: 'error', summary: 'Lỗi', detail: err.error?.message || 'Không thể đổi trạng thái nhận SP.' }),
    });
  }

  private toLocalDatetimeInput(date: Date): string {
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
    return local.toISOString().slice(0, 16);
  }

  openQuickStatistic(order: DisassemblyOrderDto): void {
    this.statTicketNo.set('');
    this.statTrackOperator.set(true);
    this.statTrackMachine.set(false);
    this.statShiftId.set(this.shiftOptions()[0]?.value ?? null);
    this.statRecorderId.set(order.assigneeEmployeeId ?? this.employeeOptions()[0]?.value ?? null);
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 60 * 60_000);
    this.statStartTime.set(this.toLocalDatetimeInput(oneHourAgo));
    this.statEndTime.set(this.toLocalDatetimeInput(now));
    this.statDowntimeMins.set(0);
    this.statRemark.set('');

    const lines: DisassemblyStatisticLineDto[] = [
      ...order.sourceItems.map(s => ({
        lineType: 1,
        sourceItemId: s.id,
        productId: s.sourceProductId,
        productCode: s.sourceProductCode,
        productName: s.sourceProductName,
        unitId: s.unitId,
        unitName: s.unitName,
        quantity: Math.max(0, s.sourceQty - s.disassembledQty),
        passedQty: Math.max(0, s.sourceQty - s.disassembledQty),
        downtimeMinutes: 0,
      })),
      ...order.recoveredItems.map(r => ({
        lineType: 2,
        recoveredItemId: r.id,
        productId: r.recoveredProductId,
        productCode: r.recoveredProductCode,
        productName: r.recoveredProductName,
        unitId: r.unitId,
        unitName: r.unitName,
        quantity: Math.max(0, r.plannedQty - r.actualRecoveredQty),
        passedQty: Math.max(0, r.plannedQty - r.actualRecoveredQty),
        downtimeMinutes: 0,
      })),
    ];
    this.statLines.set(lines);
    this.statOpen.set(true);

    this.statApi.getNextCode().subscribe({ next: c => { if (!this.statTicketNo()) this.statTicketNo.set(c); } });
  }

  saveQuickStatistic(): void {
    const order = this.progressOrder();
    if (!order) return;

    const startMs = Date.parse(this.statStartTime());
    const endMs = Date.parse(this.statEndTime());
    if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs < startMs) {
      this.messages.add({ severity: 'warn', summary: 'Thời gian không hợp lệ', detail: 'Thời gian kết thúc không được nhỏ hơn bắt đầu.' });
      return;
    }
    const elapsedMins = !Number.isNaN(startMs) && !Number.isNaN(endMs) ? Math.ceil((endMs - startMs) / 60_000) : 0;
    const downtime = this.statDowntimeMins() || 0;
    if (downtime < 0 || (downtime > 0 && downtime > elapsedMins)) {
      this.messages.add({ severity: 'warn', summary: 'Thời lượng dừng không hợp lệ', detail: `Thời lượng dừng (${downtime} phút) không được vượt quá tổng thời gian (${elapsedMins} phút).` });
      return;
    }
    const lines = this.statLines();
    if (!lines.some(l => l.quantity > 0)) {
      this.messages.add({ severity: 'warn', summary: 'Thiếu sản lượng', detail: 'Phải có ít nhất một dòng có số lượng > 0.' });
      return;
    }
    if (lines.some(l => l.quantity < 0 || l.passedQty < 0 || l.passedQty > l.quantity)) {
      this.messages.add({ severity: 'warn', summary: 'Số lượng không hợp lệ', detail: 'Số lượng đạt phải nằm trong khoảng [0 .. SL đã làm].' });
      return;
    }

    this.statSaving.set(true);
    this.statApi
      .create({
        ticketNo: this.statTicketNo().trim() || null,
        disassemblyOrderId: order.id,
        trackByOperator: this.statTrackOperator(),
        trackByMachine: this.statTrackMachine(),
        shiftId: this.statShiftId(),
        recorderEmployeeId: this.statRecorderId(),
        startTime: this.statStartTime(),
        endTime: this.statEndTime(),
        downtimeMinutes: this.statDowntimeMins(),
        actualDurationMinutes: 0,
        remark: this.statRemark().trim() || null,
        lines: this.statLines(),
      })
      .subscribe({
        next: ticket => {
          this.statSaving.set(false);
          this.statOpen.set(false);
          this.orderApi.getById(order.id).subscribe(u => this.progressOrder.set(u));
          this.reload();
          this.messages.add({ severity: 'success', summary: 'Thành công', detail: `Đã lập phiếu thống kê ${ticket.ticketNo}.` });
        },
        error: err => {
          this.statSaving.set(false);
          this.messages.add({ severity: 'error', summary: 'Lỗi', detail: err.error?.message || 'Lưu thống kê thất bại.' });
        },
      });
  }

  openWarehouseDialog(order: DisassemblyOrderDto, mode: 'ISSUE' | 'RECEIPT'): void {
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
        ? this.orderApi.createGoodsIssue(id, whId, this.warehouseDocRemark())
        : this.orderApi.createGoodsReceipt(id, whId, this.warehouseDocRemark());

    obs$.subscribe({
      next: created => {
        this.warehouseDocBusy.set(false);
        this.warehouseDocOpen.set(false);
        if (this.progressOrder()?.id === id) {
          this.orderApi.getById(id).subscribe(u => this.progressOrder.set(u));
        }
        this.reload();
        this.messages.add({ severity: 'success', summary: 'Thành công', detail: `Đã tạo chứng từ ${created.documentNo}.` });
      },
      error: err => {
        this.warehouseDocBusy.set(false);
        this.messages.add({ severity: 'error', summary: 'Lỗi', detail: err.error?.message || 'Không thể tạo chứng từ kho.' });
      },
    });
  }

  createQcRequest(order: DisassemblyOrderDto): void {
    this.orderApi.createQcRequest(order.id).subscribe({
      next: created => {
        if (this.progressOrder()?.id === order.id) {
          this.orderApi.getById(order.id).subscribe(u => this.progressOrder.set(u));
        }
        this.reload();
        this.messages.add({ severity: 'success', summary: 'Thành công', detail: `Đã tạo YCKT ${created.documentNo}.` });
      },
      error: err => this.messages.add({ severity: 'error', summary: 'Lỗi', detail: err.error?.message || 'Không thể tạo YCKT.' }),
    });
  }

  askDelete(order: DisassemblyOrderDto): void {
    this.confirm.confirm({
      header: 'Xóa Lệnh tháo dỡ',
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

  exportExcel(): void {
    this.orderApi.exportExcel({ keyword: this.searchKeyword() || undefined, status: this.activeStatusFilter() }).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `LenhThaoDo_${new Date().toISOString().slice(0, 10)}.xlsx`;
        a.click();
        URL.revokeObjectURL(url);
      },
    });
  }
}
