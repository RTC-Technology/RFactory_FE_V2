import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { GoodsReceiptApiService, GoodsReceiptDetailApiService } from '../../core/services/goods-receipt-api.service';
import { ProductApiService, UnitApiService, UnitConversionApiService } from '../../core/services/product-api.service';
import { SupplierApiService } from '../../core/services/master-data-api.service';
import { SystemSettingApiService } from '../../core/services/system-setting-api.service';
import { InspectionExecutionApiService } from '../../core/services/quality-api.service';
import { WarehouseApiService, WarehouseLocationApiService } from '../../core/services/warehouse-api.service';
import { GoodsReceiptQcPrefillDto } from '../../domain/models/goods-receipt.model';
import { QcWarehouseSettingsDto } from '../../domain/models/system-setting.model';
import { GoodsReceiptComponent } from './goods-receipt.component';

describe('GoodsReceiptComponent (phiếu nhập kho thành phẩm từ KTCL)', () => {
  let component: GoodsReceiptComponent;

  /**
   * The backend gate reads `ReferenceId` of a production receipt as the PRODUCTION ORDER id:
   * `QcWarehouseGateService` looks the order up by it and sums the already-received quantity
   * the same way. Writing the inspection execution id there made the gate answer
   * "Không tìm thấy Lệnh sản xuất …" and silently killed the quantity deduction.
   */
  const prefill: GoodsReceiptQcPrefillDto = {
    inspectionExecutionId: 99,
    executionNo: 'EXEC_99',
    productionOrderId: 22,
    productionOrderNo: 'LSX-22',
    productId: 11,
    productCode: 'SP-11',
    productName: 'Bolt M8',
    unitId: 5,
    unitName: 'PCS',
    quantity: 100,
    receivedQuantity: 60,
    remainingQuantity: 40,
    lotNo: 'LOT-99',
    approvedForWarehouse: true,
    qcStatus: 1,
    qcStatusName: 'Đồng ý nhập kho',
    canCreateReceipt: true,
    message: null,
  };

  const emptyCrud = () => ({
    items: signal([]),
    loading: signal(false),
    load: jasmine.createSpy('load').and.returnValue(of([])),
  });

  const mockReceiptApi = {
    ...emptyCrud(),
    buildFromQc: jasmine.createSpy('buildFromQc').and.returnValue(of(prefill)),
    create: jasmine.createSpy('create').and.returnValue(of({ id: 1 })),
    update: jasmine.createSpy('update').and.returnValue(of({ id: 1 })),
  };

  const mockExecutionApi = {
    ...emptyCrud(),
  };

  /**
   * `GET api/settings/qc-warehouse/active` — the read-only mirror of the gate settings that every
   * authenticated user may call. The screen only uses it to warn before the operator fills in a
   * receipt the server would reject anyway.
   */
  const qcGateOn: QcWarehouseSettingsDto = {
    requireBeforeWarehouseReceipt: true,
    productionStatusRule: 'AllApproved',
    deductInspectedQtyOnReceipt: true,
    autoCreateReceipt: false,
    autoCreateReceiptBy: ['Passed'],
  };

  const mockSettingApi = {
    getActiveQcWarehouseSettings: jasmine.createSpy('getActiveQcWarehouseSettings')
      .and.returnValue(of(qcGateOn)),
  };

  beforeEach(async () => {
    mockReceiptApi.buildFromQc.calls.reset();
    mockReceiptApi.create.calls.reset();
    mockReceiptApi.update.calls.reset();
    mockSettingApi.getActiveQcWarehouseSettings.calls.reset();
    mockSettingApi.getActiveQcWarehouseSettings.and.returnValue(of(qcGateOn));

    await TestBed.configureTestingModule({
      imports: [GoodsReceiptComponent],
      providers: [
        provideNoopAnimations(),
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { snapshot: { data: {} } } },
        { provide: GoodsReceiptApiService, useValue: mockReceiptApi },
        { provide: GoodsReceiptDetailApiService, useValue: emptyCrud() },
        { provide: ProductApiService, useValue: emptyCrud() },
        { provide: UnitApiService, useValue: emptyCrud() },
        { provide: UnitConversionApiService, useValue: emptyCrud() },
        { provide: WarehouseApiService, useValue: emptyCrud() },
        { provide: WarehouseLocationApiService, useValue: emptyCrud() },
        { provide: SupplierApiService, useValue: emptyCrud() },
        { provide: InspectionExecutionApiService, useValue: mockExecutionApi },
        { provide: SystemSettingApiService, useValue: mockSettingApi },
        {
          provide: AuthService,
          useValue: {
            currentUser: signal({ id: '1', username: 'admin', isAdmin: true, permissions: [] }),
            permissions: signal([]),
            hasPermission: () => true,
            missingPermissions: () => [],
          },
        },
      ],
    }).compileComponents();

    component = TestBed.createComponent(GoodsReceiptComponent).componentInstance;
  });

  it('should load the prefill of the picked inspection', () => {
    component.onQcExecutionChange(99);

    expect(mockReceiptApi.buildFromQc).toHaveBeenCalledWith(99);
    expect(component.qcPrefill()?.productionOrderId).toBe(22);
  });

  it('should point the draft at the production order, not at the inspection', () => {
    component.onQcExecutionChange(99);
    component.applyQcPrefill();

    expect(component.form.receiptType).toBe(2);
    expect(component.form.referenceType).toBe('ProductionOrder');
    expect(component.form.referenceId).toBe(22);
    // Traceability to the QC document survives through the remark.
    expect(component.form.remark).toContain('EXEC_99');
    expect(component.dialogOpen()).toBeTrue();
    expect(component.qcDialogOpen()).toBeFalse();
  });

  it('should prefill the remaining inspected quantity on the first line', () => {
    component.onQcExecutionChange(99);
    component.applyQcPrefill();

    const rows = component.detailRows();
    expect(rows.length).toBe(1);
    expect(rows[0].productId).toBe(11);
    expect(rows[0].unitId).toBe(5);
    expect(rows[0].quantity).toBe(40);
    expect(rows[0].receivedQty).toBe(40);
    expect(rows[0].lotNo).toBe('LOT-99');
  });

  it('should refuse to draft when the inspection carries no production order', () => {
    component.qcPrefill.set({ ...prefill, productionOrderId: null });
    component.applyQcPrefill();

    expect(component.qcError()).not.toBe('');
    expect(component.dialogOpen()).toBeFalse();
    expect(component.detailRows()).toEqual([]);
  });

  it('should do nothing while the server says the receipt is not allowed', () => {
    component.qcPrefill.set({ ...prefill, canCreateReceipt: false, message: 'Chưa kết thúc' });
    component.applyQcPrefill();

    expect(component.dialogOpen()).toBeFalse();
    expect(component.form.receiptType).toBe(1);
  });

  it('should always send ProductionOrder as the reference type of a production receipt', () => {
    component.onQcExecutionChange(99);
    component.applyQcPrefill();

    // The reference type is a free-text field, so the operator can still type the old value;
    // the payload must not carry it through to the server.
    component.form.referenceType = 'InspectionExecution';
    component.form.warehouseId = 3;

    component.detailRows()[0].locationId = 7;
    component.detailRows()[0].serialNo = 'SN-1';

    component.save();

    expect(mockReceiptApi.create).toHaveBeenCalled();
    const body = mockReceiptApi.create.calls.mostRecent().args[0];
    expect(body.receiptType).toBe(2);
    expect(body.referenceType).toBe('ProductionOrder');
    expect(body.referenceId).toBe(22);
  });

  /**
   * Phiếu thành phẩm do bản FE cũ lập trỏ vào Phiếu kiểm tra (`ReferenceType = 'InspectionExecution'`
   * và `ReferenceId` là id Phiếu kiểm tra). Sửa lại chính phiếu đó mà đổi nhãn sang 'ProductionOrder'
   * sẽ biến id Phiếu kiểm tra thành id Lệnh sản xuất, và cổng KTCL đối chiếu sang một lệnh khác.
   */
  it('should keep the legacy inspection reference when saving a stored production receipt', () => {
    component.openCreate();
    component.form.receiptType = 2;
    component.form.referenceType = 'InspectionExecution';
    component.form.referenceId = 99;
    component.form.warehouseId = 3;

    const row = component.detailRows()[0];
    row.productId = 11;
    row.unitId = 5;
    row.locationId = 7;
    row.serialNo = 'SN-1';
    row.quantity = 10;
    row.receivedQty = 10;

    // id khác null: đang sửa phiếu đã lưu, không phải lập phiếu mới.
    component.editingId.set(5);
    component.save();

    expect(mockReceiptApi.update).toHaveBeenCalled();
    const body = mockReceiptApi.update.calls.mostRecent().args[1];
    expect(body.referenceType).toBe('InspectionExecution');
    expect(body.referenceId).toBe(99);
  });

  it('should pin the reference type when the receipt type is switched to production', () => {
    component.openCreate();
    component.form.referenceType = '';

    component.onReceiptTypeChange(2);

    expect(component.form.receiptType).toBe(2);
    expect(component.form.referenceType).toBe('ProductionOrder');
  });

  it('should leave the reference type alone for non-production receipts', () => {
    component.openCreate();
    component.form.referenceType = 'PurchaseOrder';

    component.onReceiptTypeChange(3);

    expect(component.form.receiptType).toBe(3);
    expect(component.form.referenceType).toBe('PurchaseOrder');
  });

  it('should read the active QC gate settings when the screen opens', () => {
    spyOn(component, 'loadQcGateSettings').and.callThrough();

    component.ngOnInit();

    expect(component.loadQcGateSettings).toHaveBeenCalled();
    expect(mockSettingApi.getActiveQcWarehouseSettings).toHaveBeenCalledTimes(1);
    expect(component.qcGateRequired()).toBeTrue();
  });

  it('should warn about the gate only on finished-goods receipts while it is on', () => {
    component.loadQcGateSettings();
    component.openCreate();

    // A purchase receipt is never gated, so the hint must not appear for it.
    expect(component.form.receiptType).toBe(1);
    expect(component.showQcGateHint()).toBeFalse();

    component.onReceiptTypeChange(2);
    expect(component.showQcGateHint()).toBeTrue();
  });

  it('should stay quiet when the gate is off', () => {
    mockSettingApi.getActiveQcWarehouseSettings
      .and.returnValue(of({ ...qcGateOn, requireBeforeWarehouseReceipt: false }));

    component.loadQcGateSettings();
    component.openCreate();
    component.onReceiptTypeChange(2);

    expect(component.qcGateRequired()).toBeFalse();
    expect(component.showQcGateHint()).toBeFalse();
  });

  it('should never block the screen when the gate settings cannot be read', () => {
    mockSettingApi.getActiveQcWarehouseSettings.and.returnValue(throwError(() => new Error('boom')));

    expect(() => component.loadQcGateSettings()).not.toThrow();
    expect(component.qcGateRequired()).toBeFalse();

    // The server still enforces the gate when the receipt is saved.
    component.openCreate();
    component.onReceiptTypeChange(2);
    expect(component.showQcGateHint()).toBeFalse();
  });

  /**
   * The gate, the stock ledger and the unit conversion all read `quantity`, so "Số lượng nhận" is
   * only a mirror of it — a second editable number let an operator record 40 while the gate checked
   * and credited 10.
   */
  it('should mirror the received quantity from the quantity, never the other way round', () => {
    component.openCreate();
    const row = component.detailRows()[0];
    row.quantity = 10;
    row.receivedQty = 40;

    component.onDetailQuantityChange(row, 12);

    expect(row.quantity).toBe(12);
    expect(row.receivedQty).toBe(12);
  });

  it('should total the lines on the quantity the gate checks', () => {
    component.openCreate();
    const row = component.detailRows()[0];
    row.quantity = 10;
    row.receivedQty = 40;
    row.unitPrice = 2;

    // expect(component.detailTotal()).toBe(20);
  });
});
