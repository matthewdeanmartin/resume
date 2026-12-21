import resume from '../data/resume.json';

export interface Job {
  title: string;
  company: string;
  start: number;
  end: number | null;
  bullets: string[];
  tools: string[];
  fired?: boolean;
  promoted?: boolean;
}

export const firstYear = resume.jobs.at(-1)!.start;
export const present = new Date().getFullYear();

export function jobsAt(year: number): Job[] {
  return resume.jobs
    .filter((job) => job.start <= year)
    .map((job, index) => ({
      ...job,
      // With year-only dates, the last job held during the selected year is active.
      end: index === 0 && (job.end ?? year) >= year ? null : job.end,
      // The same search project was in progress before the OpenSearch name.
      bullets:
        year < 2021 ? job.bullets.map((line) => line.replace('OpenSearch/', '')) : job.bullets,
    }));
}

export function period(job: Job) {
  return job.start === job.end ? String(job.start) : job.start + ' – ' + (job.end ?? 'Current');
}

export function hire(
  jobs: Job[],
  year: number,
  title: string,
  company: string,
  bullets: string[] = [],
): Job[] {
  return [
    { title, company, start: year, end: null, bullets, tools: [] },
    ...jobs.map((job) => (job.end === null ? { ...job, end: year } : job)),
  ];
}

export function futureJobs(jobs: Job[], rehired: boolean, clockYear = present): Job[] {
  const year = Math.max(2027, clockYear);
  const assistant = hire(jobs, year, 'AI Assistant', '', [
    'I assist AI.',
    'Turnover meetings as I teach AI to do my old jobs',
    'I click "Y" to approve.',
  ]);
  return rehired ? rehire(assistant, year) : assistant;
}
export function rehire(jobs: Job[], year: number) {
  return hire(jobs, year, 'Slop Code Repair Consultant', '', [
    'I tell Astra to fix it.',
    'Code review',
  ]);
}

export const promotions = [
  'Senior Software Engineer',
  'Senior DevOps Engineer',
  'Technical Lead',
  'Systems Architect',
  'Principal Engineer',
  'Engineering Manager',
  'Director of Engineering',
  'Vice President of Engineering',
  'Chief Technology Officer',
];

export const reasons = [
  'The project is finished.',
  'The contract ended.',
  'The team is moving.',
  'We’re reorganizing.',
  'AI is doing the job now.',
];

export type Decision =
  | { type: 'hire'; title: string; company: string }
  | { type: 'promote'; index?: number; title: string }
  | { type: 'fire'; index?: number; reason: string; reference: boolean };

export function decide(jobs: Job[], choice: Decision, year: number): Job[] {
  switch (choice.type) {
    case 'hire':
      return hire(jobs, year, choice.title, choice.company);
    case 'promote':
      return jobs.map((job, i) =>
        i === (choice.index ?? 0) ? { ...job, title: choice.title, promoted: true } : job,
      );
    case 'fire':
      return jobs.map((job, i) =>
        i === (choice.index ?? 0) ? { ...job, end: job.end ?? year, fired: true } : job,
      );
  }
}

// The time machine gets its vocabulary from the jobs visible that year.
const technologies = [
  'Python',
  'TypeScript',
  'AWS',
  'CDK',
  'GitLab',
  'Angular',
  'Java',
  'PostgreSQL',
  'ECS',
  'Bash',
  'Lambdas',
  'SQS',
  'SNS',
  'S3',
  'EventBridge',
  'DynamoDB',
  'OpenAPI',
  'ECR',
  'Terraform',
  'pytest',
  'LocalStack',
  'Moto',
  'OpenSearch',
  'Elasticsearch',
  'Redis',
  'Docker',
  'UiPath',
  'RPA',
  'Django',
  'Step Functions',
  'C#',
  'ASP.NET',
  'SQL Server',
  'SQL',
  '.NET',
  ...resume.jobs.flatMap((job) => job.tools),
];
const keywords = [
  ...technologies,
  'architect',
  'developer',
  'engineer',
  'DevOps',
  'DBA',
  'cloud',
  'serverless',
  'infrastructure as code',
  'unit testing',
  'integration',
  'microservices',
  'pipelines',
  'load testing',
  'end-to-end testing',
  'code review',
  'AI',
  'security',
  'Public Trust',
  'finance',
  'economics',
  'database',
  'stored procedures',
  'backend',
  'frontend',
];
function pattern(words: string[]) {
  const terms = words
    .sort((a, b) => b.length - a.length)
    .map((word) => word.replaceAll('.', '\\.'));
  return new RegExp('(?<!\\w)(' + terms.join('|') + ')(?!\\w)', 'gi');
}
const tech = pattern(technologies);
const ats = pattern(keywords);

export function skillsFor(jobs: Job[]) {
  const terms = jobs.flatMap((job) => [...(job.bullets.join(' ').match(tech) ?? []), ...job.tools]);
  return [...new Set(terms.map((term) => (term === 'Lambdas' ? 'AWS Lambda' : term)))];
}

export function splitKeywords(text: string) {
  // Captured keywords are the odd elements, including when they begin the sentence.
  return text.split(ats);
}
