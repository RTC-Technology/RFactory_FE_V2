import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { QcWarehouseSettingsDto } from '../../domain/models/system-setting.model';
import { SystemSettingApiService } from './system-setting-api.service';

describe('SystemSettingApiService (QC before warehouse)', () => {
  let service: SystemSettingApiService;
  let httpMock: HttpTestingController;

  const settings: QcWarehouseSettingsDto = {
    requireBeforeWarehouseReceipt: true,
    productionStatusRule: 'AnyApproved',
    deductInspectedQtyOnReceipt: true,
    autoCreateReceipt: false,
    autoCreateReceiptBy: ['Passed', 'Repairable'],
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    service = TestBed.inject(SystemSettingApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should read the QC warehouse settings and unwrap the payload', () => {
    service.getQcWarehouseSettings().subscribe(result => {
      expect(result.requireBeforeWarehouseReceipt).toBeTrue();
      expect(result.productionStatusRule).toBe('AnyApproved');
      expect(result.autoCreateReceiptBy).toEqual(['Passed', 'Repairable']);
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/settings/qc-warehouse`);
    expect(req.request.method).toBe('GET');
    req.flush({ success: true, statusCode: 200, data: settings });
  });

  it('should read the read-only active settings used by operational screens', () => {
    service.getActiveQcWarehouseSettings().subscribe(result => {
      expect(result.deductInspectedQtyOnReceipt).toBeTrue();
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/settings/qc-warehouse/active`);
    expect(req.request.method).toBe('GET');
    req.flush({ success: true, statusCode: 200, data: settings });
  });

  it('should PUT the whole settings payload back', () => {
    service.updateQcWarehouseSettings(settings).subscribe(result => {
      expect(result.productionStatusRule).toBe('AnyApproved');
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/settings/qc-warehouse`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(settings);
    req.flush({ success: true, statusCode: 200, data: settings });
  });

  it('should GET and PUT packing settings and barcode config', () => {
    const packingCfg = {
      enableManagement: true,
      enableMinMaxConversion: true,
      prePackQtyVariancePolicy: 'WarnAndBlock' as const,
    };

    service.updatePackingSettings(packingCfg).subscribe(result => {
      expect(result.enableManagement).toBeTrue();
      expect(result.prePackQtyVariancePolicy).toBe('WarnAndBlock');
    });
    const req1 = httpMock.expectOne(`${environment.apiUrl}/settings/packing`);
    expect(req1.request.method).toBe('PUT');
    req1.flush({ success: true, statusCode: 200, data: packingCfg });

    const barcodeCfg = { separator: '|', fields: ['PackageCode', 'ProductCode'] };
    service.updatePackingBarcodeConfig(barcodeCfg).subscribe(result => {
      expect(result.separator).toBe('|');
      expect(result.fields).toEqual(['PackageCode', 'ProductCode']);
    });
    const req2 = httpMock.expectOne(`${environment.apiUrl}/settings/packing/barcode-config`);
    expect(req2.request.method).toBe('PUT');
    req2.flush({ success: true, statusCode: 200, data: barcodeCfg });
  });
});
