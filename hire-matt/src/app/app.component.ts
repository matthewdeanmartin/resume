import { Component, computed, signal } from '@angular/core';
import { KeyValuePipe } from '@angular/common';
import {
  LucideMoon,
  LucideSun,
  LucideShare2,
  LucidePrinter,
  LucideFileText,
  LucideFileDown,
  LucideMail,
  LucideMapPin,
  LucideUserRoundPlus,
  LucideUserRoundMinus,
  LucideChevronsUp,
  LucideScanText,
  LucideTelescope,
  LucideRotateCcwClock,
  LucideUndo2,
  LucideRotateCcw,
  LucideArrowUpRight,
  LucideContact,
} from '@lucide/angular';
import resume from '../data/resume.json';
import { Decision, decide, firstYear, futureJobs, jobsAt, present, skillsFor } from './career';
import { Personnel } from './personnel';
import { Share } from './share';
import { Experience } from './experience';
import { ResumeText } from './resume-text';

@Component({
  selector: 'app-root',
  imports: [
    KeyValuePipe,
    Personnel,
    Experience,
    ResumeText,
    Share,
    LucideMoon,
    LucideSun,
    LucideShare2,
    LucidePrinter,
    LucideFileText,
    LucideFileDown,
    LucideMail,
    LucideMapPin,
    LucideUserRoundPlus,
    LucideUserRoundMinus,
    LucideChevronsUp,
    LucideScanText,
    LucideTelescope,
    LucideRotateCcwClock,
    LucideUndo2,
    LucideRotateCcw,
    LucideArrowUpRight,
    LucideContact,
  ],
  templateUrl: './app.component.html',
  host: { '[class.dark]': 'dark()' },
})
export class AppComponent {
  readonly resume = resume;

  readonly firstYear = firstYear;

  readonly year = signal(present);
  readonly dark = signal(false);
  readonly ats = signal(false);
  readonly future = signal(false);
  readonly rehired = signal(false);
  readonly lastYear = computed(() => (this.future() ? Math.max(present, 2027) : present));
  readonly shownYear = computed(() => (this.future() ? this.lastYear() : this.year()));
  readonly ticks = computed(() =>
    Array.from({ length: 5 }, (_, i) =>
      Math.round(firstYear + ((this.lastYear() - firstYear) * i) / 4),
    ),
  );
  readonly historical = computed(() => this.year() !== present);
  // Each year has its own decisions. Moving the slider never rewrites the original document.
  readonly changes = signal<{ year: number; decision: Decision }[]>([]);
  readonly decisions = computed(() => this.changes().filter((item) => item.year === this.year()));
  readonly jobs = computed(() => {
    const year = this.year();
    const jobs = this.decisions().reduce(
      (jobs, change) => decide(jobs, change.decision, year),
      jobsAt(year),
    );
    return this.future() ? futureJobs(jobs, this.rehired()) : jobs;
  });
  readonly modified = computed(
    () => this.historical() || this.ats() || this.future() || this.changes().length > 0,
  );
  readonly summary = computed(() =>
    this.historical() ? skillsFor(this.jobs()).slice(0, 6).join(' · ') : resume.summary,
  );
  readonly message = computed(() => {
    if (this.future()) return 'Future jobs';
    const change = this.decisions().at(-1)?.decision;
    if (!change) return this.historical() ? 'My résumé in ' + this.year() : '';
    switch (change.type) {
      case 'fire':
        return (
          change.reason +
          (change.reference ? ' Thanks for the reference.' : ' I’ll update my résumé.')
        );
      case 'hire':
        return 'I got the job.';
      case 'promote':
        return 'I got a promotion.';
    }
  });

  setYear(value: number) {
    this.year.set(Math.min(value, present));
    this.future.set(false);
    this.rehired.set(false);
  }

  toggleFuture() {
    this.year.set(present);
    this.future.update((value) => !value);
    this.rehired.set(false);
  }

  act(decision: Decision) {
    this.changes.update((history) => [...history, { year: this.year(), decision }]);
  }

  undo() {
    if (this.rehired()) this.rehired.set(false);
    else if (this.future()) this.future.set(false);
    else {
      const last = this.decisions().at(-1);
      this.changes.update((history) => history.filter((item) => item !== last));
    }
  }

  reset() {
    this.setYear(present);
    this.changes.set([]);
    this.ats.set(false);
  }

  print() {
    window.print();
  }
}
