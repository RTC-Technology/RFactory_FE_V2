import { Component, DestroyRef, OnInit, inject, input, signal, viewChild } from '@angular/core';
import { MenuItem, MessageService } from 'primeng/api';
import { ContextMenu, ContextMenuModule } from 'primeng/contextmenu';
import { ToastModule } from 'primeng/toast';
import { TABLE_COPY_TOAST_KEY, TableContextMenuService } from './table-context-menu.service';

@Component({
	selector: 'app-table-copy-menu',
	standalone: true,
	imports: [ContextMenuModule, ToastModule],
	providers: [MessageService],
	template: `
		<p-contextMenu #menu [model]="items()" appendTo="body" styleClass="table-copy-menu" />
		<p-toast [key]="toastKey" position="top-right" />
	`,
})
export class TableCopyMenuComponent implements OnInit {
	private readonly menuService = inject(TableContextMenuService);
	private readonly messages = inject(MessageService);
	private readonly destroyRef = inject(DestroyRef);
	private readonly menu = viewChild<ContextMenu>('menu');

	/**
	 * Global default copy context menu is OFF by default.
	 * Use [appTableContextMenu] on specific tables for custom menus, or pass true here
	 * to enable the default copy menu on all read-only tables.
	 */
	readonly enableContextMenu = input(false);

	readonly toastKey = TABLE_COPY_TOAST_KEY;
	readonly items = signal<MenuItem[]>([]);

	ngOnInit(): void {
		const unregister = this.menuService.registerHost(
			(event, menuItems) => {
				this.items.set(menuItems);
				queueMicrotask(() => this.menu()?.show(event));
			},
			this.messages,
		);

		const onContextMenu = (event: MouseEvent) => this.handleContextMenu(event);
		const onClick = (event: MouseEvent) => this.handleClick(event);
		const onKeyDown = (event: KeyboardEvent) => this.handleKeyDown(event);

		document.addEventListener('contextmenu', onContextMenu, false);
		document.addEventListener('click', onClick, true);
		document.addEventListener('keydown', onKeyDown, false);

		this.destroyRef.onDestroy(() => {
			unregister();
			document.removeEventListener('contextmenu', onContextMenu, false);
			document.removeEventListener('click', onClick, true);
			document.removeEventListener('keydown', onKeyDown, false);
			this.menuService.setActiveCell(null);
		});
	}

	private handleClick(event: MouseEvent): void {
		const el = event.target instanceof Element ? event.target : null;
		// Keep active cell intact while clicking inside the context menu itself.
		if (el?.closest('.p-contextmenu')) return;

		const td = this.menuService.findReadonlyCell(event.target);
		this.menuService.setActiveCell(td);
	}

	private handleKeyDown(event: KeyboardEvent): void {
		if (event.defaultPrevented) return;
		if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey) return;
		if (event.key.toLowerCase() !== 'c') return;

		// Preserve normal copy behavior in form fields and contenteditable regions.
		const activeEl = document.activeElement as HTMLElement | null;
		if (activeEl && (activeEl.isContentEditable || activeEl.closest('input, textarea, select'))) {
			return;
		}

		// Preserve normal copy when the user manually selected text.
		if (window.getSelection()?.toString()) return;

		const td = this.menuService.activeCell();
		if (!td || !td.isConnected) {
			this.menuService.setActiveCell(null);
			return;
		}

		const value = this.menuService.extractCellText(td);
		if (!value) return;

		event.preventDefault();
		this.menuService.copy(value);
	}

	private handleContextMenu(event: MouseEvent): void {
		if (!this.enableContextMenu()) return;
		if (event.defaultPrevented) return;

		const el = event.target instanceof Element ? event.target : null;
		if (el?.closest('[data-custom-contextmenu]')) return;

		const td = this.menuService.findReadonlyCell(event.target);
		if (!td) return;

		this.menuService.setActiveCell(td);
		const ctx = this.menuService.buildContext(event, td);
		const menuItems = this.menuService.buildCopyItems(ctx);
		if (!menuItems.length) return;

		this.menuService.open(event, menuItems);
	}
}
