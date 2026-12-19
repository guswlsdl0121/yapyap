import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

// Local Docker only. Roll back roles, schema and fixture rows together.
const sql = file => readFileSync(new URL(file, import.meta.url), "utf8");
const migration = [
  "202612190003_tree_gifts.sql",
  "202612190004_exchange_schema.sql",
  "202612190005_tree_open_gifts.sql",
  "202612190006_gift_kind_other.sql",
  "202612190007_tree_wraps.sql",
  "202612190008_exchange_api.sql",
  "202612190009_meet_code.sql",
]
  .map(file => sql("../migrations/" + file)).join("\n")
  .replace(/^(begin|commit);\s*$/gm, "");
if (/\bcommit\b/i.test(migration)) throw Error("Unexpected transaction control");
const setup = [
  "begin;",
  "create role anon;",
  "create role authenticated;",
  "create role service_role bypassrls;",
  "create table public.tree_spots(name text primary key, lat float8, lng float8,address text,source text);",
];
const tests = sql("tree_gifts.sql").replace(/^begin;\s*$/m, "");
execFileSync("docker", ["exec", "-i", "yapyap-db-1", "psql", "-X", "-U", "yapyap",
  "-d", "yapyap", "-v", "ON_ERROR_STOP=1"], {
  input: [...setup, migration, sql("exchange_schema.sql"), "savepoint api_test;", sql("exchange_api.sql"), "rollback to api_test;", tests].join("\n"),
  stdio: ["pipe", "inherit", "inherit"],
});
