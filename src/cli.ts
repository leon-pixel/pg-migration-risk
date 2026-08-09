#!/usr/bin/env node
import { Command } from "commander";
import { runCheck } from "./run.js";
import { exitCode, formatHuman, formatJson } from "./report.js";

const program = new Command();

program
  .name("pg-migration-risk")
  .description(
    "Analyze Postgres migration SQL and report lock / downtime risk patterns",
  )
  .version("0.1.0");

program
  .command("check")
  .description("Scan a migration .sql file for risky statements")
  .argument("<file>", "Path to migration SQL file")
  .option("--json", "Print JSON report", false)
  .action((file: string, opts: { json?: boolean }) => {
    const report = runCheck({ file });
    process.stdout.write(opts.json ? formatJson(report) : formatHuman(report));
    process.exitCode = exitCode(report);
  });

program.parse();
