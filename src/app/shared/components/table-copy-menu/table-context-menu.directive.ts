import { Directive, HostListener, inject, input } from '@angular/core';
import { MenuItem } from 'primeng/api';
import { TableContextMenuFactory, TableContextMenuService } from './table-context-menu.service';

/**
 * Opt-in custom context menu for any PrimeNG p-table / p-treeTable.
 * Uses the single shared <p-contextMenu> rendered by TableCopyMenuComponent.
 *
 * Example:
 *   <p-table [appTableContextMenu]="buildMenu" [includeCopy]="true">
 */
@Directive({
	selector: '[appTableContextMenu]',
	standalone: true,
})
export class TableContextMenuDirective {
	private readonly menuService = inject(TableContextMenuService);

	/** Callback returning custom MenuItem[] for the right-clicked cell/row. */
	readonly appTableContextMenu = input.required<TableContextMenuFactory>();

	/** Append standard "Copy cell" / "Copy row" items after custom items. */
	readonly includeCopy = input(true);

	@HostListener('contextmenu', ['$event'])
	onContextMenu(event: MouseEvent): void {
		const td = this.menuService.findReadonlyCell(event.target);
		if (!td) return;

		this.menuService.setActiveCell(td);
		const ctx = this.menuService.buildContext(event, td);
		const customItems = this.appTableContextMenu()(ctx) ?? [];
		const items: MenuItem[] = [...customItems];

		if (this.includeCopy()) {
			const copyItems = this.menuService.buildCopyItems(ctx);
			if (copyItems.length > 0) {
				if (items.length > 0) items.push({ separator: true });
				items.push(...copyItems);
			}
		}

		if (!items.length) return;
		this.menuService.open(event, items);
	}
}
