import { Component, computed, signal, viewChild } from '@angular/core';
import { KeyValuePipe } from '@angular/common';
import {
  LucideMoon,
  LucideSlidersHorizontal,
  LucideX,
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
import {
  Decision,
  decide,
  defaultRole,
  firstYear,
  futureJobs,
  isRole,
  jobsFor,
  rehire,
  jobsAt,
  present,
  skillsFor,
} from './career';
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
    LucideSlidersHorizontal,
    LucideX,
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
  readonly fallback = signal('');
  readonly requestLinks = [
    ['interview', 'Request an interview'],
    ['referral', 'Ask for a referral'],
    ['reference', 'Request a reference'],
    ['opportunity', 'Send a job opening'],
    ['explore', 'Explore my experience'],
    ['developers', 'Try the API'],
  ];
  openRequest(intent: string, label: string) {
    const host = ['localhost', '127.0.0.1'].includes(location.hostname)
      ? 'http://localhost:8787'
      : document.querySelector<HTMLMetaElement>('meta[name="hirematt"]')?.content;
    if (host) location.assign(new URL('/?intent=' + intent, host).href);
    else this.fallback.set(label + ' — The app isn’t live yet. You can reach me on LinkedIn.');
  }
  readonly resume = resume;
  readonly personnel = viewChild.required(Personnel);
  readonly sharing = viewChild.required(Share);

  readonly firstYear = firstYear;

  readonly role = signal(defaultRole);
  readonly edition = computed(() => {
    const role = resume.roles.find((item) => item.id === this.role())!;
    // The default documents are part of this site. The others live with my profile.
    return role.id === defaultRole
      ? { ...role, pdf: 'Matthew_Martin.pdf', docx: 'Matthew_Martin.docx' }
      : role;
  });
  readonly originalJobs = computed(() => jobsFor(this.role()));
  readonly year = signal(present);
  readonly dark = signal(false);
  readonly ats = signal(false);
  readonly future = signal(false);
  readonly projected = signal<
    { jobs: ReturnType<typeof jobsAt>; rehired: boolean; decision?: Decision }[]
  >([]);
  readonly rehired = computed(() => this.projected().at(-1)?.rehired ?? false);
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
      jobsAt(year, this.role()),
    );
    return this.future() ? (this.projected().at(-1)?.jobs ?? futureJobs(jobs, false)) : jobs;
  });
  readonly modified = computed(
    () => this.historical() || this.ats() || this.future() || this.changes().length > 0,
  );
  readonly summary = computed(() =>
    this.historical() ? skillsFor(this.jobs()).slice(0, 6).join(' · ') : resume.summary,
  );
  readonly message = computed(() => {
    const change = this.future()
      ? this.projected().at(-1)?.decision
      : this.decisions().at(-1)?.decision;
    if (this.future() && !change) return 'Future jobs';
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

  /** Choose which bullets to show. Every version is my real résumé, so this isn't a simulation. */
  customize(id: string | null) {
    if (!isRole(id)) return;
    this.role.set(id);
    this.projected.set([]);
  }

  choose(id: string) {
    this.customize(id);
    const query = this.role() === defaultRole ? '' : '?role=' + this.role();
    history.replaceState(null, '', location.pathname + query);
  }

  setYear(value: number) {
    this.year.set(Math.min(value, present));
    this.future.set(false);
    this.projected.set([]);
  }

  toggleFuture() {
    this.year.set(present);
    this.future.update((value) => !value);
    this.projected.set([]);
  }

  rehire() {
    const jobs = rehire(this.jobs(), this.shownYear());
    this.projected.update((history) => [...history, { jobs, rehired: true }]);
  }

  act(decision: Decision) {
    if (this.future()) {
      const jobs = decide(this.jobs(), decision, this.shownYear());
      const rehired = this.rehired();
      this.projected.update((history) => [...history, { jobs, rehired, decision }]);
      return;
    }
    this.changes.update((history) => [...history, { year: this.year(), decision }]);
  }

  undo() {
    if (this.projected().length) this.projected.update((history) => history.slice(0, -1));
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
