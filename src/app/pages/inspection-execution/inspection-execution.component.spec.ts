import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { EmployeeApiService } from '../../core/services/employee-api.service';
import { ProductApiService, UnitApiService } from '../../core/services/product-api.service';
import { ProductionOrderApiService } from '../../core/services/production-order-api.service';
import {
  DefectApiService,
  InspectionExecutionApiService,
  InspectionItemApiService,
  InspectionPlanApiService,
  InspectionResultApiService,
  QualityInspectionRequestApiService,
} from '../../core/services/quality-api.service';
import { InspectionExecutionComponent } from './inspection-execution.component';

describe('InspectionExecutionComponent', () => {
  let fixture: ComponentFixture<InspectionExecutionComponent>;
  let component: InspectionExecutionComponent;

  const mockExecApi = {
    items: signal([]),
    loading: signal(false),
    load: jasmine.createSpy('load').and.returnValue(of([])),
    exportExcel: jasmine.createSpy('exportExcel').and.returnValue(of(new Blob(['xlsx']))),
  };

  const mockReqApi = {
    items: signal([
      {
        id: 7,
        requestNo: 'YCKT00007',
        status: 1,
        inspectionObject: 1,
        productId: 11,
        productionOrderId: 22,
        productionOrderOperationId: null,
        lotNo: 'LOT-77',
        requestedQuantity: 15,
        assigneeId: 33,
      },
    ]),
    loading: signal(false),
    load: jasmine.createSpy('load').and.returnValue(of([])),
    changeStatus: jasmine.createSpy('changeStatus').and.returnValue(of({})),
  };

  const mockPoApi = {
    items: signal([
      { id: 22, orderNo: 'LSX-22', productCode: 'SP-11', productName: 'Bolt M8' },
    ]),
    loading: signal(false),
    load: jasmine.createSpy('load').and.returnValue(of([])),
  };

  const emptyCrud = () => ({
    items: signal([]),
    loading: signal(false),
    load: jasmine.createSpy('load').and.returnValue(of([])),
  });

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InspectionExecutionComponent],
      providers: [
        provideNoopAnimations(),
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { snapshot: { data: {} } } },
        { provide: InspectionExecutionApiService, useValue: mockExecApi },
        { provide: QualityInspectionRequestApiService, useValue: mockReqApi },
        { provide: ProductionOrderApiService, useValue: mockPoApi },
        { provide: InspectionPlanApiService, useValue: emptyCrud() },
        { provide: InspectionItemApiService, useValue: emptyCrud() },
        { provide: InspectionResultApiService, useValue: emptyCrud() },
        { provide: ProductApiService, useValue: emptyCrud() },
        { provide: EmployeeApiService, useValue: emptyCrud() },
        { provide: UnitApiService, useValue: emptyCrud() },
        { provide: DefectApiService, useValue: emptyCrud() },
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

    fixture = TestBed.createComponent(InspectionExecutionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should map productionOrderOptions from ProductionOrderApiService', () => {
    const opts = component.productionOrderOptions();
    expect(opts.length).toBe(1);
    expect(opts[0].value).toBe(22);
    expect(opts[0].label).toContain('LSX-22');
  });

  it('should populate form fields when selecting an InspectionRequest', () => {
    component.onInspectionRequestChange(7);
    expect(component.form.inspectionRequestId).toBe(7);
    expect(component.form.productId).toBe(11);
    expect(component.form.productionOrderId).toBe(22);
    expect(component.form.lotNo).toBe('LOT-77');
    expect(component.form.sampleSize).toBe(15);
    expect(component.form.inspectorId).toBe(33);
    expect(component.form.inspectionType).toBe(4);
  });

  it('should export Excel via InspectionExecutionApiService', () => {
    component.exportExcel(false);
    expect(mockExecApi.exportExcel).toHaveBeenCalled();
  });
});
