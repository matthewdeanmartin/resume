export const intents = {
  interview: "Request an interview",
  referral: "Ask for a referral",
  reference: "Request a reference",
  opportunity: "Send a job opening",
};
export type Intent = keyof typeof intents;
export const relationships = ["Current colleague", "Former colleague", "Recruiter", "Other"];
export const interviews = ["Phone", "Video", "In person"];
export const statuses = [
  "Submitted",
  "Reviewing",
  "Interested",
  "Declined",
  "Referred",
  "Withdrawn",
];
export interface Details {
  kind: Intent;
  profile: string;
  posting: string;
  relationship: string;
  interview: string;
}
export interface Ticket extends Details {
  id: string;
  status: string;
}
export interface Job {
  id: string;
  company: string;
  title: string;
  start: number;
  end: number | null;
  tools: string[];
  bullets: { id: string; text: string }[];
}
export const keywords =
  "Python|TypeScript|JavaScript|SQL|SQL Server|AWS|Azure|Angular|Docker|Kubernetes|C#|.NET|Java|PostgreSQL|Terraform|GitLab|CloudFormation|Linux|DevOps|Lambda|Selenium|Bash|Oracle|ETL|CI/CD|Jenkins|Django|Ansible|HTML|CSS|SSIS|REST|OpenAPI|React|Go|Rust|Ruby|PHP|Redis|DynamoDB|ECS|S3|CDK|Machine learning".split(
    "|",
  );
export function contains(text: string, term: string) {
  const clean = (s: string) =>
    " " +
    s
      .toLowerCase()
      .replace(/[^a-z0-9#+]+/g, " ")
      .trim() +
    " ";
  return term.trim().length > 0 && clean(text).includes(clean(term));
}
export function select(jobs: Job[], term = "", year = new Date().getFullYear(), from = 1998) {
  return jobs
    .filter((j) => j.start <= year && (j.end ?? year) >= from)
    .map((j) => ({
      ...j,
      end: (j.end ?? year) >= year ? null : j.end,
      bullets: j.bullets.filter((b) => !term || contains(b.text, term)),
    }))
    .filter((j) => j.bullets.length || contains([j.title, ...j.tools].join(" "), term));
}
export function years(jobs: Job[], end = new Date().getFullYear(), from = 1998) {
  if (
    !Number.isInteger(end) ||
    end > new Date().getFullYear() ||
    !Number.isInteger(from) ||
    from < 1998
  )
    return 0;
  const seen = new Set<number>();
  for (const job of jobs)
    for (let y = Math.max(job.start, from); y <= Math.min(job.end ?? end, end); y++) seen.add(y);
  return seen.size;
}
export function markdown(jobs: Job[]) {
  return [
    "# Matthew Martin",
    ...jobs.map(
      (j) =>
        "## " +
        j.title +
        " — " +
        j.company +
        " (" +
        j.start +
        "–" +
        (j.end ?? "current") +
        ")\n\n" +
        j.bullets.map((b) => "- " + b.text).join("\n"),
    ),
  ].join("\n\n");
}
export const availability =
  "As of January 1, 2027, I’m only open to internal opportunities at Booz Allen.";
