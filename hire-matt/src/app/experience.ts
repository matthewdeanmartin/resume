import { Component, computed, input, output } from '@angular/core';
import resume from '../data/resume.json';
import { defaultRole, Job, period, present, projectsFor, skillsFor } from './career';
import { ResumeText } from './resume-text';

@Component({
  selector: 'app-experience',
  imports: [ResumeText],
  templateUrl: './experience.html',
})
export class Experience {
  readonly jobs = input.required<Job[]>();
  readonly facts = input(true);
  readonly interactive = input(false);
  readonly action = output<{ type: 'promote' | 'fire'; index: number }>();
  readonly education = resume.education.split(', ');
  readonly redact = input(false);
  readonly year = input(present);
  readonly historical = computed(() => this.year() < present);
  readonly role = input(defaultRole);
  readonly projects = computed(() => {
    const visible = projectsFor(this.role()).filter((project) => project.year <= this.year());
    // “Pre-AI” means nothing in a year before AI.
    const heading = (group: string) => (this.historical() ? 'Projects' : group);
    return [...new Set(visible.map((project) => heading(project.group)))].map((name) => ({
      name,
      items: visible.filter((project) => heading(project.group) === name),
    }));
  });
  readonly resume = resume;
  readonly skills = computed(() => skillsFor(this.jobs()));
  readonly period = period;
}
