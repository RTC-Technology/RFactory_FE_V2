import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { PERMISSIONS } from '../../core/auth/permissions';
import { AuthService } from '../../core/services/auth.service';
import { DetailedProductionPlanApiService } from '../../core/services/detailed-production-plan-api.service';
import { MachineApiService } from '../../core/services/equipment-api.service';
import { ProductionOrderApiService } from '../../core/services/production-order-api.service';
import { DetailedProductionPlanDto } from '../../domain/models/detailed-production-plan.model';
import { MachineDto } from '../../domain/models/equipment.model';
import { ProductionOrderDto } from '../../domain/models/production-order.model';
import { DashboardComponent, toGanttIsoDate, toLocalIsoDate } from './dashboard.component';

describe('DashboardComponent & Gantt filters', () => {
  const sampleMachines: MachineDto[] = [
    { id: 21, machineCode: 'MC-01', machineName: 'Máy CNC-01', status: 1 },
    { id: 22, machineCode: 'MC-02', machineName: 'Máy Ép-02', status: 1 },
  ];

  const sampleOrders: ProductionOrderDto[] = [
    {
      id: 1,
      createdDate: '2026-12-20T07:00:00Z',
      createdBy: 'admin',
      orderNo: 'LSX-001',
      orderType: 1,
      orderTypeName: 'MTS',
      productId: 10,
      productCode: 'SP-01',
      productName: 'Động cơ A',
      lineId: 5,
      lineName: 'Dây chuyền 1',
      factoryName: 'NM Bình Dương',
      plannedQuantity: 100,
      completedQuantity: 40,
      scrapQuantity: 0,
      progressPercentage: 40,
      plannedStartDate: '2020-01-01T08:00:00',
      plannedEndDate: '2020-01-05T17:00:00', // overdue vs today
      priority: 2,
      priorityName: 'Normal',
      status: 3, // InProgress
      statusName: 'In Progress',
    },
    {
      id: 2,
      createdDate: '2026-12-22T07:00:00Z',
      createdBy: 'admin',
      orderNo: 'LSX-002',
      orderType: 2,
      orderTypeName: 'MTO',
      productId: 11,
      productCode: 'SP-02',
      productName: 'Bơm B',
      lineId: null,
      lineName: null,
      plannedQuantity: 50,
      completedQuantity: 50,
      scrapQuantity: 0,
      progressPercentage: 100,
      plannedStartDate: '2026-12-22T00:00:00Z',
      plannedEndDate: '2026-12-20T00:00:00Z', // earlier than start -> clamped
      priority: 3,
      priorityName: 'High',
      status: 4, // Completed
      statusName: 'Completed',
    },
  ];

  const detailedOrder1: ProductionOrderDto = {
    ...sampleOrders[0],
    operations: [
      {
        id: 101,
        sequence: 1,
        operationCode: 'OP-CUT',
        operationName: 'Cắt phôi',
        machineId: 21,
        machineName: 'Máy CNC-01',
        plannedStartDate: '2026-12-20T08:00:00',
        plannedEndDate: '2026-12-21T17:00:00',
        status: 3,
      },
      {
        id: 102,
        sequence: 2,
        operationCode: 'OP-ASM',
        operationName: 'Lắp ráp',
        machineId: null,
        machineName: null,
        plannedStartDate: '2026-12-22T08:00:00',
        plannedEndDate: '2026-12-24T17:00:00',
        status: 2,
      },
    ],
  };

  const detailedOrder2: ProductionOrderDto = {
    ...sampleOrders[1],
    operations: [
      {
        id: 201,
        sequence: 1,
        operationCode: 'OP-PRESS',
        operationName: 'Ép khuôn',
        machineId: 22,
        machineName: 'Máy Ép-02',
        plannedStartDate: '2026-12-22T08:00:00',
        plannedEndDate: '2026-12-22T17:00:00',
        status: 3,
      },
    ],
  };

  const samplePlans: DetailedProductionPlanDto[] = [
    {
      id: 7,
      createdDate: '2026-12-18T00:00:00Z',
      createdBy: 'admin',
      planCode: 'KHCT-007',
      planName: 'Kế hoạch tuần 52',
      workshopId: 3,
      workshopName: 'Phân xưởng Cơ khí',
      lineName: 'Dây chuyền 1',
      periodType: 'DAY',
      fromDate: '2026-12-21T00:00:00Z',
      toDate: '2026-12-27T00:00:00Z',
      allocationMethod: 'FORWARD',
      status: 3,
      statusName: 'In Progress',
      totalRequiredQuantity: 200,
      totalPlannedQuantity: 150,
      productionOrderCount: 1,
      items: [],
      schedules: [
        {
          productId: 10,
          scheduleDate: '2026-12-21',
          capacity: 100,
          plannedQuantity: 100,
          isDayOff: false,
          isOvertime: false,
          productionOrderId: 1,
          productionOrderNo: 'LSX-001',
        },
      ],
    },
  ];

  function setup(options?: {
    permissions?: string[];
    ordersError?: boolean;
    plansError?: boolean;
    machinesError?: boolean;
  }) {
    const allowed = new Set(
      options?.permissions ?? [
        PERMISSIONS.productionOrder.view,
        PERMISSIONS.detailedProductionPlan.view,
        PERMISSIONS.machine.view,
      ],
    );

    const authMock = {
      hasPermission: jasmine.createSpy('hasPermission').and.callFake((perm: string) => allowed.has(perm)),
    };
    const orderApiMock = {
      load: jasmine
        .createSpy('load')
        .and.returnValue(options?.ordersError ? throwError(() => new Error('HTTP 500')) : of(sampleOrders)),
      getById: jasmine
        .createSpy('getById')
        .and.callFake((id: number) => of(id === 1 ? detailedOrder1 : detailedOrder2)),
    };
    const planApiMock = {
      load: jasmine
        .createSpy('load')
        .and.returnValue(options?.plansError ? throwError(() => new Error('HTTP 403')) : of(samplePlans)),
    };
    const machineApiMock = {
      load: jasmine
        .createSpy('load')
        .and.returnValue(options?.machinesError ? throwError(() => new Error('HTTP 403')) : of(sampleMachines)),
    };

    TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        provideNoopAnimations(),
        provideRouter([]),
        { provide: AuthService, useValue: authMock },
        { provide: ProductionOrderApiService, useValue: orderApiMock },
        { provide: DetailedProductionPlanApiService, useValue: planApiMock },
        { provide: MachineApiService, useValue: machineApiMock },
      ],
    });

    const fixture = TestBed.createComponent(DashboardComponent);
    fixture.detectChanges();
    return {
      fixture,
      component: fixture.componentInstance,
      authMock,
      orderApiMock,
      planApiMock,
      machineApiMock,
      router: TestBed.inject(Router),
    };
  }

  describe('Date helpers', () => {
    it('strips time components into strict YYYY-MM-DD', () => {
      expect(toGanttIsoDate('2026-12-25T08:30:00Z', '2026-01-01')).toBe('2026-12-25');
      expect(toGanttIsoDate('2026-12-25', '2026-01-01')).toBe('2026-12-25');
      expect(toGanttIsoDate(null, '2026-01-01')).toBe('2026-01-01');
      expect(toGanttIsoDate('   ', '2026-01-01')).toBe('2026-01-01');
      expect(toLocalIsoDate(new Date(2026, 11, 26))).toBe('2026-12-26');
    });
  });

  it('loads orders, machines, and plans when permitted, groups orders by Line, and computes KPIs', () => {
    const { component, orderApiMock, planApiMock, machineApiMock } = setup();

    expect(orderApiMock.load).toHaveBeenCalledTimes(1);
    expect(planApiMock.load).toHaveBeenCalledTimes(1);
    expect(machineApiMock.load).toHaveBeenCalledTimes(1);
    expect(component.ganttMode()).toBe('orders');

    expect(component.orderFilterOptions().map(o => o.value)).toEqual([1, 2]);
    expect(component.machineFilterOptions().map(m => m.value)).toEqual([21, 22]);

    const groups = component.ganttGroups();
    expect(groups.map(g => g.id)).toEqual(['line-5', 'line-unassigned']);

    const tasks = component.ganttTasks();
    expect(tasks.length).toBe(2);
    expect(tasks[0].startDate).toBe('2020-01-01');
    expect(tasks[0].endDate).toBe('2020-01-05');
    expect(tasks[1].startDate).toBe('2026-12-22');
    expect(tasks[1].endDate).toBe('2026-12-22');

    expect(component.ganttSummary()).toEqual({ total: 2, inProgress: 1, completed: 1, delayed: 1 });
  });

  it('filters Production Orders & Groups when a Lệnh sản xuất is selected', () => {
    const { component, orderApiMock } = setup();

    component.onOrderFilterChange(2);

    expect(orderApiMock.getById).toHaveBeenCalledWith(2);
    expect(component.ganttGroups().map(g => g.id)).toEqual(['line-unassigned']);
    expect(component.ganttTasks().map(t => t.code)).toEqual(['LSX-002']);
    expect(component.ganttSummary()).toEqual({ total: 1, inProgress: 0, completed: 1, delayed: 0 });
  });

  it('filters Production Orders by Device (Machine) after hydrating operations', () => {
    const { component, orderApiMock } = setup();

    component.onMachineFilterChange(22);

    expect(orderApiMock.getById).toHaveBeenCalledWith(1);
    expect(orderApiMock.getById).toHaveBeenCalledWith(2);
    // Only LSX-002 runs on Machine 22
    expect(component.ganttGroups().map(g => g.id)).toEqual(['line-unassigned']);
    expect(component.ganttTasks().map(t => t.code)).toEqual(['LSX-002']);
  });

  it('filters Operations strictly to selected Device & Lệnh sản xuất without empty groups', () => {
    const { component } = setup();

    component.setGanttMode('operations');
    expect(component.ganttTasks().length).toBe(3);
    expect(component.machineFilterOptions().some(m => m.value === 'unassigned')).toBeTrue();

    // Filter to unassigned device on LSX-001
    component.onOrderFilterChange(1);
    component.onMachineFilterChange('unassigned');

    expect(component.ganttGroups().map(g => g.id)).toEqual(['machine-unassigned']);
    expect(component.ganttTasks().map(t => t.id)).toEqual(['order-1-op-102']);
    expect(component.ganttTasks()[0].dependencies).toBeUndefined();

    component.clearFilters();
    expect(component.hasActiveFilters()).toBeFalse();
    expect(component.ganttTasks().length).toBe(3);
  });

  it('auto-switches from Detailed Plans to Operations when picking a Device filter', () => {
    const { component } = setup();

    component.setGanttMode('plans');
    expect(component.ganttMode()).toBe('plans');

    component.onMachineFilterChange(21);
    expect(component.ganttMode()).toBe('operations');
    expect(component.ganttGroups().map(g => g.id)).toEqual(['machine-21']);
    expect(component.ganttTasks().map(t => t.id)).toEqual(['order-1-op-101']);
  });

  it('filters Detailed Plans by Lệnh sản xuất via schedule linkage and navigates on double-click', () => {
    const { component, router } = setup();
    const navSpy = spyOn(router, 'navigateByUrl');

    component.setGanttMode('plans');
    component.onOrderFilterChange(2);
    expect(component.ganttTasks().length).toBe(0);

    component.onOrderFilterChange(1);
    expect(component.ganttGroups().map(g => g.id)).toEqual(['ws-3']);
    expect(component.ganttTasks().length).toBe(1);
    expect(component.ganttTasks()[0].code).toBe('KHCT-007');
    expect(component.ganttTasks()[0].progress).toBe(75);

    component.onGanttTaskDoubleClicked(component.ganttTasks()[0]);
    expect(navSpy).toHaveBeenCalledWith('/detailed-production-plans');
  });

  it('skips API requests when user lacks permissions', () => {
    const { component, orderApiMock, planApiMock, machineApiMock } = setup({ permissions: [] });

    expect(component.canViewAny()).toBeFalse();
    expect(orderApiMock.load).not.toHaveBeenCalled();
    expect(planApiMock.load).not.toHaveBeenCalled();
    expect(machineApiMock.load).not.toHaveBeenCalled();
  });

  it('recovers gracefully when API calls error out', () => {
    const { component } = setup({ ordersError: true, plansError: true, machinesError: true });

    expect(component.ganttTasks()).toEqual([]);
    expect(component.ganttSummary()).toEqual({ total: 0, inProgress: 0, completed: 0, delayed: 0 });
    expect(component.isLoading()).toBeFalse();
  });
});
