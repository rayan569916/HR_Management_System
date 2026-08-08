import {
  Component, ElementRef, ViewChild, forwardRef, input, signal, computed, AfterViewInit,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

const ITEM_HEIGHT = 44; // px — must match the row height used in the template

interface CalendarCell {
  day: number | null;
  iso: string | null;
}

@Component({
  selector: 'app-date-picker',
  imports: [CommonModule],
  templateUrl: './date.picker.html',
  styleUrl: './date.picker.css',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => DatePicker),
      multi: true,
    },
  ],
})
export class DatePicker implements ControlValueAccessor, AfterViewInit {
  label = input<string>('');
  invalid = input<boolean>(false);
  minYear = input<number>(new Date().getFullYear() - 90);
  maxYear = input<number>(new Date().getFullYear() + 5);
  extraClass = input<string>('');

  @ViewChild('yearList') yearListRef?: ElementRef<HTMLDivElement>;
  @ViewChild('monthList') monthListRef?: ElementRef<HTMLDivElement>;
  @ViewChild('dayList') dayListRef?: ElementRef<HTMLDivElement>;
  @ViewChild('modal') modalRef?: ElementRef<HTMLDialogElement>;

  itemHeight = ITEM_HEIGHT;
  monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  weekdayLabels = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];

  isOpen = signal(false);

  // Committed value (what the form control holds)
  committedIso = signal<string | null>(null);

  // Draft state while the modal is open
  draftYear = signal(new Date().getFullYear());
  draftMonth = signal(new Date().getMonth()); // 0-11
  draftDay = signal(new Date().getDate());

  years = computed(() => {
    const list: number[] = [];
    for (let y = this.minYear(); y <= this.maxYear(); y++) list.push(y);
    return list;
  });

  daysInDraftMonth = computed(() => new Date(this.draftYear(), this.draftMonth() + 1, 0).getDate());

  days = computed(() => {
    const total = this.daysInDraftMonth();
    const list: number[] = [];
    for (let d = 1; d <= total; d++) list.push(d);
    return list;
  });

  calendarCells = computed<CalendarCell[]>(() => {
    const year = this.draftYear();
    const month = this.draftMonth();
    const totalDays = this.daysInDraftMonth();
    const firstDayJs = new Date(year, month, 1).getDay(); // 0=Sun..6=Sat
    const leading = (firstDayJs + 6) % 7; // Monday-start offset

    const cells: CalendarCell[] = [];
    for (let i = 0; i < leading; i++) cells.push({ day: null, iso: null });
    for (let d = 1; d <= totalDays; d++) {
      cells.push({ day: d, iso: this.toIso(year, month, d) });
    }
    return cells;
  });

  monthLabel = computed(() => `${this.monthNames[this.draftMonth()]} ${this.draftYear()}`);

  displayValue = computed(() => {
    const iso = this.committedIso();
    if (!iso) return '';
    const [y, m, d] = iso.split('-').map(Number);
    return `${this.monthNames[m - 1].slice(0, 3)} ${d}, ${y}`;
  });

  private onChange: (value: string | null) => void = () => {};
  private onTouched: () => void = () => {};

  // ─── ControlValueAccessor ────────────────────────────────────────────────
  writeValue(value: string | null): void {
    this.committedIso.set(value ?? null);
    if (value) {
      const [y, m, d] = value.split('-').map(Number);
      this.draftYear.set(y);
      this.draftMonth.set(m - 1);
      this.draftDay.set(d);
    }
  }
  registerOnChange(fn: (value: string | null) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState?(_isDisabled: boolean): void {}

  // ─── Open / close ─────────────────────────────────────────────────────────

  open(): void {
    const iso = this.committedIso();
    const base = iso ? new Date(iso) : new Date(2000, 0, 1);
    this.draftYear.set(iso ? Number(iso.split('-')[0]) : base.getFullYear());
    this.draftMonth.set(iso ? Number(iso.split('-')[1]) - 1 : base.getMonth());
    this.draftDay.set(iso ? Number(iso.split('-')[2]) : base.getDate());
    this.isOpen.set(true);
    this.onTouched();

    if (this.modalRef?.nativeElement && !this.modalRef.nativeElement.open) {
      this.modalRef.nativeElement.showModal();
    }
    
    setTimeout(() => {
      this.scrollTo(this.yearListRef, this.years().indexOf(this.draftYear()));
      this.scrollTo(this.monthListRef, this.draftMonth());
      this.scrollTo(this.dayListRef, this.draftDay() - 1);
    });
  }

  cancel(): void {
    if (this.modalRef?.nativeElement?.open) {
      this.modalRef.nativeElement.close();
    }
    this.isOpen.set(false);
  }

  confirm(): void {
    const iso = this.toIso(this.draftYear(), this.draftMonth(), this.draftDay());
    this.committedIso.set(iso);
    this.onChange(iso);
    if (this.modalRef?.nativeElement?.open) {
      this.modalRef.nativeElement.close();
    }
    this.isOpen.set(false);
  }

  ngAfterViewInit(): void {}

  // ─── Tumbler interaction ────────────────────────────────────────────────

  private scrollTimer: ReturnType<typeof setTimeout> | null = null;

  onScroll(kind: 'year' | 'month' | 'day', el: HTMLDivElement): void {
    if (this.scrollTimer) clearTimeout(this.scrollTimer);
    this.scrollTimer = setTimeout(() => {
      const index = Math.round(el.scrollTop / this.itemHeight);

      if (kind === 'year') {
        const y = this.years()[Math.min(Math.max(index, 0), this.years().length - 1)];
        if (y !== undefined) this.draftYear.set(y);
      } else if (kind === 'month') {
        const m = Math.min(Math.max(index, 0), 11);
        this.draftMonth.set(m);
      } else {
        const maxIdx = this.daysInDraftMonth() - 1;
        const d = Math.min(Math.max(index, 0), maxIdx) + 1;
        this.draftDay.set(d);
      }

      // clamp day if the new month/year has fewer days
      const maxDay = this.daysInDraftMonth();
      if (this.draftDay() > maxDay) {
        this.draftDay.set(maxDay);
        this.scrollTo(this.dayListRef, maxDay - 1);
      }
    }, 120);
  }

  selectYear(y: number): void {
    this.draftYear.set(y);
    this.scrollTo(this.yearListRef, this.years().indexOf(y));
    this.clampDayAfterChange();
  }

  selectMonth(mIndex: number): void {
    this.draftMonth.set(mIndex);
    this.scrollTo(this.monthListRef, mIndex);
    this.clampDayAfterChange();
  }

  selectDay(d: number): void {
    this.draftDay.set(d);
    this.scrollTo(this.dayListRef, d - 1);
  }

  selectGridDay(cell: CalendarCell): void {
    if (cell.day === null) return;
    this.selectDay(cell.day);
  }

  private clampDayAfterChange(): void {
    const maxDay = this.daysInDraftMonth();
    if (this.draftDay() > maxDay) this.draftDay.set(maxDay);
    this.scrollTo(this.dayListRef, this.draftDay() - 1);
  }

  private scrollTo(ref: ElementRef<HTMLDivElement> | undefined, index: number): void {
    if (!ref || index < 0) return;
    ref.nativeElement.scrollTo({ top: index * this.itemHeight, behavior: 'auto' });
  }

  private toIso(year: number, monthIndex: number, day: number): string {
    const mm = String(monthIndex + 1).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    return `${year}-${mm}-${dd}`;
  }
}