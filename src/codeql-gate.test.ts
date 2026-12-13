// @vitest-environment node
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

/**
 * The CodeQL gate (#81): `.github/scripts/codeql-gate.sh <sarif-dir>` fails when any result's
 * rule has a security-severity of 7.0 or more (high/critical, the same bar as npm audit), and
 * fails closed when there is no SARIF to read. CodeQL itself never fails a job on findings.
 */
const SCRIPT = join(process.cwd(), ".github/scripts/codeql-gate.sh");

interface Rule {
  id: string;
  severity?: string;
}

function sarif(results: string[], driverRules: Rule[], extensionRules: Rule[] = []): string {
  const rule = ({ id, severity }: Rule): object => ({
    id,
    properties: severity === undefined ? {} : { "security-severity": severity },
  });
  return JSON.stringify({
    version: "2.1.0",
    runs: [
      {
        tool: {
          driver: { name: "CodeQL", rules: driverRules.map(rule) },
          extensions: [{ name: "codeql/javascript-queries", rules: extensionRules.map(rule) }],
        },
        results: results.map((ruleId) => ({
          ruleId,
          message: { text: `found ${ruleId}` },
          locations: [
            {
              physicalLocation: {
                artifactLocation: { uri: "src/server/example.ts" },
                region: { startLine: 12 },
              },
            },
          ],
        })),
      },
    ],
  });
}

const dirs: string[] = [];

function gate(files: Record<string, string>): { status: number | null; output: string } {
  const dir = mkdtempSync(join(tmpdir(), "codeql-gate-"));
  dirs.push(dir);
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text);
  const run = spawnSync("bash", [SCRIPT, dir], { encoding: "utf8" });
  return { status: run.status, output: `${run.stdout}${run.stderr}` };
}

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("codeql-gate.sh (#81 AC3)", () => {
  it("fails on a high finding and names the rule and the file", () => {
    const run = gate({
      "js.sarif": sarif(["js/sql-injection"], [{ id: "js/sql-injection", severity: "8.8" }]),
    });
    expect(run.status).toBe(1);
    expect(run.output).toMatch(/js\/sql-injection/);
    expect(run.output).toMatch(/src\/server\/example\.ts:12/);
  });

  it("fails at exactly 7.0", () => {
    const run = gate({ "js.sarif": sarif(["js/x"], [{ id: "js/x", severity: "7.0" }]) });
    expect(run.status).toBe(1);
  });

  it("finds rules listed in the query pack extensions too", () => {
    const run = gate({
      "js.sarif": sarif(["js/xss"], [], [{ id: "js/xss", severity: "9.1" }]),
    });
    expect(run.status).toBe(1);
  });

  it("passes on medium and low findings", () => {
    const run = gate({ "js.sarif": sarif(["js/y"], [{ id: "js/y", severity: "6.9" }]) });
    expect(run.status).toBe(0);
  });

  it("passes on findings without a security severity (quality queries)", () => {
    const run = gate({ "js.sarif": sarif(["js/unused"], [{ id: "js/unused" }]) });
    expect(run.status).toBe(0);
  });

  it("passes when there are no results", () => {
    const run = gate({ "js.sarif": sarif([], [{ id: "js/x", severity: "9.0" }]) });
    expect(run.status).toBe(0);
  });

  it("fails closed when there is no SARIF file", () => {
    const run = gate({});
    expect(run.status).not.toBe(0);
  });

  it("fails closed on a SARIF file that is not JSON", () => {
    const run = gate({ "js.sarif": "not json" });
    expect(run.status).not.toBe(0);
  });
});
