import type { Job } from "../shared/model";
import type { C } from "./env";
export async function jobs(c: C) {
  const rows = await c.env.PUBLIC.prepare(
    "SELECT content FROM jobs ORDER BY json_extract(content,'$.start') DESC,json_extract(content,'$.end') DESC",
  ).all<{ content: string }>();
  return rows.results.map((row) => JSON.parse(row.content) as Job);
}
