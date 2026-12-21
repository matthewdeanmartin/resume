import { Component, computed, ElementRef, input, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideX } from '@lucide/angular';
import { Decision, Job, promotions, reasons } from './career';

@Component({
  selector: 'app-personnel',
  imports: [FormsModule, LucideX],
  templateUrl: './personnel.html',
})
export class Personnel {
  readonly jobs = input.required<Job[]>();
  readonly index = signal(0);
  readonly job = computed(() => this.jobs()[this.index()] ?? this.jobs()[0]);
  readonly decided = output<Decision>();
  readonly modal = viewChild.required<ElementRef<HTMLDialogElement>>('modal');
  readonly action = signal<Decision['type']>('hire');
  readonly promotions = promotions;
  readonly reasons = reasons;
  title = '';
  company = '';
  reason = '';
  reference = true;

  open(action: Decision['type'], index = 0) {
    this.index.set(index);
    this.action.set(action);
    const current = this.job().title;
    const next =
      current === 'DevOps Engineer'
        ? 'Senior DevOps Engineer'
        : (promotions[promotions.indexOf(current) + 1] ?? '');
    this.title = action === 'promote' ? next : '';
    this.company = 'Booz Allen';
    this.reason = '';
    this.reference = true;
    this.modal().nativeElement.showModal();
  }

  submit() {
    const title = this.title.trim();
    const company = this.company.trim();
    switch (this.action()) {
      case 'hire':
        if (!title || !company) return;
        this.decided.emit({ type: 'hire', title, company });
        break;
      case 'promote':
        if (!promotions.includes(title) || title === this.job().title) return;
        this.decided.emit({ type: 'promote', title, index: this.index() });
        break;
      case 'fire':
        if (!this.reason) return;
        this.decided.emit({
          type: 'fire',
          index: this.index(),
          reason: this.reason,
          reference: this.reference,
        });
    }
    this.modal().nativeElement.close();
  }
}
