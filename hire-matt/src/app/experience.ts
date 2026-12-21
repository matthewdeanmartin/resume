import { Component, computed, input, output } from '@angular/core';
import resume from '../data/resume.json';
import { Job, period, present, skillsFor } from './career';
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
  readonly projects = computed(() =>
    resume.projects.filter((project) => project.year <= this.year()),
  );
  readonly resume = resume;
  readonly skills = computed(() => skillsFor(this.jobs()));
  readonly period = period;
}
