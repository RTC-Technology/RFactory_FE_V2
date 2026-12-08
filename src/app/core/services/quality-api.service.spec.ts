import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { InspectionExecutionApiService, QualityInspectionRequestApiService } from './quality-api.service';

describe('Quality API Services (Request & Excel Export)', () => {
  let reqService: QualityInspectionRequestApiService;
  let execService: InspectionExecutionApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    reqService = TestBed.inject(QualityInspectionRequestApiService);
    execService = TestBed.inject(InspectionExecutionApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should load inspection requests with filter params', () => {
    reqService.load({ status: 2, keyword: 'YCKT', inspectionObject: 1 }).subscribe(items => {
      expect(items.length).toBe(1);
      expect(items[0].requestNo).toBe('YCKT00001');
    });

    const req = httpMock.expectOne(r =>
      r.url === `${environment.apiUrl}/inspection/requests` &&
      r.params.get('status') === '2' &&
      r.params.get('keyword') === 'YCKT' &&
      r.params.get('inspectionObject') === '1'
    );
    expect(req.request.method).toBe('GET');
    req.flush({ success: true, statusCode: 200, data: [{ id: 1, requestNo: 'YCKT00001' }] });
  });

  it('should export inspection requests list and detail as Blobs', () => {
    reqService.exportExcel({ status: 1 }).subscribe(blob => {
      expect(blob.size).toBeGreaterThan(0);
    });

    const listReq = httpMock.expectOne(r =>
      r.url === `${environment.apiUrl}/inspection/requests/export` &&
      r.params.get('status') === '1'
    );
    expect(listReq.request.responseType).toBe('blob');
    listReq.flush(new Blob(['xlsx-data'], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));

    reqService.exportDetailExcel(42).subscribe(blob => {
      expect(blob.size).toBeGreaterThan(0);
    });

    const detailReq = httpMock.expectOne(`${environment.apiUrl}/inspection/requests/42/export`);
    expect(detailReq.request.responseType).toBe('blob');
    detailReq.flush(new Blob(['xlsx-detail'], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  });

  it('should export inspection executions with optional plan and execution filters', () => {
    execService.exportExcel(5, 10).subscribe(blob => {
      expect(blob.size).toBeGreaterThan(0);
    });

    const req = httpMock.expectOne(r =>
      r.url === `${environment.apiUrl}/inspection/executions/export` &&
      r.params.get('inspectionPlanId') === '5' &&
      r.params.get('executionId') === '10'
    );
    expect(req.request.responseType).toBe('blob');
    req.flush(new Blob(['xlsx-exec'], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  });
});
