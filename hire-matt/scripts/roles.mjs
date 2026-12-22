import resume from '../src/data/resume.json' with { type: 'json' };

const uses = (item) => item.roles.includes(resume.defaultRole);

/** The default résumé, as published in static files. Mirrors jobsFor() in career.ts. */
export const jobs = resume.jobs.map((job) => ({
  ...job,
  bullets: job.bullets.filter(uses).map((bullet) => bullet.text),
}));
export const projects = resume.projects.filter(uses);
export const label = resume.roles[0].label;
