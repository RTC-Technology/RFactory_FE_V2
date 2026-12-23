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
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { TextareaModule } from 'primeng/textarea';
import { ToastModule } from 'primeng/toast';
import { PermissionAwarePage } from '../../core/auth/permission-aware-page';
import { PERMISSIONS } from '../../core/auth/permissions';
import { DisassemblyBomApiService } from '../../core/services/disassembly-api.service';
import { ProductApiService, RoutingApiService, UnitApiService } from '../../core/services/product-api.service';
import { SystemSettingApiService } from '../../core/services/system-setting-api.service';
import {
  DisassemblyBomDto,
  DisassemblyBomOperationDto,
  SaveDisassemblyBomOutputRequest,
  SaveDisassemblyBomRequest,
} from '../../domain/models/disassembly.model';

@Component({
  selector: 'app-disassembly-bom',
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
    InputTextModule,
    InputNumberModule,
    TextareaModule,
    CheckboxModule,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './disassembly-bom.component.html',
  styleUrl: './disassembly-bom.component.scss',
})
export class DisassemblyBomComponent extends PermissionAwarePage implements OnInit {
  private readonly bomApi = inject(DisassemblyBomApiService);
  private readonly productApi = inject(ProductApiService);
  private readonly unitApi = inject(UnitApiService);
  private readonly routingApi = inject(RoutingApiService);
  private readonly settingApi = inject(SystemSettingApiService);
  private readonly messages = inject(MessageService);
  private readonly confirm = inject(ConfirmationService);

  readonly boms = this.bomApi.items;
  readonly loading = this.bomApi.loading;
  readonly enabledSetting = signal<boolean>(true);
  readonly selectedBom = signal<DisassemblyBomDto | null>(null);
  readonly detailTab = signal<'outputs' | 'operations'>('outputs');

  searchKeyword = signal<string>('');
  filterActive = signal<boolean | null>(null);

  readonly activeFilterOptions = [
    { label: 'Tất cả trạng thái', value: null },
    { label: 'Đang sử dụng', value: true },
    { label: 'Ngừng sử dụng', value: false },
  ];

  readonly bomTypeOptions = [
    { label: 'Tỷ lệ cố định (% thu hồi)', value: 1 },
    { label: 'Số lượng cố định (theo ĐVT)', value: 2 },
  ];

  readonly natureOptions = [
    { label: 'Thành phẩm chính', value: 1 },
    { label: 'Phụ phẩm / Thu hồi', value: 2 },
  ];

  readonly productOptions = computed(() =>
    this.productApi.items().map(p => ({ label: `${p.productCode} - ${p.productName}`, value: p.id }))
  );

  readonly unitOptions = computed(() =>
    this.unitApi.items().map(u => ({ label: u.unitName, value: u.id }))
  );

  readonly routingOptions = computed(() =>
    this.routingApi.items().map(r => ({ label: `QT-${r.id} (v${r.version || '1.0'})`, value: r.id }))
  );

  // Form Modal
  readonly dialogOpen = signal<boolean>(false);
  readonly editingId = signal<number | null>(null);
  readonly saving = signal<boolean>(false);
  readonly formError = signal<string>('');

  formBomCode = signal<string>('');
  formBomName = signal<string>('');
  formSourceProductId = signal<number | null>(null);
  formSourceUnitId = signal<number | null>(null);
  formBomType = signal<number>(1);
  formLossRatePercent = signal<number>(0);
  formVersion = signal<string>('1.0');
  formEffectiveDate = signal<string>('');
  formRoutingId = signal<number | null>(null);
  formEstimatedDurationMinutes = signal<number>(60);
  formIsDefault = signal<boolean>(true);
  formIsActive = signal<boolean>(true);
  formRemark = signal<string>('');
  formOutputs = signal<SaveDisassemblyBomOutputRequest[]>([]);
  formOperations = signal<DisassemblyBomOperationDto[]>([]);

  readonly afterLossFactor = computed(() => Math.max(0, 1 - (this.formLossRatePercent() || 0) / 100));

  constructor() {
    super(PERMISSIONS.disassemblyBom);
  }

  ngOnInit(): void {
    this.productApi.load().subscribe();
    this.unitApi.load().subscribe();
    this.routingApi.load().subscribe();
    this.settingApi.getActiveDisassemblySettings().subscribe({
      next: s => this.enabledSetting.set(s.enableManagement),
    });
    this.reload();
  }

  reload(): void {
    this.bomApi
      .load({ keyword: this.searchKeyword() || undefined, isActive: this.filterActive() })
      .subscribe({
        next: rows => {
          const cur = this.selectedBom();
          this.selectedBom.set(cur ? rows.find(r => r.id === cur.id) ?? rows[0] ?? null : rows[0] ?? null);
        },
        error: () => this.messages.add({ severity: 'error', summary: 'Lỗi', detail: 'Không thể tải danh sách BOM tháo dỡ.' }),
      });
  }

  openCreate(): void {
    this.editingId.set(null);
    this.formError.set('');
    this.formBomCode.set('');
    this.formBomName.set('');
    this.formSourceProductId.set(null);
    this.formSourceUnitId.set(null);
    this.formBomType.set(1);
    this.formLossRatePercent.set(0);
    this.formVersion.set('1.0');
    this.formEffectiveDate.set(new Date().toISOString().slice(0, 10));
    this.formRoutingId.set(null);
    this.formEstimatedDurationMinutes.set(60);
    this.formIsDefault.set(true);
    this.formIsActive.set(true);
    this.formRemark.set('');
    this.formOutputs.set([]);
    this.formOperations.set([]);
    this.dialogOpen.set(true);

    this.bomApi.getNextCode().subscribe({
      next: code => {
        if (!this.editingId() && !this.formBomCode()) this.formBomCode.set(code);
      },
    });
  }

  openEdit(bom: DisassemblyBomDto): void {
    this.editingId.set(bom.id);
    this.formError.set('');
    this.formBomCode.set(bom.bomCode);
    this.formBomName.set(bom.bomName);
    this.formSourceProductId.set(bom.sourceProductId);
    this.formSourceUnitId.set(bom.sourceUnitId);
    this.formBomType.set(bom.bomType);
    this.formLossRatePercent.set(bom.lossRatePercent);
    this.formVersion.set(bom.version ?? '');
    this.formEffectiveDate.set(bom.effectiveDate ? bom.effectiveDate.slice(0, 10) : '');
    this.formRoutingId.set(bom.routingId ?? null);
    this.formEstimatedDurationMinutes.set(bom.estimatedDurationMinutes);
    this.formIsDefault.set(bom.isDefault);
    this.formIsActive.set(bom.isActive);
    this.formRemark.set(bom.remark ?? '');
    this.formOutputs.set(
      (bom.outputs ?? []).map((o, idx) => ({
        recoveredProductId: o.recoveredProductId,
        unitId: o.unitId ?? null,
        outputNature: o.outputNature,
        recoveryRatePercent: o.recoveryRatePercent,
        fixedQuantity: o.fixedQuantity,
        sortOrder: idx + 1,
        remark: o.remark ?? '',
      }))
    );
    this.formOperations.set((bom.operations ?? []).map(op => ({ ...op })));
    this.dialogOpen.set(true);
  }

  onSourceProductChange(productId: number | null): void {
    this.formSourceProductId.set(productId);
    const prod = this.productApi.items().find(p => p.id === productId);
    if (prod) {
      if (!this.formBomName()) this.formBomName.set(`BOM tháo dỡ ${prod.productName}`);
      if (!this.formSourceUnitId() && prod.defaultUnitId) this.formSourceUnitId.set(prod.defaultUnitId);
    }
  }

  addOutputRow(): void {
    this.formOutputs.update(list => [
      ...list,
      {
        recoveredProductId: 0,
        unitId: null,
        outputNature: 1,
        recoveryRatePercent: 50,
        fixedQuantity: 1,
        sortOrder: list.length + 1,
        remark: '',
      },
    ]);
  }

  removeOutputRow(index: number): void {
    this.formOutputs.update(list => list.filter((_, i) => i !== index));
  }

  onOutputProductSelect(index: number, prodId: number): void {
    const prod = this.productApi.items().find(p => p.id === prodId);
    this.formOutputs.update(list =>
      list.map((o, i) => (i === index ? { ...o, recoveredProductId: prodId, unitId: o.unitId ?? prod?.defaultUnitId ?? null } : o))
    );
  }

  addOperationRow(): void {
    this.formOperations.update(list => [
      ...list,
      {
        sequenceNo: list.length + 1,
        operationCode: `CD${String(list.length + 1).padStart(2, '0')}`,
        operationName: '',
        estimatedMinutes: 30,
        description: '',
      },
    ]);
  }

  removeOperationRow(index: number): void {
    this.formOperations.update(list => list.filter((_, i) => i !== index));
  }

  save(): void {
    if (!this.formSourceProductId() || !this.formSourceUnitId() || !this.formBomName().trim()) {
      this.formError.set('Nhập đầy đủ Tên BOM, Sản phẩm nguồn và ĐVT.');
      return;
    }

    const loss = this.formLossRatePercent() || 0;
    if (loss < 0 || loss >= 100) {
      this.formError.set('Tỷ lệ hao hụt (%) phải trong khoảng [0 .. 100).');
      return;
    }

    const outputs = this.formOutputs().filter(o => o.recoveredProductId > 0);
    if (!outputs.length) {
      this.formError.set('Phải có ít nhất một Thành phẩm thu hồi.');
      return;
    }
    if (this.formBomType() === 1 && outputs.some(o => o.recoveryRatePercent <= 0)) {
      this.formError.set('Tỷ lệ thu hồi (%) phải lớn hơn 0 đối với loại Tỷ lệ cố định.');
      return;
    }
    if (this.formBomType() === 2 && outputs.some(o => o.fixedQuantity <= 0)) {
      this.formError.set('Số lượng cố định phải lớn hơn 0 đối với loại Số lượng cố định.');
      return;
    }

    const body: SaveDisassemblyBomRequest = {
      bomCode: this.formBomCode().trim() || null,
      bomName: this.formBomName().trim(),
      sourceProductId: this.formSourceProductId()!,
      sourceUnitId: this.formSourceUnitId()!,
      bomType: this.formBomType(),
      lossRatePercent: this.formLossRatePercent() || 0,
      version: this.formVersion().trim() || null,
      effectiveDate: this.formEffectiveDate() || null,
      routingId: this.formRoutingId(),
      estimatedDurationMinutes: this.formEstimatedDurationMinutes() || 0,
      isDefault: this.formIsDefault(),
      isActive: this.formIsActive(),
      remark: this.formRemark().trim() || null,
      outputs,
      operations: this.formOperations().filter(op => op.operationName.trim()),
    };

    this.saving.set(true);
    this.formError.set('');
    const id = this.editingId();
    const obs$ = id ? this.bomApi.update(id, body) : this.bomApi.create(body);
    obs$.subscribe({
      next: saved => {
        this.saving.set(false);
        this.dialogOpen.set(false);
        this.selectedBom.set(saved);
        this.reload();
        this.messages.add({ severity: 'success', summary: 'Thành công', detail: 'Đã lưu định mức tháo dỡ.' });
      },
      error: err => {
        this.saving.set(false);
        this.formError.set(err.error?.message || 'Lưu BOM tháo dỡ thất bại.');
      },
    });
  }

  cloneBom(bom: DisassemblyBomDto): void {
    this.bomApi.clone(bom.id).subscribe({
      next: cloned => {
        this.selectedBom.set(cloned);
        this.reload();
        this.messages.add({ severity: 'success', summary: 'Nhân bản', detail: `Đã tạo bản sao ${cloned.bomCode}.` });
      },
      error: err => this.messages.add({ severity: 'error', summary: 'Lỗi', detail: err.error?.message || 'Nhân bản thất bại.' }),
    });
  }

  toggleActive(bom: DisassemblyBomDto): void {
    this.bomApi.toggleActive(bom.id, !bom.isActive).subscribe({
      next: () => this.reload(),
      error: err => this.messages.add({ severity: 'error', summary: 'Lỗi', detail: err.error?.message || 'Thao tác thất bại.' }),
    });
  }

  askDelete(bom: DisassemblyBomDto): void {
    this.confirm.confirm({
      header: 'Xóa định mức tháo dỡ',
      message: `Bạn có chắc muốn xóa BOM "${bom.bomCode} - ${bom.bomName}"?`,
      acceptLabel: 'Xóa',
      rejectLabel: 'Hủy',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => {
        this.bomApi.remove(bom.id).subscribe({
          next: () => {
            this.selectedBom.set(null);
            this.reload();
            this.messages.add({ severity: 'success', summary: 'Đã xóa', detail: `Đã xóa ${bom.bomCode}.` });
          },
          error: err => this.messages.add({ severity: 'error', summary: 'Lỗi', detail: err.error?.message || 'Không thể xóa.' }),
        });
      },
    });
  }

  exportExcel(): void {
    this.bomApi.exportExcel({ keyword: this.searchKeyword() || undefined, isActive: this.filterActive() }).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `DinhMucThaoDo_${new Date().toISOString().slice(0, 10)}.xlsx`;
        a.click();
        URL.revokeObjectURL(url);
      },
      error: () => this.messages.add({ severity: 'error', summary: 'Lỗi', detail: 'Xuất Excel thất bại.' }),
    });
  }
}
