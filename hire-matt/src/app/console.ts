import type { AppComponent } from './app.component';
import { firstYear, jobsAt, present, projectsFor, promotions, reasons, skillsFor } from './career';

const formats = {
  pdf: 'Matthew_Martin.pdf',
  word: 'Matthew_Martin.docx',
  markdown: 'resume.md',
  contact: 'Matthew_Martin.vcf',
};

function yearInRange(year: number) {
  if (!Number.isInteger(year) || year < firstYear || year > present)
    throw new RangeError(`Year: ${firstYear}–${present}`);
  return year;
}

function field(value: string, label: string) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 70)
    throw new TypeError(label + ' (1–70 characters)');
  return value.trim();
}

export function resumeConsole(app: AppComponent) {
  function target(index: number) {
    const job = app.jobs()[index];
    if (!Number.isInteger(index) || !job) throw new RangeError('Job index from matt.jobs()');
    if (job.fired) throw new Error('Already fired. Try matt.undo().');
    return job;
  }
  function boolean(value: boolean) {
    if (typeof value !== 'boolean') throw new TypeError('Expected true or false');
    return value;
  }
  const jobs = (year?: number) =>
    year === undefined ? app.jobs() : jobsAt(yearInRange(year), app.role());
  return Object.freeze({
    version: 1,
    help: () =>
      console.table({
        Read: 'matt.resume(), matt.jobs(), matt.skills(), matt.projects(), matt.status()',
        History: 'matt.jobs(2019), matt.skills(2005), matt.year(1998), matt.today()',
        Appearance: 'matt.darkMode(), matt.lightMode(), matt.ats(true), matt.ats(false)',
        Dialogs: 'matt.simulator(), matt.hire(), matt.promote(0), matt.fire(1), matt.share()',
        Hire: 'matt.hire("Software Engineer", "Acme")',
        Promote: 'matt.promote(0, "Technical Lead"), matt.titles()',
        Fire: 'matt.fire(1, "The contract ended."), matt.reasons()',
        Future: 'matt.future(), matt.rehire(), matt.future(false)',
        HistoryControls: 'matt.undo(), matt.reset()',
        Formats: 'await matt.markdown(), matt.download("markdown"), matt.print()',
        Downloads: 'pdf, word, markdown, contact',
        Index: 'Zero-based, in displayed order. See console.table(matt.jobs()).',
      }),
    status: () => ({
      year: app.shownYear(),
      dark: app.dark(),
      ats: app.ats(),
      future: app.future(),
      rehired: app.rehired(),
      message: app.message(),
    }),
    resume: () =>
      structuredClone({
        ...app.resume,
        jobs: app.originalJobs(),
        projects: projectsFor(app.role()),
      }),
    jobs: (year?: number) => structuredClone(jobs(year)),
    skills: (year?: number) => skillsFor(jobs(year)),
    projects: () =>
      structuredClone(projectsFor(app.role()).filter((p) => p.year <= app.shownYear())),
    darkMode: () => app.dark.set(true),
    lightMode: () => app.dark.set(false),
    ats: (enabled = !app.ats()) => app.ats.set(boolean(enabled)),
    year: (year: number) => app.setYear(yearInRange(year)),
    today: () => app.setYear(present),
    future: (enabled = true) => {
      if (boolean(enabled) !== app.future()) app.toggleFuture();
    },
    rehire: () => {
      if (!app.future()) app.toggleFuture();
      if (!app.rehired()) app.rehire();
    },
    titles: () => [...promotions],
    reasons: () => [...reasons],
    hire: (title?: string, company = 'Booz Allen') => {
      if (app.future()) throw new Error('Try matt.rehire() or matt.future(false).');
      if (title === undefined) return app.personnel().open('hire');
      app.act({ type: 'hire', title: field(title, 'Title'), company: field(company, 'Company') });
    },
    promote: (index = 0, title?: string) => {
      const job = target(index);
      if (title === undefined) return app.personnel().open('promote', index);
      if (!promotions.includes(title) || title === job.title)
        throw new RangeError('New title from matt.titles()');
      app.act({ type: 'promote', index, title });
    },
    fire: (index = 0, reason?: string, reference = true) => {
      target(index);
      if (reason === undefined) return app.personnel().open('fire', index);
      app.act({
        type: 'fire',
        index,
        reason: field(reason, 'Reason for firing'),
        reference: boolean(reference),
      });
    },
    simulator: () => document.getElementById('simulation')?.showPopover(),
    undo: () => app.undo(),
    reset: () => app.reset(),
    print: () => app.print(),
    share: () => app.sharing().open(),
    async markdown() {
      const response = await fetch(formats.markdown);
      if (!response.ok) throw new Error('Markdown download failed: ' + response.status);
      return response.text();
    },
    download: (format: keyof typeof formats = 'markdown') => {
      if (!Object.hasOwn(formats, format))
        throw new RangeError('Formats: ' + Object.keys(formats).join(', '));
      const anchor = document.createElement('a');
      anchor.href =
        format === 'pdf'
          ? app.edition().pdf
          : format === 'word'
            ? app.edition().docx
            : formats[format];
      anchor.download = formats[format];
      anchor.click();
    },
  });
}

declare global {
  interface Window {
    matt: ReturnType<typeof resumeConsole>;
  }
}
