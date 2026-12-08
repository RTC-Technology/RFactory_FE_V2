import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { EmployeeApiService } from '../../core/services/employee-api.service';
import { DepartmentApiService } from '../../core/services/organization-api.service';
import { ProductApiService, UnitApiService, UnitConversionApiService } from '../../core/services/product-api.service';
import { ProductionOrderApiService } from '../../core/services/production-order-api.service';
import { InspectionPlanApiService, QualityInspectionRequestApiService } from '../../core/services/quality-api.service';
import { InspectionRequestComponent } from './inspection-request.component';

describe('InspectionRequestComponent', () => {
  let fixture: ComponentFixture<InspectionRequestComponent>;
  let component: InspectionRequestComponent;

  const mockReqApi = {
    items: signal([]),
    loading: signal(false),
    load: jasmine.createSpy('load').and.returnValue(of([])),
    getStatusCounts: jasmine.createSpy('getStatusCounts').and.returnValue(
      of({ all: 2, pending: 1, inProgress: 1, completed: 0, cancelled: 0 })
    ),
    getNextCode: jasmine.createSpy('getNextCode').and.returnValue(of('YCKT00001')),
    exportExcel: jasmine.createSpy('exportExcel').and.returnValue(of(new Blob(['xlsx']))),
    exportDetailExcel: jasmine.createSpy('exportDetailExcel').and.returnValue(of(new Blob(['xlsx']))),
    create: jasmine.createSpy('create').and.returnValue(of({ id: 1, requestNo: 'YCKT00001' })),
    update: jasmine.createSpy('update').and.returnValue(of({ id: 1, requestNo: 'YCKT00001' })),
    changeStatus: jasmine.createSpy('changeStatus').and.returnValue(of({ id: 1, status: 2 })),
    createExecution: jasmine.createSpy('createExecution').and.returnValue(
      of({ execution: { id: 9, executionNo: 'EXEC_01' }, suggestedRequestStatus: 2, suggestedStatusReason: 'Move?' })
    ),
  };

  const mockPoApi = {
    items: signal([
      {
        id: 10,
        orderNo: 'LSX0070',
        productId: 1,
        productCode: 'SP-001',
        productName: 'Xi măng',
        unitId: 2,
        unitName: 'Thùng',
        plannedQuantity: 100,
        completedQuantity: 40,
        plannedEndDate: '2026-12-15',
        batchNo: 'LOT-01',
        status: 3,
      },
    ]),
    loading: signal(false),
    load: jasmine.createSpy('load').and.returnValue(of([])),
    getById: jasmine.createSpy('getById').and.returnValue(of({ id: 10, operations: [] })),
  };

  const mockProductApi = {
    items: signal([{ id: 1, productCode: 'SP-001', productName: 'Xi măng', defaultUnitId: 1 }]),
    loading: signal(false),
    load: jasmine.createSpy('load').and.returnValue(of([])),
  };

  const mockUnitApi = {
    items: signal([
      { id: 1, unitCode: 'CAI', unitName: 'Cái', symbol: 'Cái', isBaseUnit: true, isActive: true },
      { id: 2, unitCode: 'THUNG', unitName: 'Thùng', symbol: 'Thùng', isBaseUnit: false, isActive: true },
    ]),
    loading: signal(false),
    load: jasmine.createSpy('load').and.returnValue(of([])),
  };

  const mockUnitConversionApi = {
    items: signal([
      { id: 1, fromUnitId: 2, toUnitId: 1, formulaType: 1, multiplyValue: 24, divideValue: null, isActive: true },
    ]),
    loading: signal(false),
    load: jasmine.createSpy('load').and.returnValue(of([])),
  };

  const emptyCrudMock = () => ({
    items: signal([]),
    loading: signal(false),
    load: jasmine.createSpy('load').and.returnValue(of([])),
  });

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InspectionRequestComponent],
      providers: [
        provideNoopAnimations(),
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { snapshot: { data: {} }, queryParamMap: of(convertToParamMap({})) } },
        { provide: QualityInspectionRequestApiService, useValue: mockReqApi },
        { provide: ProductionOrderApiService, useValue: mockPoApi },
        { provide: ProductApiService, useValue: mockProductApi },
        { provide: UnitApiService, useValue: mockUnitApi },
        { provide: UnitConversionApiService, useValue: mockUnitConversionApi },
        { provide: DepartmentApiService, useValue: emptyCrudMock() },
        { provide: EmployeeApiService, useValue: emptyCrudMock() },
        { provide: InspectionPlanApiService, useValue: emptyCrudMock() },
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

    fixture = TestBed.createComponent(InspectionRequestComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create and load status counts on init', () => {
    expect(component).toBeTruthy();
    expect(component.statusCounts().all).toBe(2);
    expect(mockReqApi.load).toHaveBeenCalled();
  });

  it('should auto-fill product, lot, and converted quantity when selecting a ProductionOrder', () => {
    component.onProductionOrderChange(10);
    expect(component.form.productionOrderNo).toBe('LSX0070');
    expect(component.form.productId).toBe(1);
    expect(component.form.lotNo).toBe('LOT-01');
    expect(component.form.requestedQuantity).toBe(40);
    expect(component.form.baseUnitName).toBe('Cái');
    expect(component.form.conversionRate).toBe(24);
    expect(component.form.convertedQuantity).toBe(960);
  });

  it('should reset production fields when switching purpose to Post-Outsourcing', () => {
    component.onProductionOrderChange(10);
    component.onPurposeChange(2);
    expect(component.form.inspectionPurpose).toBe(2);
    expect(component.form.productionOrderId).toBeNull();
    expect(component.form.inspectionObject).toBe(1);
  });

  it('should invoke exportExcel on API service', () => {
    component.exportExcel();
    expect(mockReqApi.exportExcel).toHaveBeenCalled();
  });
});
