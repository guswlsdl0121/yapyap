import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

// Local Docker only. Roll back roles, schema and fixture rows together.
const sql = file => readFileSync(new URL(file, import.meta.url), "utf8");
const migration = ["202612190003_tree_gifts.sql", "202612190004_exchange_schema.sql"]
  .map(file => sql("../migrations/" + file)).join("\n")
  .replace(/^(begin|commit);\s*$/gm, "");
if (/\bcommit\b/i.test(migration)) throw Error("Unexpected transaction control");
const setup = [
  "begin;",
  "create role anon;",
  "create role authenticated;",
  "create role service_role bypassrls;",
  "create table public.tree_spots(name text primary key, lat real, lng real);",
];
const tests = sql("tree_gifts.sql").replace(/^begin;\s*$/m, "");
execFileSync("docker", ["exec", "-i", "yapyap-db-1", "psql", "-X", "-U", "yapyap",
  "-d", "yapyap", "-v", "ON_ERROR_STOP=1"], {
  input: [...setup, migration, sql("exchange_schema.sql"), tests].join("\n"),
  stdio: ["pipe", "inherit", "inherit"],
});
