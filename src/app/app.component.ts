import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TableCopyMenuComponent } from './shared/components/table-copy-menu/table-copy-menu.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, TableCopyMenuComponent],
  template: `<router-outlet></router-outlet><app-table-copy-menu />`,
  styles: [`:host { display: contents; }`]
})
export class AppComponent {}
