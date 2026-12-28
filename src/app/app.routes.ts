import { Routes } from '@angular/router';
import { ShellComponent } from './layout/shell/shell.component';
import { authGuard } from './core/guards/auth.guard';
import { permissionGuard } from './core/guards/permission.guard';
import { PERMISSIONS } from './core/auth/permissions';

export const routes: Routes = [
	{
		path: 'login',
		loadComponent: () => import('./pages/login/login.component').then(m => m.LoginComponent),
		// Never cached: it is not a tab, and TabReuseStrategy would otherwise hand the next
		// visit the same instance the previous sign-in left mid-submit.
		data: { reuse: false },
	},
	{
		path: '',
		component: ShellComponent,
		canActivate: [authGuard],
		children: [
			{ path: '', redirectTo: 'dashboard', pathMatch: 'full' },
			{
				// Deliberately ungated: it is the landing route every redirect falls back to, so
				// gating it would leave a user with no permissions bouncing between here and
				// /forbidden.
				path: 'dashboard',
				loadComponent: () =>
					import('./pages/dashboard/dashboard.component').then(m => m.DashboardComponent),
			},
			{
				// Organization/user declaration. Kept on `/users` rather than redirecting from
				// an `/organizations` alias: a redirect would leave TabService opening one tab
				// for the requested route and a second for the settled one.
				// Organization/user declaration. The screen reads both, so it needs both view
				// codes — `permissionMode: 'all'`, since holding only one would leave a panel
				// permanently erroring on 403.
				path: 'users',
				loadComponent: () =>
					import('./pages/organization/organization.component').then(m => m.OrganizationComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [PERMISSIONS.organization.view, PERMISSIONS.user.view],
					permissionMode: 'all',
				},
			},
			{
				path: 'settings',
				loadComponent: () =>
					import('./pages/settings/settings.component').then(m => m.SettingsComponent),
				canActivate: [permissionGuard],
				data: { permissions: [PERMISSIONS.settings.view] },
			},
			{
				path: 'factory-structure',
				loadComponent: () =>
					import('./pages/factory-structure/factory-structure.component').then(m => m.FactoryStructureComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [PERMISSIONS.factory.view, PERMISSIONS.area.view, PERMISSIONS.line.view],
					permissionMode: 'all',
				},
			},
			{
				path: 'units',
				loadComponent: () =>
					import('./pages/unit/unit.component').then(m => m.UnitComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.unitCategory.view, PERMISSIONS.unit.view, PERMISSIONS.unitConversion.view,
					],
					permissionMode: 'all',
				},
			},
			{
				path: 'product-types',
				loadComponent: () =>
					import('./pages/product-type/product-type.component').then(m => m.ProductTypeComponent),
				canActivate: [permissionGuard],
				data: { permissions: [PERMISSIONS.productType.view] },
			},
			{
				path: 'product-groups',
				loadComponent: () =>
					import('./pages/product-group/product-group.component').then(m => m.ProductGroupComponent),
				canActivate: [permissionGuard],
				data: { permissions: [PERMISSIONS.productGroup.view] },
			},
			{
				// Reads types and units to label and pick, plus BOMs, routings and their operations.
				path: 'products',
				loadComponent: () =>
					import('./pages/product/product.component').then(m => m.ProductComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.product.view, PERMISSIONS.productType.view, PERMISSIONS.unit.view,
						PERMISSIONS.bom.view, PERMISSIONS.routing.view, PERMISSIONS.routingOperation.view,
					],
					permissionMode: 'all',
				},
			},
			{
				path: 'boms',
				loadComponent: () =>
					import('./pages/bom/bom.component').then(m => m.BomComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.bom.view,
						PERMISSIONS.bomDetail.view,
					],
					permissionMode: 'all',
				},
			},
			{
				path: 'routings',
				loadComponent: () =>
					import('./pages/routing/routing.component').then(m => m.RoutingComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.routing.view,
						PERMISSIONS.routingOperation.view,
					],
					permissionMode: 'all',
				},
			},
			{
				path: 'shifts',
				loadComponent: () =>
					import('./pages/shift/shift.component').then(m => m.ShiftComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [PERMISSIONS.shift.view, PERMISSIONS.shiftBreak.view],
					permissionMode: 'all',
				},
			},
			{
				// Also reads lines and areas to show and pick a machine's location.
				path: 'machines',
				loadComponent: () =>
					import('./pages/machine/machine.component').then(m => m.MachineComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.machineType.view, PERMISSIONS.machine.view,
						PERMISSIONS.area.view, PERMISSIONS.line.view,
					],
					permissionMode: 'all',
				},
			},
			{
				// Reads the permission catalogue to assign rights, and users/organizations to
				// pick members.
				path: 'user-groups',
				loadComponent: () =>
					import('./pages/user-group/user-group.component').then(m => m.UserGroupComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.userGroup.view, PERMISSIONS.function.view,
						PERMISSIONS.functionGroup.view, PERMISSIONS.user.view, PERMISSIONS.organization.view,
					],
					permissionMode: 'all',
				},
			},
			{
				// Reads menus to refuse deleting a permission a menu item still points at.
				path: 'functions',
				loadComponent: () =>
					import('./pages/function/function.component').then(m => m.FunctionComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.functionGroup.view, PERMISSIONS.function.view, PERMISSIONS.menu.view,
					],
					permissionMode: 'all',
				},
			},
			{
				// Reads the permission catalogue to gate menu items.
				path: 'menu-manager',
				loadComponent: () =>
					import('./pages/menu-manager/menu-manager.component').then(m => m.MenuManagerComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [PERMISSIONS.menu.view, PERMISSIONS.function.view],
					permissionMode: 'all',
				},
			},


			{
				// Reads receipts and their lines, plus products and units — the detail grid's row
				// pickers are driven from those two, not just labelled by them — and warehouses
				// and storage locations to name where the goods landed. `reload()` forkJoins all
				// six, so one missing view code fails the whole screen rather than one panel.
				path: 'goods-receipt',
				loadComponent: () =>
					import('./pages/goods-receipt/goods-receipt.component').then(m => m.GoodsReceiptComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.goodsReceipt.view, PERMISSIONS.goodsReceiptDetail.view,
						PERMISSIONS.product.view, PERMISSIONS.unit.view,
						PERMISSIONS.warehouse.view, PERMISSIONS.warehouseLocation.view,
					],
					permissionMode: 'all',
				},
			},



			{
				path: 'warehouses',
				loadComponent: () =>
					import('./pages/warehouse/warehouse.component').then(m => m.WarehouseComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.warehouse.view,
						PERMISSIONS.warehouseZone.view,
						PERMISSIONS.warehouseLocation.view,
					],
					permissionMode: 'all',
				},
			},

			//supplier
			{
				path: 'supplier',
				loadComponent: () =>
					import('./pages/supplier/supplier.component').then(m => m.SupplierComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.supplier.view,
					],
					permissionMode: 'all',
				},
			},
			//customer
			{
				path: 'customer',
				loadComponent: () =>
					import('./pages/customer/customer.component').then(m => m.CustomerComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.customer.view,
						PERMISSIONS.customerContact.view,
					],
					permissionMode: 'all',
				},
			},
			//lot rule
			{
				path: 'lot-rule',
				loadComponent: () =>
					import('./pages/lot-rule/lot-rule.component').then(m => m.LotRuleComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.lotRule.view,
						PERMISSIONS.productLotRule.view,
						PERMISSIONS.lotRuleSequence.view,
					],
					permissionMode: 'all',
				},
			},
			//serial rule
			{
				path: 'serial-rule',
				loadComponent: () =>
					import('./pages/serial-rule/serial-rule.component').then(m => m.SerialRuleComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.serialRule.view,
					],
					permissionMode: 'all',
				},
			},

			//goods issue
			{
				// Reads receipts and their lines, plus products and units — the detail grid's row
				// pickers are driven from those two, not just labelled by them — and warehouses
				// and storage locations to name where the goods landed. `reload()` forkJoins all
				// six, so one missing view code fails the whole screen rather than one panel.
				path: 'goods-issue',
				loadComponent: () =>
					import('./pages/goods-issue/goods-issue.component').then(m => m.GoodsIssueComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.goodsIssue.view, PERMISSIONS.goodsReceiptDetail.view,
						PERMISSIONS.product.view, PERMISSIONS.unit.view,
						PERMISSIONS.warehouse.view, PERMISSIONS.warehouseLocation.view,
					],
					permissionMode: 'all',
				},
			},

			//inventory
			{
				// Reads receipts and their lines, plus products and units — the detail grid's row
				// pickers are driven from those two, not just labelled by them — and warehouses
				// and storage locations to name where the goods landed. `reload()` forkJoins all
				// six, so one missing view code fails the whole screen rather than one panel.
				path: 'inventory',
				loadComponent: () =>
					import('./pages/inventory/inventory.component').then(m => m.InventoryComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.inventory.view, PERMISSIONS.inventoryTransaction.view,
					],
					permissionMode: 'all',
				},
			},

			//purchase-order
			{
				path: 'purchase-order',
				loadComponent: () =>
					import('./pages/purchase-order/purchase-order.component').then(m => m.PurchaseOrderComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.purchaseOrder.view, PERMISSIONS.purchaseOrderDetail.view, PERMISSIONS.purchaseDeliverySchedule.view
					],
					permissionMode: 'all',
				},
			},

			//purchase-request
			{
				path: 'purchase-request',
				loadComponent: () =>
					import('./pages/purchase-request/purchase-request.component').then(m => m.PurchaseRequestComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.purchaseRequest.view,
						PERMISSIONS.purchaseRequestDetail.view,
					],
					permissionMode: 'all',
				},
			},

			//production-orders
			{
				path: 'production-orders',
				redirectTo: 'production-order',
				pathMatch: 'full',

			},
			{
				path: 'production-order',

				loadComponent: () =>
					import('./pages/production-order/production-order.component').then(m => m.ProductionOrderComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.productionOrder.view,
					],
					permissionMode: 'all',
				},
			},

			//detailed-production-plans
			{
				path: 'detailed-production-plans',
				loadComponent: () =>
					import('./pages/detailed-production-plan/detailed-production-plan.component').then(m => m.DetailedProductionPlanComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.detailedProductionPlan.view,
					],
					permissionMode: 'all',
				},
			},

			//qr-code
			{
				path: 'qr-code',
				loadComponent: () =>
					import('./pages/qr-code/qr-code.component').then(m => m.QrCodeComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.qrCode.view,
					],
					permissionMode: 'all',
				},
			},

			//label-templates
			{
				path: 'label-templates',
				loadComponent: () =>
					import('./pages/label-template/label-template.component').then(m => m.LabelTemplateComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.labelTemplate.view,
					],
					permissionMode: 'all',
				},
			},

			//packing-specifications
			{
				path: 'packing-specifications',
				loadComponent: () =>
					import('./pages/packing-specification/packing-specification.component').then(m => m.PackingSpecificationComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.packingSpecification.view,
					],
					permissionMode: 'all',
				},
			},

			//packing-numbering-rules
			{
				path: 'packing-numbering-rules',
				loadComponent: () =>
					import('./pages/packing-numbering-rule/packing-numbering-rule.component').then(m => m.PackingNumberingRuleComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.packingNumberingRule.view,
					],
					permissionMode: 'all',
				},
			},

			//packing-boms (Post-production Packing BOM)
			{
				path: 'packing-boms',
				loadComponent: () =>
					import('./pages/packing-bom/packing-bom.component').then(m => m.PackingBomComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.packingBom.view,
					],
					permissionMode: 'all',
				},
			},

			//packing-orders (Post-production Packing Order & Progress)
			{
				path: 'packing-orders',
				loadComponent: () =>
					import('./pages/packing-order/packing-order.component').then(m => m.PackingOrderComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.packingOrder.view,
					],
					permissionMode: 'all',
				},
			},

			//disassembly-boms (Disassembly BOM)
			{
				path: 'disassembly-boms',
				loadComponent: () =>
					import('./pages/disassembly-bom/disassembly-bom.component').then(m => m.DisassemblyBomComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.disassemblyBom.view,
					],
					permissionMode: 'all',
				},
			},

			//disassembly-orders (Disassembly Orders & Progress)
			{
				path: 'disassembly-orders',
				loadComponent: () =>
					import('./pages/disassembly-order/disassembly-order.component').then(m => m.DisassemblyOrderComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.disassemblyOrder.view,
					],
					permissionMode: 'all',
				},
			},

			//disassembly-statistics (Disassembly Statistics)
			{
				path: 'disassembly-statistics',
				loadComponent: () =>
					import('./pages/disassembly-statistic/disassembly-statistic.component').then(m => m.DisassemblyStatisticComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.disassemblyStatistic.view,
					],
					permissionMode: 'all',
				},
			},

			//picking-plan
			{
				path: 'picking-plan',
				loadComponent: () =>
					import('./pages/picking-plan/picking-plan.component').then(m => m.PickingPlanComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.pickingPlan.view,
						PERMISSIONS.pickingPlanSource.view,
						PERMISSIONS.pickingPlanItem.view,
						PERMISSIONS.pickingTicket.view
					],
					permissionMode: 'all',
				},
			},

			//delivery-note
			{
				path: 'delivery-note',
				loadComponent: () =>
					import('./pages/delivery-note/delivery-note.component').then(m => m.DeliveryNoteComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.deliveryNote.view,
						PERMISSIONS.deliveryNoteSource.view,
						PERMISSIONS.deliveryNoteItem.view,
						PERMISSIONS.deliveryNoteSender.view,
						PERMISSIONS.deliveryNoteReceiver.view
					],
					permissionMode: 'all',
				},
			},
			//packing
			{
				path: 'packing',
				loadComponent: () =>
					import('./pages/packing/packing.component').then(m => m.PackingComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.packingCheck.view,
						PERMISSIONS.packingCheckItem.view,
						PERMISSIONS.packingPackage.view,
						PERMISSIONS.packingPackageItem.view,
						PERMISSIONS.packingScanLog.view
					],
					permissionMode: 'all',
				},
			},

			{
				path: 'company',
				loadComponent: () =>
					import('./pages/company/company.component').then(m => m.CompanyComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.company.view
					],
					permissionMode: 'all',
				},
			},

			//workshop
			{
				path: 'workshop',
				loadComponent: () =>
					import('./pages/workshop/workshop.component').then(m => m.WorkshopComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.workshop.view
					],
					permissionMode: 'all',
				},
			},
			//department
			{
				path: 'department',
				loadComponent: () =>
					import('./pages/department/department.component').then(m => m.DepartmentComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.department.view
					],
					permissionMode: 'all',
				},
			},
			//work-center
			{
				path: 'work-center',
				loadComponent: () =>
					import('./pages/work-center/work-center.component').then(m => m.WorkCenterComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.workcenter.view
					],
					permissionMode: 'all',
				},
			},
			//production-team
			{
				path: 'production-team',
				loadComponent: () =>
					import('./pages/production-team/production-team.component').then(m => m.ProductionTeamComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.productionTeam.view
					],
					permissionMode: 'all',
				},
			},
			//quality-specification
			{
				path: 'quality-spec',
				loadComponent: () =>
					import('./pages/quality-specification/quality-specification.component').then(m => m.QualitySpecificationComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.qualitySpecification.view,
						PERMISSIONS.qualitySpecificationItem.view,
						PERMISSIONS.qualitySpecificationProduct.view,
					],
					permissionMode: 'all',
				},
			},
			//inspection-plan
			{
				path: 'inspection-plan',
				loadComponent: () =>
					import('./pages/inspection-plan/inspection-plan.component').then(m => m.InspectionPlanComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.inspectionPlan.view,
						PERMISSIONS.inspectionItem.view,
					],
					permissionMode: 'all',
				},
			},
			//inspection-request
			{
				path: 'inspection-request',
				loadComponent: () =>
					import('./pages/inspection-request/inspection-request.component').then(m => m.InspectionRequestComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.inspectionRequest.view,
					],
					permissionMode: 'all',
				},
			},
			//inspection-execution
			{
				path: 'inspection-execution',
				loadComponent: () =>
					import('./pages/inspection-execution/inspection-execution.component').then(m => m.InspectionExecutionComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.inspectionExecution.view,
						PERMISSIONS.inspectionResult.view,
					],
					permissionMode: 'all',
				},
			},
			//defect
			{
				path: 'defect',
				loadComponent: () =>
					import('./pages/defect/defect.component').then(m => m.DefectComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.defectGroup.view,
						PERMISSIONS.defect.view,
					],
					permissionMode: 'all',
				},
			},
			//sampling plan
			{
				path: 'sampling-plan',
				loadComponent: () =>
					import('./pages/sampling-plan/sampling-plan.component').then(m => m.SamplingPlanComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.samplingPlan.view,
						PERMISSIONS.samplingPlanRule.view,
					],
					permissionMode: 'all',
				},
			},
			//traceability-type
			{
				path: 'traceability-type',
				loadComponent: () =>
					import('./pages/traceability-type/traceability-type.component').then(m => m.TraceabilityTypeComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.traceabilityType.view,
					],
					permissionMode: 'all',
				},
			},
			//traceability-rule
			{
				path: 'traceability-rule',
				loadComponent: () =>
					import('./pages/traceability-rule/traceability-rule.component').then(m => m.TraceabilityRuleComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.traceabilityRule.view,
						PERMISSIONS.traceabilityRuleItem.view,
						PERMISSIONS.traceabilityType.view,
					],
					permissionMode: 'all',
				},
			},
			//maintenance-type
			{
				path: 'maintenance-type',
				loadComponent: () =>
					import('./pages/maintenance-type/maintenance-type.component').then(m => m.MaintenanceTypeComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.maintenanceType.view,
					],
					permissionMode: 'all',
				},
			},
			//maintenance-check-list
			{
				path: 'maintenance-checklist',
				loadComponent: () =>
					import('./pages/maintenance-checklist/maintenance-checklist.component').then(m => m.MaintenanceChecklistComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.maintenanceChecklist.view,
						PERMISSIONS.maintenanceChecklistItem.view,
					],
					permissionMode: 'all',
				},
			},
			//maintenance-plan
			{
				path: 'maintenance-plan',
				loadComponent: () =>
					import('./pages/maintenance-plan/maintenance-plan.component').then(m => m.MaintenancePlanComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.maintenancePlan.view,
						PERMISSIONS.maintenanceType.view,
					],
					permissionMode: 'all',
				},
			},
			//maintenance-order
			{
				path: 'maintenance-order',
				loadComponent: () =>
					import('./pages/maintenance-order/maintenance-order.component').then(m => m.MaintenanceOrderComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.maintenanceOrder.view,
						PERMISSIONS.maintenanceOrderChecklist.view,
						PERMISSIONS.maintenanceOrderChecklistItem.view,
					],
					permissionMode: 'all',
				},
			},

			//failure-code
			{
				path: 'failure-code',
				loadComponent: () =>
					import('./pages/failure-code/failure-code.component').then(m => m.FailureCodeComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.failureGroup.view,
						PERMISSIONS.failureCode.view,
					],
					permissionMode: 'all',
				},
			},
			//country
			{
				path: 'country',
				loadComponent: () =>
					import('./pages/country/country.component').then(m => m.CountryComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.country.view,
						PERMISSIONS.province.view,
						PERMISSIONS.district.view,
						PERMISSIONS.ward.view,
					],
					permissionMode: 'all',
				},
			},
			//currency
			{
				path: 'currency',
				loadComponent: () =>
					import('./pages/currency/currency.component').then(m => m.CurrencyComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.currency.view,
					],
					permissionMode: 'all',
				},
			},
			//sale-order
			{
				path: 'sale-order',
				loadComponent: () =>
					import('./pages/sales-order/sales-order.component').then(m => m.SalesOrderComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.salesOrder.view,
						PERMISSIONS.salesOrderItem.view,
						PERMISSIONS.salesOrderPaymentSchedule.view,
					],
					permissionMode: 'all',
				},
			},


			// ─── Aliases matching legacy / nested database menu URLs ───
			{
				path: 'equipment/machines',
				loadComponent: () => import('./pages/machine/machine.component').then(m => m.MachineComponent),
				canActivate: [permissionGuard],
				data: { permissions: [PERMISSIONS.machineType.view, PERMISSIONS.machine.view], permissionMode: 'all' },
			},
			{
				path: 'equipment/machine-status',
				loadComponent: () => import('./pages/machine-status/machine-status.component').then(m => m.MachineStatusComponent),
				canActivate: [permissionGuard],
				data: { permissions: [PERMISSIONS.machineStatus.view], permissionMode: 'all' },
			},
			{
				path: 'equipment/machine-types',
				loadComponent: () => import('./pages/machine/machine.component').then(m => m.MachineComponent),
				canActivate: [permissionGuard],
				data: { permissions: [PERMISSIONS.machineType.view, PERMISSIONS.machine.view], permissionMode: 'all' },
			},
			{
				path: 'products/types',
				loadComponent: () => import('./pages/product-type/product-type.component').then(m => m.ProductTypeComponent),
				canActivate: [permissionGuard],
				data: { permissions: [PERMISSIONS.productType.view] },
			},
			{
				path: 'products/units',
				loadComponent: () => import('./pages/unit/unit.component').then(m => m.UnitComponent),
				canActivate: [permissionGuard],
				data: { permissions: [PERMISSIONS.unitCategory.view, PERMISSIONS.unit.view, PERMISSIONS.unitConversion.view], permissionMode: 'all' },
			},
			{
				path: 'administration/users',
				loadComponent: () => import('./pages/organization/organization.component').then(m => m.OrganizationComponent),
				canActivate: [permissionGuard],
				data: { permissions: [PERMISSIONS.organization.view, PERMISSIONS.user.view], permissionMode: 'all' },
			},
			{
				path: 'administration/function-groups',
				loadComponent: () => import('./pages/user-group/user-group.component').then(m => m.UserGroupComponent),
				canActivate: [permissionGuard],
				data: { permissions: [PERMISSIONS.userGroup.view, PERMISSIONS.function.view], permissionMode: 'all' },
			},
			{
				path: 'administration/functions',
				loadComponent: () => import('./pages/function/function.component').then(m => m.FunctionComponent),
				canActivate: [permissionGuard],
				data: { permissions: [PERMISSIONS.functionGroup.view, PERMISSIONS.function.view, PERMISSIONS.menu.view], permissionMode: 'all' },
			},
			{
				path: 'administration/menus',
				loadComponent: () => import('./pages/menu-manager/menu-manager.component').then(m => m.MenuManagerComponent),
				canActivate: [permissionGuard],
				data: { permissions: [PERMISSIONS.menu.view, PERMISSIONS.function.view], permissionMode: 'all' },
			},
			{
				path: 'settings/organizations',
				loadComponent: () => import('./pages/organization/organization.component').then(m => m.OrganizationComponent),
				canActivate: [permissionGuard],
				data: { permissions: [PERMISSIONS.organization.view, PERMISSIONS.user.view], permissionMode: 'all' },
			},
			{
				path: 'settings/factories',
				loadComponent: () => import('./pages/factory-structure/factory-structure.component').then(m => m.FactoryStructureComponent),
				canActivate: [permissionGuard],
				data: { permissions: [PERMISSIONS.factory.view, PERMISSIONS.area.view, PERMISSIONS.line.view], permissionMode: 'all' },
			},
			{
				path: 'settings/lines',
				loadComponent: () => import('./pages/line/line.component').then(m => m.LineComponent),
				canActivate: [permissionGuard],
				data: { permissions: [PERMISSIONS.line.view, PERMISSIONS.area.view], permissionMode: 'all' },
			},
			{
				path: 'settings/shifts',
				loadComponent: () => import('./pages/shift/shift.component').then(m => m.ShiftComponent),
				canActivate: [permissionGuard],
				data: { permissions: [PERMISSIONS.shift.view, PERMISSIONS.shiftBreak.view], permissionMode: 'all' },
			},
			{
				path: 'production/orders',
				redirectTo: 'production-orders',
				pathMatch: 'full',
			},

			//employee
			{
				// Employee master data. Organization is carried through the payload but not
				// edited here yet, so the screen only needs its own four codes.
				path: 'employees',
				loadComponent: () =>
					import('./pages/employee/employee.component').then(m => m.EmployeeComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.employee.view,
					],
					permissionMode: 'all',
				},
			},

			//positions
			{
				path: 'positions',
				loadComponent: () =>
					import('./pages/position/position.component').then(m => m.PositionComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.position.view,
					],
					permissionMode: 'all',
				},
			},

			//skills
			{
				path: 'skills',
				loadComponent: () =>
					import('./pages/skill/skill.component').then(m => m.SkillComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.skill.view,
					],
					permissionMode: 'all',
				},
			},

			//production-request
			{
				path: 'production-request',
				loadComponent: () =>
					import('./pages/production-request/production-request.component').then(m => m.ProductionRequestComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.productionRequest.view,
						PERMISSIONS.productionRequestItem.view,
					],
					permissionMode: 'all',
				},
			},

			//production-plan
			{
				path: 'production-plan',
				loadComponent: () =>
					import('./pages/production-plan/production-plan.component').then(m => m.ProductionPlanComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.productionPlan.view,
						PERMISSIONS.productionPlanDetail.view,
						PERMISSIONS.productionPlanDemand.view,
					],
					permissionMode: 'all',
				},
			},
			//production-pla-material
			{
				path: 'production-plan-material',
				loadComponent: () =>
					import('./pages/production-plan-material/production-plan-material.component').then(m => m.ProductionPlanMaterialComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.productionPlanMaterial.view,
						PERMISSIONS.productionPlanMaterialBalance.view,
						PERMISSIONS.productionPlanMaterialSource.view,
					],
					permissionMode: 'all',
				},
			},
			//production-pla-material-Reservation
			{
				path: 'production-plan-material-reservation',
				loadComponent: () =>
					import('./pages/production-plan-material-reservation/production-plan-material-reservation.component').then(m => m.ProductionPlanMaterialReservationComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.productionPlanMaterialReservation.view,
						PERMISSIONS.productionPlanMaterialReservationDetail.view,
					],
					permissionMode: 'all',
				},
			},

			//work-calendar
			{
				path: 'work-calendar',
				loadComponent: () =>
					import('./pages/work-calendar/work-calendar.component').then(m => m.WorkCalendarComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.workCalendar.view,
						PERMISSIONS.workCalendarShift.view,
						PERMISSIONS.workCalendarException.view,
						PERMISSIONS.workCalendarAssignment.view,
					],
					permissionMode: 'all',
				},
			},

			//production-schedule
			{
				path: 'production-schedule',
				loadComponent: () =>
					import('./pages/production-schedule/production-schedule.component').then(m => m.ProductionScheduleComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.productionSchedule.view,
						PERMISSIONS.productionScheduleDetail.view,
					],
					permissionMode: 'all',
				},
			},

			//production-task
			{
				path: 'production-task',
				loadComponent: () =>
					import('./pages/production-task/production-task.component').then(m => m.ProductionTaskComponent),
				canActivate: [permissionGuard],
				data: {
					permissions: [
						PERMISSIONS.productionTask.view,
					],
					permissionMode: 'all',
				},
			},

			{
				path: 'gantt-demo',
				loadComponent: () => import('./pages/gantt-demo/gantt-demo.component').then(m => m.GanttDemoComponent),
			},
			{
				path: 'forbidden',
				loadComponent: () => import('./pages/forbidden/forbidden.component').then(m => m.ForbiddenComponent),
			},
		],
	},
	{ path: '**', redirectTo: 'dashboard' },
];
