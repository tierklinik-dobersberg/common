import { Component, input } from "@angular/core";
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideInbox, lucideTriangleAlert } from '@ng-icons/lucide';

export interface Filter {
  reset(): void;
  open(): void;
}

@Component({
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: 'tkd-empty-table',
  standalone: true,
  templateUrl: './empty-table.component.html',
  providers: provideIcons({lucideTriangleAlert, lucideInbox}),
  imports: [
    NgIcon,
  ],
})
export class TkdEmptyTableComponent {
  readonly loading = input(false);
  readonly totalCount = input.required<number>()
  readonly filteredCount = input.required<number>();
  readonly filter = input<Filter | null>(null);

  protected readonly buttonClasses = 'inline-flex h-10 items-center justify-center rounded-md bg-secondary px-4 py-2 text-sm font-medium text-secondary-foreground ring-offset-background transition-colors hover:bg-secondary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50';
}
