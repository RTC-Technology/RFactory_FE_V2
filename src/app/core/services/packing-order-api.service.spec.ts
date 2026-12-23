import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { PackingBomApiService } from './packing-bom-api.service';
import { PackingOrderApiService } from './packing-order-api.service';

describe('PackingBomApiService & PackingOrderApiService', () => {
  let bomApi: PackingBomApiService;
  let orderApi: PackingOrderApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    bomApi = TestBed.inject(PackingBomApiService);
    orderApi = TestBed.inject(PackingOrderApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should call Packing BOM list, clone, and toggle active endpoints', () => {
    bomApi.load({ keyword: 'XM', isActive: true }).subscribe(list => {
      expect(list.length).toBe(1);
    });
    const loadReq = httpMock.expectOne(r => r.url === `${environment.apiUrl}/packing-boms` && r.params.get('keyword') === 'XM');
    expect(loadReq.request.method).toBe('GET');
    loadReq.flush({ success: true, data: [{ id: 1, bomCode: 'BOMDG00001' }] });

    bomApi.clone(1).subscribe(cloned => {
      expect(cloned.bomCode).toBe('BOMDG00002');
    });
    const cloneReq = httpMock.expectOne(`${environment.apiUrl}/packing-boms/1/clone`);
    expect(cloneReq.request.method).toBe('POST');
    cloneReq.flush({ success: true, data: { id: 2, bomCode: 'BOMDG00002' } });
  });

  it('should call Packing Order generatePackages, recordResults, and markPrinted', () => {
    orderApi.generatePackages(10).subscribe(res => expect(res.orderNo).toBe('LDG00001'));
    const genReq = httpMock.expectOne(`${environment.apiUrl}/packing-orders/10/generate-packages`);
    expect(genReq.request.method).toBe('POST');
    genReq.flush({ success: true, data: { id: 10, orderNo: 'LDG00001' } });

    orderApi.recordResults(10, { employeeId: 5, durationSeconds: 600, lines: [{ packageId: 1, qcResult: 1 }] }).subscribe();
    const recReq = httpMock.expectOne(`${environment.apiUrl}/packing-orders/10/record-results`);
    expect(recReq.request.method).toBe('POST');
    recReq.flush({ success: true, data: { id: 10, status: 2 } });

    orderApi.markPrinted(10, [1, 2]).subscribe();
    const prtReq = httpMock.expectOne(`${environment.apiUrl}/packing-orders/10/packages/mark-printed`);
    expect(prtReq.request.method).toBe('POST');
    expect(prtReq.request.body).toEqual({ packageIds: [1, 2] });
    prtReq.flush({ success: true, data: { id: 10 } });
  });

  it('should call Packing Order reallocate, QR lookup, warehouse issue/receipt, and export endpoints', () => {
    orderApi.reallocatePackageQty(10, 101, 15).subscribe(res => expect(res.id).toBe(10));
    const reReq = httpMock.expectOne(`${environment.apiUrl}/packing-orders/10/reallocate-package-qty`);
    expect(reReq.request.method).toBe('POST');
    expect(reReq.request.body).toEqual({ packageId: 101, newActualPrePackQty: 15 });
    reReq.flush({ success: true, data: { id: 10 } });

    orderApi.lookupPackage('LOT1;NM01-LDG00001-0001').subscribe(pkg => expect(pkg?.packageCode).toBe('NM01-LDG00001-0001'));
    const lkReq = httpMock.expectOne(
      r => r.url === `${environment.apiUrl}/packing-orders/packages/lookup` && r.params.get('payload') === 'LOT1;NM01-LDG00001-0001'
    );
    expect(lkReq.request.method).toBe('GET');
    lkReq.flush({ success: true, data: { id: 101, packageCode: 'NM01-LDG00001-0001' } });

    orderApi.createGoodsIssue(10, 5, null, 'Xuất VT').subscribe(doc => expect(doc.documentNo).toBe('YCVT-LDG00001-01'));
    const giReq = httpMock.expectOne(`${environment.apiUrl}/packing-orders/10/create-goods-issue`);
    expect(giReq.request.method).toBe('POST');
    expect(giReq.request.body).toEqual({ warehouseId: 5, requiredDate: null, remark: 'Xuất VT' });
    giReq.flush({ success: true, data: { documentId: 1, documentNo: 'YCVT-LDG00001-01' } });

    orderApi.createGoodsReceipt(10, 5, null, 'Nhập TP').subscribe(doc => expect(doc.documentNo).toBe('PNK-LDG00001-01'));
    const grReq = httpMock.expectOne(`${environment.apiUrl}/packing-orders/10/create-goods-receipt`);
    expect(grReq.request.method).toBe('POST');
    grReq.flush({ success: true, data: { documentId: 2, documentNo: 'PNK-LDG00001-01' } });

    orderApi.exportExcel({ keyword: 'LDG', status: 2 }).subscribe(blob => expect(blob.size).toBeGreaterThan(0));
    const exReq = httpMock.expectOne(
      r => r.url === `${environment.apiUrl}/packing-orders/export` && r.params.get('keyword') === 'LDG' && r.params.get('status') === '2'
    );
    expect(exReq.request.responseType).toBe('blob');
    exReq.flush(new Blob(['xlsx']));
  });
});
