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
import {
  DisassemblyOrderApiService,
  DisassemblyStatisticApiService,
} from '../../core/services/disassembly-api.service';
import { EmployeeApiService } from '../../core/services/employee-api.service';
import { MachineApiService } from '../../core/services/equipment-api.service';
import { ProductApiService, UnitApiService } from '../../core/services/product-api.service';
import { ShiftApiService } from '../../core/services/shift-api.service';
import {
  DisassemblyStatisticLineDto,
  DisassemblyStatisticTicketDto,
  SaveDisassemblyStatisticTicketRequest,
} from '../../domain/models/disassembly.model';

@Component({
  selector: 'app-disassembly-statistic',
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
  templateUrl: './disassembly-statistic.component.html',
  styleUrl: './disassembly-statistic.component.scss',
})
export class DisassemblyStatisticComponent extends PermissionAwarePage implements OnInit {
  private readonly statApi = inject(DisassemblyStatisticApiService);
  private readonly orderApi = inject(DisassemblyOrderApiService);
  private readonly employeeApi = inject(EmployeeApiService);
  private readonly shiftApi = inject(ShiftApiService);
  private readonly machineApi = inject(MachineApiService);
  private readonly productApi = inject(ProductApiService);
  private readonly unitApi = inject(UnitApiService);
  private readonly messages = inject(MessageService);
  private readonly confirm = inject(ConfirmationService);

  readonly tickets = this.statApi.items;
  readonly loading = this.statApi.loading;
  readonly selectedTicket = signal<DisassemblyStatisticTicketDto | null>(null);

  searchKeyword = signal<string>('');
  filterOrderId = signal<number | null>(null);

  readonly orderOptions = computed(() =>
    this.orderApi.items().map(o => ({ label: `${o.orderNo} (${o.factoryName || 'Chung'})`, value: o.id }))
  );
  readonly employeeOptions = computed(() =>
    this.employeeApi.items().map(e => ({ label: `${e.employeeCode} - ${e.fullName}`, value: e.id }))
  );
  readonly shiftOptions = computed(() =>
    this.shiftApi.items().map(s => ({ label: s.shiftName, value: s.id }))
  );
  readonly machineOptions = computed(() =>
    this.machineApi.items().map(m => ({ label: `${m.machineCode} - ${m.machineName}`, value: m.id }))
  );
  readonly productOptions = computed(() =>
    this.productApi.items().map(p => ({ label: `${p.productCode} - ${p.productName}`, value: p.id }))
  );
  readonly unitOptions = computed(() =>
    this.unitApi.items().map(u => ({ label: u.unitName, value: u.id }))
  );

  // Dialog
  readonly dialogOpen = signal<boolean>(false);
  readonly editingId = signal<number | null>(null);
  readonly saving = signal<boolean>(false);
  readonly formError = signal<string>('');

  formTicketNo = signal<string>('');
  formOrderId = signal<number | null>(null);
  formTrackOperator = signal<boolean>(true);
  formTrackMachine = signal<boolean>(false);
  formShiftId = signal<number | null>(null);
  formRecorderId = signal<number | null>(null);
  formStartTime = signal<string>(new Date().toISOString().slice(0, 16));
  formEndTime = signal<string>(new Date().toISOString().slice(0, 16));
  formDowntimeMins = signal<number>(0);
  formRemark = signal<string>('');
  formLines = signal<DisassemblyStatisticLineDto[]>([]);

  constructor() {
    super(PERMISSIONS.disassemblyStatistic);
  }

  ngOnInit(): void {
    this.orderApi.load().subscribe();
    this.employeeApi.load().subscribe();
    this.shiftApi.load().subscribe();
    this.machineApi.load().subscribe();
    this.productApi.load().subscribe();
    this.unitApi.load().subscribe();
    this.reload();
  }

  reload(): void {
    this.statApi
      .load({ keyword: this.searchKeyword() || undefined, disassemblyOrderId: this.filterOrderId() })
      .subscribe({
        next: rows => {
          const cur = this.selectedTicket();
          this.selectedTicket.set(cur ? rows.find(r => r.id === cur.id) ?? rows[0] ?? null : rows[0] ?? null);
        },
      });
  }

  private toLocalDatetimeInput(date: Date): string {
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
    return local.toISOString().slice(0, 16);
  }

  openCreate(): void {
    this.editingId.set(null);
    this.formError.set('');
    this.formTicketNo.set('');
    this.formOrderId.set(null);
    this.formTrackOperator.set(true);
    this.formTrackMachine.set(false);
    this.formShiftId.set(this.shiftOptions()[0]?.value ?? null);
    this.formRecorderId.set(this.employeeOptions()[0]?.value ?? null);
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 60 * 60_000);
    this.formStartTime.set(this.toLocalDatetimeInput(oneHourAgo));
    this.formEndTime.set(this.toLocalDatetimeInput(now));
    this.formDowntimeMins.set(0);
    this.formRemark.set('');
    this.formLines.set([]);
    this.dialogOpen.set(true);

    this.statApi.getNextCode().subscribe({ next: c => { if (!this.editingId() && !this.formTicketNo()) this.formTicketNo.set(c); } });
  }

  openEdit(t: DisassemblyStatisticTicketDto): void {
    this.editingId.set(t.id);
    this.formError.set('');
    this.formTicketNo.set(t.ticketNo);
    this.formOrderId.set(t.disassemblyOrderId);
    this.formTrackOperator.set(t.trackByOperator);
    this.formTrackMachine.set(t.trackByMachine);
    this.formShiftId.set(t.shiftId ?? null);
    this.formRecorderId.set(t.recorderEmployeeId ?? null);
    this.formStartTime.set(t.startTime.slice(0, 16));
    this.formEndTime.set(t.endTime.slice(0, 16));
    this.formDowntimeMins.set(t.downtimeMinutes);
    this.formRemark.set(t.remark ?? '');
    this.formLines.set((t.lines ?? []).map(l => ({ ...l })));
    this.dialogOpen.set(true);
  }

  onOrderSelected(orderId: number | null): void {
    this.formOrderId.set(orderId);
    if (!orderId) return;
    this.orderApi.getById(orderId).subscribe({
      next: ord => {
        const autoLines: DisassemblyStatisticLineDto[] = [
          ...ord.sourceItems.map(s => ({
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
          ...ord.recoveredItems.map(r => ({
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
        this.formLines.set(autoLines);
      },
    });
  }

  save(): void {
    if (!this.formOrderId() || !this.formLines().length) {
      this.formError.set('Chọn Lệnh tháo dỡ và ít nhất một dòng sản lượng.');
      return;
    }

    const startMs = Date.parse(this.formStartTime());
    const endMs = Date.parse(this.formEndTime());
    if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs < startMs) {
      this.formError.set('Thời gian kết thúc không được nhỏ hơn thời gian bắt đầu.');
      return;
    }

    const elapsedMins = !Number.isNaN(startMs) && !Number.isNaN(endMs) ? Math.ceil((endMs - startMs) / 60_000) : 0;
    const downtime = this.formDowntimeMins() || 0;
    if (downtime < 0 || (downtime > 0 && downtime > elapsedMins)) {
      this.formError.set(`Thời lượng dừng (${downtime} phút) không được vượt quá tổng thời gian (${elapsedMins} phút).`);
      return;
    }

    if (!this.formLines().some(l => l.quantity > 0)) {
      this.formError.set('Phải có ít nhất một dòng có số lượng sản xuất > 0.');
      return;
    }

    if (this.formLines().some(l => l.quantity < 0 || l.passedQty < 0 || l.passedQty > l.quantity)) {
      this.formError.set('Số lượng đạt phải nằm trong khoảng [0 .. SL đã sản xuất].');
      return;
    }

    const body: SaveDisassemblyStatisticTicketRequest = {
      ticketNo: this.formTicketNo().trim() || null,
      disassemblyOrderId: this.formOrderId()!,
      trackByOperator: this.formTrackOperator(),
      trackByMachine: this.formTrackMachine(),
      shiftId: this.formShiftId(),
      recorderEmployeeId: this.formRecorderId(),
      startTime: this.formStartTime(),
      endTime: this.formEndTime(),
      downtimeMinutes: this.formDowntimeMins(),
      actualDurationMinutes: 0,
      remark: this.formRemark().trim() || null,
      lines: this.formLines(),
    };

    this.saving.set(true);
    this.formError.set('');
    const id = this.editingId();
    const obs$ = id ? this.statApi.update(id, body) : this.statApi.create(body);
    obs$.subscribe({
      next: saved => {
        this.saving.set(false);
        this.dialogOpen.set(false);
        this.selectedTicket.set(saved);
        this.reload();
        this.messages.add({ severity: 'success', summary: 'Thành công', detail: `Đã lưu phiếu ${saved.ticketNo}.` });
      },
      error: err => {
        this.saving.set(false);
        this.formError.set(err.error?.message || 'Lưu thất bại.');
      },
    });
  }

  cloneTicket(t: DisassemblyStatisticTicketDto): void {
    this.statApi.clone(t.id).subscribe({
      next: c => {
        this.selectedTicket.set(c);
        this.reload();
        this.messages.add({ severity: 'success', summary: 'Nhân bản', detail: `Đã tạo bản sao ${c.ticketNo}.` });
      },
      error: err => this.messages.add({ severity: 'error', summary: 'Lỗi', detail: err.error?.message || 'Nhân bản thất bại.' }),
    });
  }

  askDelete(t: DisassemblyStatisticTicketDto): void {
    this.confirm.confirm({
      header: 'Xóa phiếu thống kê',
      message: `Xóa phiếu "${t.ticketNo}"? Tiến độ trên lệnh tháo dỡ sẽ được tính toán lại.`,
      acceptLabel: 'Xóa',
      rejectLabel: 'Hủy',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => {
        this.statApi.remove(t.id).subscribe({
          next: () => {
            this.selectedTicket.set(null);
            this.reload();
            this.messages.add({ severity: 'success', summary: 'Đã xóa', detail: `Đã xóa ${t.ticketNo}.` });
          },
          error: err => this.messages.add({ severity: 'error', summary: 'Lỗi', detail: err.error?.message || 'Xóa thất bại.' }),
        });
      },
    });
  }

  exportExcel(): void {
    this.statApi.exportExcel({ keyword: this.searchKeyword() || undefined }).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `ThongKeThaoDo_${new Date().toISOString().slice(0, 10)}.xlsx`;
        a.click();
        URL.revokeObjectURL(url);
      },
    });
  }
}
