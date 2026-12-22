import { createYoga, createSchema } from "graphql-yoga";
import { parse, visit } from "graphql";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";
import { markdown, availability, select, years, type Job } from "../shared/model";
import { fail, type C } from "./env";
import { owner } from "./auth";
import { list, create, validate } from "./private";
import resume from "../../hire-matt/src/data/resume.json";

import { jobs } from "./jobs";
type Args = { technology?: string; year?: number };
export const argsSchema = z.object({
  technology: z.string().min(1).max(64).optional(),
  year: z.number().int().min(1998).max(9999).optional(),
});
export function view(all: Job[], args: Args) {
  const { technology, year } = argsSchema.parse(args);
  if (year && year > new Date().getFullYear()) fail(400, "Future year");
  return select(all, technology, year);
}
const schema = createSchema<{ ctx: C; all: Job[] }>({
  typeDefs: `
type Bullet {id:ID!,text:String!}
type Job {id:ID!,company:String!,employer:String!,title:String!,start:Int!,end:Int,tools:[String!]!,bullets:[Bullet!]!}
type Matt {name:String!,availability:String!,employment(technology:String,year:Int):[Job!]!}
type Ticket {id:ID!,kind:String!,status:String!,posting:String!,profile:String!}
input RequestInput {kind:String!,posting:String!,profile:String!,relationship:String!,interview:String!}
type Query {matt:Matt!,requests:[Ticket!]!}
type Mutation {submit(input:RequestInput!,token:String!):Ticket!}
`,
  resolvers: {
    Query: {
      matt: () => ({ name: resume.name, availability }),
      requests: async (_, __, { ctx }) => {
        ctx.set("owner", (await owner(ctx)) ?? fail(401, "Sign in"));
        return list(ctx);
      },
    },
    Mutation: {
      submit: async (_, { input, token }, { ctx }) => {
        ctx.set("owner", (await owner(ctx)) ?? fail(401, "Sign in"));
        return create(ctx, validate(input), token);
      },
    },
    Matt: { employment: (_, args, { all }) => view(all, args) },
    Job: { employer: (job: Job) => job.company },
  },
});
const yoga = createYoga<{ ctx: C; all: Job[] }>({
  schema,
  graphiql: false,
  cors: false,
  logging: false,
});
export async function graphql(c: C) {
  const body = (await c.req.raw.clone().json()) as { query: string };
  if (typeof body?.query !== "string" || body.query.length > 3000)
    fail(400, "Provide one short query");
  let count = 0,
    depth = 0;
  try {
    visit(parse(body.query, { maxTokens: 250 }), {
      SelectionSet: {
        enter() {
          if (++depth > 6) throw Error();
        },
        leave() {
          depth--;
        },
      },
      Field(node) {
        if (++count > 35 || node.alias || node.name.value.startsWith("__")) throw Error();
      },
      FragmentSpread() {
        throw Error();
      },
    });
  } catch {
    fail(400, "Use a shallow query without fragments or aliases");
  }
  return yoga.fetch(c.req.raw, { ctx: c, all: await jobs(c) });
}
export async function mcp(c: C) {
  const server = new McpServer({ name: "hirematt", version: "1.0.0" });
  const tools = [
    "get_resume",
    "get_employment_history",
    "find_skill_evidence",
    "calculate_experience",
    "get_availability",
    "get_projects",
    "generate_resume",
  ];
  for (const name of tools)
    server.registerTool(
      name,
      {
        description:
          name.replaceAll("_", " ") + " for Matthew Martin. Optional technology and year.",
        inputSchema: argsSchema.shape,
        annotations: { readOnlyHint: true },
      },
      async (args) => {
        const selected = view(await jobs(c), args);
        const value =
          name === "get_availability"
            ? availability
            : name === "get_projects"
              ? resume.projects
              : name === "calculate_experience"
                ? { calendarYears: years(selected, args.year) }
                : name === "generate_resume"
                  ? markdown(selected)
                  : selected;
        return {
          content: [
            {
              type: "text",
              text: typeof value === "string" ? value : JSON.stringify(value),
            },
          ],
        };
      },
    );
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  return transport.handleRequest(c.req.raw);
}
