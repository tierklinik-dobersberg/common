import { CdkColumnDef } from "@angular/cdk/table";
import { ChangeDetectionStrategy, Component, booleanAttribute, computed, inject, input, model } from "@angular/core";
import { NgIcon, provideIcons } from "@ng-icons/core";
import { lucideArrowDown, lucideArrowUpDown } from "@ng-icons/lucide";
import { hlm } from '@tierklinik-dobersberg/angular/utils/classes';
import type { ClassValue } from 'clsx';

export type SortDirection = 'ASC' | 'DESC';

export interface SortColumn<T extends Record<string, unknown>> {
  column: keyof T;
  direction: SortDirection;
}

const sortClasses = {
  'ASC': {
    icon: "lucideArrowDown",
    class: 'text-primary rotate-180',
  },
  'DESC': {
    icon: "lucideArrowDown",
    class: 'text-primary',
  },
  null: {
    icon: "lucideArrowUpDown",
    class: "text-primary/25"
  }
} as const;

const buttonClasses = 'inline-flex h-9 w-full flex-row flex-nowrap items-center justify-between overflow-hidden rounded-md px-3 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50';

/**
 * A sortable table header cell content.
 *
 * The column name is taken from the `column` input. If not set, the name of
 * the surrounding CDK column definition (`matColumnDef`/`cdkColumnDef`) is used.
 */
@Component({
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: 'tkd-sort-th',
  standalone: true,
  imports: [
    NgIcon,
  ],
  styles: [
    `:host {
      display: block;
      width: 100%;
    }`
  ],
  // eslint-disable-next-line @angular-eslint/no-host-metadata-property
  host: {
    '[class]': '_computedHostClass()'
  },
  providers: provideIcons({ lucideArrowDown, lucideArrowUpDown }),
  template: `
    <button type="button" (click)="update()" [class]="_buttonClasses">
      <span [class]="_computedContentClass()">
        <ng-content />
      </span>

      <ng-icon [name]="_computedIcon()" size="16" [class]="_computedClass()" />
    </button>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TkdTableSortColumnComponent<T extends Record<string, unknown>> {
  protected readonly _buttonClasses = buttonClasses;

  private readonly cellDef = inject(CdkColumnDef, { optional: true });

  /** The name of the column. Defaults to the name of the surrounding CDK column definition. */
  readonly column = input<keyof T | undefined>(undefined);

  /** Whether the header cell truncates its content (reduces the negative margin). */
  readonly truncate = input(false, { transform: booleanAttribute });

  /** The currently active sort direction */
  readonly current = model.required<SortColumn<T> | null>();

  readonly userClass = input<ClassValue>('', { alias: 'class' });

  protected readonly _columnName = computed<keyof T>(() => {
    const name = this.column() ?? this.cellDef?.name;
    if (name === undefined) {
      throw new Error('tkd-sort-th: either set the [column] input or use it inside a CDK column definition');
    }

    return name as keyof T;
  });

  protected readonly _computedContentClass = computed(() => {
    return hlm('text-ellipsis overflow-hidden whitespace-nowrap', this.userClass());
  })

  protected readonly _computedHostClass = computed(() => {
    if (this.truncate()) {
      return '-ml-[0.8rem]'
    }

    return '-ml-4'
  })

  protected readonly _computedVariant = computed(() => {
    const current = this.current();
    let variant: keyof (typeof sortClasses);

    if (!current || current.column !== this._columnName()) {
      variant = 'null';
    } else {
      variant = current.direction;
    }

    return sortClasses[variant];
  });

  protected readonly _computedIcon = computed(() => this._computedVariant().icon);
  protected readonly _computedClass = computed(() => {
    return hlm('ml-3 flex-shrink-0 flex-grow-0 transform transition duration-150 ease-in-out', this._computedVariant().class);
  });

  protected update() {
    let current = this.current();
    const column = this._columnName();

    if (current && column === current.column) {
      if (current.direction === 'ASC') {
        current = {
          column: current.column,
          direction: 'DESC'
        }
      } else {
        current = null;
      }
    } else {
      current = {
        column,
        direction: 'ASC',
      }
    }

    this.current.set(current);
  }
}
