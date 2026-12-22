import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import resume from '../data/resume.json';
import { AppComponent } from './app.component';
import {
  defaultRole,
  firstYear,
  futureJobs,
  jobsAt,
  jobsFor,
  period,
  present,
  projectsFor,
  skillsFor,
  splitKeywords,
} from './career';

const original = jobsFor(defaultRole);

describe('Developer and DevOps', () => {
  it('uses the published roles in reverse order with valid dates', () => {
    expect(jobsAt(present)).toEqual(original);
    expect(resume.jobs[0]).toMatchObject({
      company: 'Booz Allen',
      title: 'DevOps Engineer',
      start: 2025,
      end: null,
    });
    expect(resume.jobs[1]).toMatchObject({ company: 'Artemis Consulting', start: 2019, end: 2024 });
    for (let year = firstYear; year <= present; year++) {
      const jobs = jobsAt(year);
      expect(jobs.filter((job) => job.end === null)).toHaveLength(1);
      for (const job of jobs) {
        expect(job.start).toBeLessThanOrEqual(job.end ?? year);
        expect(job.end ?? year).toBeLessThanOrEqual(year);
      }
    }
  });
  it('leaves newer tools out of older résumés', () => {
    expect(jobsAt(1998)).toHaveLength(1);
    expect(skillsFor(jobsAt(1998))).toContain('SQL Server');
    expect(skillsFor(jobsAt(1998))).not.toContain('AWS');
    expect(skillsFor(jobsAt(2020))).not.toContain('OpenSearch');
    expect(skillsFor(jobsAt(2024))).toContain('OpenSearch');
    expect(skillsFor(jobsAt(2024))).not.toContain('CDK');
  });
  it('recognizes terms with punctuation and overlapping names', () => {
    const line = 'C# and ASP.NET. Wrote TypeScript. JavaScript, Java, SQL Server.';
    const parts = splitKeywords(line);
    expect(parts.join('')).toBe(line);
    expect(parts.filter((_, i) => i % 2)).toEqual([
      'C#',
      'ASP.NET',
      'TypeScript',
      'JavaScript',
      'Java',
      'SQL Server',
    ]);
  });
});

describe('Customize', () => {
  it('starts with Developer and DevOps and offers every bullet last', () => {
    expect(resume.roles[0]).toMatchObject({ id: defaultRole, label: 'Developer and DevOps' });
    const last = resume.roles.at(-1)!;
    expect(last.label).toBe('Everything');
    expect(jobsFor(last.id).flatMap((job) => job.bullets)).toHaveLength(
      resume.jobs.flatMap((job) => job.bullets).length,
    );
    expect(projectsFor(last.id)).toEqual(resume.projects);
  });
  it('gives every role at least one bullet for each job', () => {
    for (const { id } of resume.roles)
      for (const job of jobsFor(id))
        expect(job.bullets.length, id + job.company).toBeGreaterThan(0);
  });
  it('is not a simulation and ignores unknown roles', () => {
    const view = TestBed.createComponent(AppComponent).componentInstance;
    view.customize('dba');
    expect(view.jobs()).toEqual(jobsFor('dba'));
    expect(view.modified()).toBe(false);
    expect(view.edition().pdf).toContain('Matthew_Martin_dba.pdf');
    view.customize('capital-one-cloud-engineer');
    view.customize(null);
    expect(view.role()).toBe('dba');
    view.customize(defaultRole);
    expect(view.edition().pdf).toBe('Matthew_Martin.pdf');
  });
  it('shows real months until a simulation changes the date', () => {
    expect(period(original[1])).toBe('Sept 2019 – Oct 2024');
    expect(period(original[0])).toBe('Feb 2025 – Current');
    expect(period(jobsAt(2020)[0])).toBe('Sept 2019 – Current');
    expect(period({ ...original[0], end: 2026 })).toBe('Feb 2025 – 2026');
  });
});

describe('Personnel actions', () => {
  it('scopes decisions by year, supports undo and keeps the original intact', () => {
    const view = TestBed.createComponent(AppComponent).componentInstance;
    view.act({ type: 'promote', title: 'Technical Lead' });
    view.setYear(2008);
    view.act({ type: 'fire', reason: 'The contract ended.', reference: true });
    expect(view.jobs()[0].end).toBe(2008);
    view.setYear(present);
    expect(view.jobs()[0].title).toBe('Technical Lead');
    expect(resume.jobs[0].title).toBe('DevOps Engineer');
    view.undo();
    expect(view.jobs()).toEqual(original);
    view.act({ type: 'hire', title: 'Architect', company: 'Test' });
    expect(view.jobs()[1].end).toBe(present);
    view.reset();
    expect(view.jobs()).toEqual(original);
    expect(view.modified()).toBe(false);
  });
  it('starts the future at the later of 2027 and the system year', () => {
    expect(period(futureJobs(original, false, 2026)[0])).toBe('2027 – Current');
    const future = futureJobs(original, true, 2034);
    expect(future[0].title).toBe('Slop Code Repair Consultant');
    expect(future[1].start).toBe(2034);
    expect(future[1].title).toBe('AI Assistant');
    expect(resume.jobs[0].end).toBeNull();
  });
});
