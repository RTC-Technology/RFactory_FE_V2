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
import { PackingBomApiService } from '../../core/services/packing-bom-api.service';
import { ProductApiService, UnitApiService } from '../../core/services/product-api.service';
import { SystemSettingApiService } from '../../core/services/system-setting-api.service';
import {
  PackingBomDto,
  SavePackingBomMaterialRequest,
  SavePackingBomRequest,
} from '../../domain/models/packing-bom.model';
import {
  DEFAULT_PACKING_SETTINGS,
  PackingSettingsDto,
} from '../../domain/models/system-setting.model';

@Component({
  selector: 'app-packing-bom',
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
  templateUrl: './packing-bom.component.html',
  styleUrl: './packing-bom.component.scss',
})
export class PackingBomComponent extends PermissionAwarePage implements OnInit {
  private readonly bomApi = inject(PackingBomApiService);
  private readonly productApi = inject(ProductApiService);
  private readonly unitApi = inject(UnitApiService);
  private readonly settingApi = inject(SystemSettingApiService);
  private readonly messages = inject(MessageService);
  private readonly confirm = inject(ConfirmationService);

  readonly boms = this.bomApi.items;
  readonly loading = this.bomApi.loading;
  readonly products = this.productApi.items;
  readonly units = this.unitApi.items;

  readonly packingSettings = signal<PackingSettingsDto>({ ...DEFAULT_PACKING_SETTINGS });
  readonly selectedBom = signal<PackingBomDto | null>(null);

  // Filters
  searchKeyword = signal<string>('');
  filterActive = signal<boolean | null>(null);
  showExtraCols = signal<boolean>(false);

  readonly activeFilterOptions = [
    { label: 'Tất cả trạng thái', value: null },
    { label: 'Đang sử dụng', value: true },
    { label: 'Ngừng sử dụng', value: false },
  ];

  readonly productOptions = computed(() =>
    this.products().map(p => ({ label: `${p.productCode} - ${p.productName}`, value: p.id }))
  );

  readonly unitOptions = computed(() =>
    this.units().map(u => ({ label: u.unitName, value: u.id }))
  );

  // Form Modal
  readonly dialogOpen = signal<boolean>(false);
  readonly editingId = signal<number | null>(null);
  readonly saving = signal<boolean>(false);
  readonly formError = signal<string>('');

  formBomCode = signal<string>('');
  formBomName = signal<string>('');
  formProductId = signal<number | null>(null);
  formProductVariant = signal<string>('');
  formPrePackUnitId = signal<number | null>(null);
  formPackUnitId = signal<number | null>(null);
  formConversionRate = signal<number>(20);
  formMinConversionRate = signal<number | null>(null);
  formMaxConversionRate = signal<number | null>(null);
  formVersion = signal<string>('');
  formEffectiveDate = signal<string>('');
  formLengthCm = signal<number>(0);
  formWidthCm = signal<number>(0);
  formHeightCm = signal<number>(0);
  formVolumeM3 = signal<number>(0);
  formWeightKg = signal<number>(0);
  formIsDefault = signal<boolean>(true);
  formIsActive = signal<boolean>(true);
  formRemark = signal<string>('');
  formMaterials = signal<SavePackingBomMaterialRequest[]>([]);

  constructor() {
    super(PERMISSIONS.packingBom);
  }

  ngOnInit(): void {
    this.productApi.load().subscribe();
    this.unitApi.load().subscribe();
    this.settingApi.getActivePackingSettings().subscribe({
      next: s => this.packingSettings.set(s),
    });
    this.reload();
  }

  reload(): void {
    this.bomApi
      .load({
        keyword: this.searchKeyword() || undefined,
        isActive: this.filterActive(),
      })
      .subscribe({
        next: rows => {
          const cur = this.selectedBom();
          if (cur) {
            this.selectedBom.set(rows.find(r => r.id === cur.id) ?? rows[0] ?? null);
          } else {
            this.selectedBom.set(rows[0] ?? null);
          }
        },
        error: () =>
          this.messages.add({ severity: 'error', summary: 'Lỗi', detail: 'Không thể tải danh sách định mức đóng gói.' }),
      });
  }

  openCreate(): void {
    this.editingId.set(null);
    this.formError.set('');
    this.formBomCode.set('');
    this.formBomName.set('');
    this.formProductId.set(null);
    this.formProductVariant.set('');
    this.formPrePackUnitId.set(null);
    this.formPackUnitId.set(null);
    this.formConversionRate.set(1);
    this.formMinConversionRate.set(null);
    this.formMaxConversionRate.set(null);
    this.formVersion.set('1.0');
    this.formEffectiveDate.set(new Date().toISOString().slice(0, 10));
    this.formLengthCm.set(0);
    this.formWidthCm.set(0);
    this.formHeightCm.set(0);
    this.formVolumeM3.set(0);
    this.formWeightKg.set(0);
    this.formIsDefault.set(true);
    this.formIsActive.set(true);
    this.formRemark.set('');
    this.formMaterials.set([]);
    this.dialogOpen.set(true);

    this.bomApi.getNextCode().subscribe({
      next: code => {
        if (!this.editingId() && !this.formBomCode()) this.formBomCode.set(code);
      },
    });
  }

  openEdit(bom: PackingBomDto): void {
    this.editingId.set(bom.id);
    this.formError.set('');
    this.formBomCode.set(bom.bomCode);
    this.formBomName.set(bom.bomName);
    this.formProductId.set(bom.productId);
    this.formProductVariant.set(bom.productVariant ?? '');
    this.formPrePackUnitId.set(bom.prePackUnitId);
    this.formPackUnitId.set(bom.packUnitId);
    this.formConversionRate.set(bom.conversionRate);
    this.formMinConversionRate.set(bom.minConversionRate ?? null);
    this.formMaxConversionRate.set(bom.maxConversionRate ?? null);
    this.formVersion.set(bom.version ?? '');
    this.formEffectiveDate.set(bom.effectiveDate ? bom.effectiveDate.slice(0, 10) : '');
    this.formLengthCm.set(bom.lengthCm);
    this.formWidthCm.set(bom.widthCm);
    this.formHeightCm.set(bom.heightCm);
    this.formVolumeM3.set(bom.volumeM3);
    this.formWeightKg.set(bom.weightKg);
    this.formIsDefault.set(bom.isDefault);
    this.formIsActive.set(bom.isActive);
    this.formRemark.set(bom.remark ?? '');
    this.formMaterials.set(
      (bom.materials ?? []).map((m, idx) => ({
        materialProductId: m.materialProductId,
        unitId: m.unitId ?? null,
        quantityPerPack: m.quantityPerPack,
        fixedWastage: m.fixedWastage,
        wastageRatePercent: m.wastageRatePercent,
        sortOrder: idx + 1,
        remark: m.remark ?? '',
      }))
    );
    this.dialogOpen.set(true);
  }

  onProductChange(productId: number | null): void {
    this.formProductId.set(productId);
    const prod = this.products().find(p => p.id === productId);
    if (prod) {
      if (!this.formBomName()) this.formBomName.set(`Định mức đóng gói ${prod.productName}`);
      if (!this.formPrePackUnitId() && prod.defaultUnitId) {
        this.formPrePackUnitId.set(prod.defaultUnitId);
      }
    }
  }

  recalcVolume(): void {
    const l = this.formLengthCm() || 0;
    const w = this.formWidthCm() || 0;
    const h = this.formHeightCm() || 0;
    if (l > 0 && w > 0 && h > 0) {
      this.formVolumeM3.set(Number(((l * w * h) / 1_000_000).toFixed(6)));
    }
  }

  addMaterialRow(): void {
    this.formMaterials.update(list => [
      ...list,
      {
        materialProductId: 0,
        unitId: null,
        quantityPerPack: 1,
        fixedWastage: 0,
        wastageRatePercent: 0,
        sortOrder: list.length + 1,
        remark: '',
      },
    ]);
  }

  removeMaterialRow(index: number): void {
    this.formMaterials.update(list => list.filter((_, i) => i !== index));
  }

  onMaterialProductSelect(index: number, prodId: number): void {
    const prod = this.products().find(p => p.id === prodId);
    this.formMaterials.update(list =>
      list.map((m, i) =>
        i === index ? { ...m, materialProductId: prodId, unitId: m.unitId ?? prod?.defaultUnitId ?? null } : m
      )
    );
  }

  save(): void {
    if (!this.formProductId() || !this.formPrePackUnitId() || !this.formPackUnitId() || !this.formBomName().trim()) {
      this.formError.set('Vui lòng nhập đầy đủ Tên BOM, Sản phẩm trước đóng gói, ĐVT trước và ĐVT đóng gói.');
      return;
    }

    const conv = this.formConversionRate();
    const minConv = this.formMinConversionRate();
    const maxConv = this.formMaxConversionRate();
    if (!conv || conv <= 0) {
      this.formError.set('Tỷ lệ chuyển đổi chuẩn phải lớn hơn 0.');
      return;
    }
    if (minConv != null && minConv > 0 && maxConv != null && maxConv > 0 && minConv > maxConv) {
      this.formError.set('Tỷ lệ chuyển đổi tối thiểu không được lớn hơn tối đa.');
      return;
    }
    if (minConv != null && minConv > 0 && conv < minConv) {
      this.formError.set('Tỷ lệ chuyển đổi chuẩn không được nhỏ hơn tối thiểu.');
      return;
    }
    if (maxConv != null && maxConv > 0 && conv > maxConv) {
      this.formError.set('Tỷ lệ chuyển đổi chuẩn không được lớn hơn tối đa.');
      return;
    }
    if (this.formMaterials().some(m => m.materialProductId > 0 && m.quantityPerPack <= 0)) {
      this.formError.set('Định mức vật tư đóng gói phải lớn hơn 0.');
      return;
    }

    const body: SavePackingBomRequest = {
      bomCode: this.formBomCode().trim() || null,
      bomName: this.formBomName().trim(),
      productId: this.formProductId()!,
      productVariant: this.formProductVariant().trim() || null,
      prePackUnitId: this.formPrePackUnitId()!,
      packUnitId: this.formPackUnitId()!,
      conversionRate: this.formConversionRate(),
      minConversionRate: this.formMinConversionRate(),
      maxConversionRate: this.formMaxConversionRate(),
      version: this.formVersion().trim() || null,
      effectiveDate: this.formEffectiveDate() || null,
      lengthCm: this.formLengthCm(),
      widthCm: this.formWidthCm(),
      heightCm: this.formHeightCm(),
      volumeM3: this.formVolumeM3(),
      weightKg: this.formWeightKg(),
      isDefault: this.formIsDefault(),
      isActive: this.formIsActive(),
      remark: this.formRemark().trim() || null,
      materials: this.formMaterials().filter(m => m.materialProductId > 0),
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
        this.messages.add({ severity: 'success', summary: 'Thành công', detail: 'Đã lưu định mức đóng gói.' });
      },
      error: err => {
        this.saving.set(false);
        this.formError.set(err.error?.message || 'Không thể lưu định mức đóng gói.');
      },
    });
  }

  cloneBom(bom: PackingBomDto): void {
    this.bomApi.clone(bom.id).subscribe({
      next: cloned => {
        this.selectedBom.set(cloned);
        this.reload();
        this.messages.add({ severity: 'success', summary: 'Nhân bản', detail: `Đã tạo bản sao ${cloned.bomCode}.` });
      },
      error: err => this.messages.add({ severity: 'error', summary: 'Lỗi', detail: err.error?.message || 'Không thể nhân bản.' }),
    });
  }

  toggleActive(bom: PackingBomDto): void {
    this.bomApi.toggleActive(bom.id, !bom.isActive).subscribe({
      next: () => {
        this.reload();
        this.messages.add({
          severity: 'success',
          summary: 'Cập nhật',
          detail: `Đã chuyển ${bom.bomCode} sang trạng thái ${!bom.isActive ? 'Đang sử dụng' : 'Ngừng sử dụng'}.`,
        });
      },
      error: err => this.messages.add({ severity: 'error', summary: 'Lỗi', detail: err.error?.message || 'Thao tác thất bại.' }),
    });
  }

  askDelete(bom: PackingBomDto): void {
    this.confirm.confirm({
      header: 'Xóa định mức đóng gói',
      message: `Bạn có chắc muốn xóa định mức "${bom.bomCode} - ${bom.bomName}"?`,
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
        a.download = `DinhMucDongGoi_${new Date().toISOString().slice(0, 10)}.xlsx`;
        a.click();
        URL.revokeObjectURL(url);
      },
      error: () => this.messages.add({ severity: 'error', summary: 'Lỗi', detail: 'Xuất Excel thất bại.' }),
    });
  }
}
