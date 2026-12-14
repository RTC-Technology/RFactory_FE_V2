import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import {
  DisassemblyBomApiService,
  DisassemblyOrderApiService,
  DisassemblyStatisticApiService,
} from './disassembly-api.service';

describe('Disassembly API Services', () => {
  let bomApi: DisassemblyBomApiService;
  let orderApi: DisassemblyOrderApiService;
  let statApi: DisassemblyStatisticApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    bomApi = TestBed.inject(DisassemblyBomApiService);
    orderApi = TestBed.inject(DisassemblyOrderApiService);
    statApi = TestBed.inject(DisassemblyStatisticApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should call Disassembly BOM reverse lookup & clone endpoints', () => {
    bomApi.getByRecoveredProduct(2).subscribe(list => expect(list.length).toBe(1));
    const req = httpMock.expectOne(`${environment.apiUrl}/disassembly-boms/by-recovered-product/2`);
    expect(req.request.method).toBe('GET');
    req.flush({ success: true, data: [{ id: 10, bomCode: 'BOMTD00001' }] });

    bomApi.clone(10).subscribe(res => expect(res.bomCode).toBe('BOMTD00002'));
    const cloneReq = httpMock.expectOne(`${environment.apiUrl}/disassembly-boms/10/clone`);
    expect(cloneReq.request.method).toBe('POST');
    cloneReq.flush({ success: true, data: { id: 11, bomCode: 'BOMTD00002' } });
  });

  it('should call Disassembly Order demand wizard & status endpoints', () => {
    orderApi.getSourceDemands('SALES_ORDER', [500]).subscribe(lines => expect(lines.length).toBe(1));
    const req1 = httpMock.expectOne(`${environment.apiUrl}/disassembly-orders/source-demands?sourceType=SALES_ORDER`);
    expect(req1.request.method).toBe('POST');
    expect(req1.request.body).toEqual([500]);
    req1.flush({ success: true, data: [{ sourceDocNo: 'DH0001' }] });

    orderApi.changeStatus(1, 3, 'CompleteAll').subscribe();
    const req2 = httpMock.expectOne(`${environment.apiUrl}/disassembly-orders/1/status`);
    expect(req2.request.method).toBe('PUT');
    expect(req2.request.body).toEqual({ status: 3, operationCompletionMode: 'CompleteAll' });
    req2.flush({ success: true, data: { id: 1, status: 3 } });

    statApi.load({ disassemblyOrderId: 1 }).subscribe(rows => expect(rows.length).toBe(1));
    const req3 = httpMock.expectOne(`${environment.apiUrl}/disassembly-statistics?disassemblyOrderId=1`);
    expect(req3.request.method).toBe('GET');
    req3.flush({ success: true, data: [{ id: 5, ticketNo: 'TKTD00001' }] });
  });

  it('should call Disassembly compute, operation/issue status, QC/warehouse docs, and Excel exports', () => {
    orderApi
      .computeFromDemands('SALES_ORDER', [
        { sourceDocType: 'SALES_ORDER', sourceDocId: 500, sourceDocNo: 'DH01', recoveredProductId: 2, requestedRecoveredQty: 50, disassemblyBomId: 10 },
      ])
      .subscribe(draft => expect(draft.sourceItems.length).toBe(1));
    const cmpReq = httpMock.expectOne(`${environment.apiUrl}/disassembly-orders/compute-from-demands?sourceType=SALES_ORDER`);
    expect(cmpReq.request.method).toBe('POST');
    cmpReq.flush({ success: true, data: { sourceItems: [{ sourceProductId: 1, sourceQty: 100 }] } });

    orderApi.updateOperationStatus(1, 7, 3).subscribe();
    const opReq = httpMock.expectOne(`${environment.apiUrl}/disassembly-orders/1/operations/7/status`);
    expect(opReq.request.method).toBe('PUT');
    expect(opReq.request.body).toEqual({ status: 3 });
    opReq.flush({ success: true, data: { id: 1 } });

    orderApi.updateSourceIssueStatus(1, 3, 2).subscribe();
    const isReq = httpMock.expectOne(`${environment.apiUrl}/disassembly-orders/1/sources/3/issue-status`);
    expect(isReq.request.method).toBe('PUT');
    expect(isReq.request.body).toEqual({ issueStatus: 2 });
    isReq.flush({ success: true, data: { id: 1 } });

    orderApi.createGoodsIssue(1, 5, 'Xuất tháo dỡ').subscribe(res => expect(res.documentNo).toBe('YCX-LTD00001-01'));
    const giReq = httpMock.expectOne(`${environment.apiUrl}/disassembly-orders/1/create-goods-issue`);
    giReq.flush({ success: true, data: { documentId: 11, documentNo: 'YCX-LTD00001-01' } });

    orderApi.createQcRequest(1).subscribe(res => expect(res.lineCount).toBe(2));
    const qcReq = httpMock.expectOne(`${environment.apiUrl}/disassembly-orders/1/create-qc-request`);
    qcReq.flush({ success: true, data: { documentId: 12, documentNo: 'YCKT-TD-00001, YCKT-TD-00002', lineCount: 2 } });

    orderApi.createGoodsReceipt(1, 5).subscribe(res => expect(res.documentNo).toBe('PNK-TD-LTD00001-01'));
    const grReq = httpMock.expectOne(`${environment.apiUrl}/disassembly-orders/1/create-goods-receipt`);
    grReq.flush({ success: true, data: { documentId: 13, documentNo: 'PNK-TD-LTD00001-01' } });

    bomApi.exportExcel({ isActive: true }).subscribe(b => expect(b.size).toBeGreaterThan(0));
    httpMock.expectOne(r => r.url === `${environment.apiUrl}/disassembly-boms/export` && r.params.get('isActive') === 'true').flush(new Blob(['xlsx']));
  });
});
