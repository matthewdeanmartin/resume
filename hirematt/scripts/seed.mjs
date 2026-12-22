import jobs from "../data/complete.json" with { type: "json" };
import { writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
const hash = createHash("sha256").update(JSON.stringify(jobs)).digest("hex");
if (hash !== readFileSync("data/approved.sha256", "utf8").trim())
  throw Error("Review the public snapshot and update data/approved.sha256 after approval: " + hash);
const quote = (value) => "'" + value.replaceAll("'", "''") + "'";
const values = jobs.map((job) => "(" + quote(job.id) + "," + quote(JSON.stringify(job)) + ")");
writeFileSync(
  "seed.sql",
  "INSERT OR REPLACE INTO jobs(id,content) VALUES " +
    values.join(",\n") +
    ";\nDELETE FROM jobs WHERE id NOT IN (" +
    jobs.map((j) => quote(j.id)).join(",") +
    ");\n",
);
