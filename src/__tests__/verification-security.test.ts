import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore - plain ESM runtime module
import { runVerificationSpec } from "../../bin/core.js";

const PKG_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

describe("verification engine — execFile command checks (no shell)", () => {
  it("tokenizes quoted arguments and runs without a shell", async () => {
    const res = await runVerificationSpec({
      type: "command",
      command: `${process.execPath} -e "console.log('hello   world')"`,
      stdoutPattern: "^hello   world\\r?\\n$",
    });

    expect(res.passed).toBe(true);
    expect(res.passedChecks).toBe(1);
    expect(res.results[0].output).toBe("hello   world");
  });

  it("supports explicit args array alongside command executable", async () => {
    const res = await runVerificationSpec({
      type: "command",
      command: process.execPath,
      args: ["-e", "process.stdout.write(JSON.stringify({ ok: 42 }))"],
      stdoutPattern: '"ok":42',
    });

    expect(res.passed).toBe(true);
    expect(res.results[0].exitCode).toBe(0);
  });

  it("does not interpret shell metacharacters (resists command injection)", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "bkn-verify-cmd-"));
    const marker = path.join(tmpDir, "pwned.txt");
    try {
      const injectedArg = `safe; touch ${marker} && echo INJECTED`;
      const res = await runVerificationSpec({
        type: "command",
        command: process.execPath,
        args: ["-e", "console.log(process.argv[1])", injectedArg],
      });

      expect(res.passed).toBe(true);
      // Metacharacters are preserved literally as a single argument, not executed
      expect(res.results[0].output).toBe(injectedArg);
      expect(fs.existsSync(marker)).toBe(false);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("enforces expectedExitCode, prohibitedPattern, and rejects empty commands", async () => {
    const nonZero = await runVerificationSpec({
      type: "command",
      command: process.execPath,
      args: ["-e", "process.exit(3)"],
      expectedExitCode: 3,
    });
    expect(nonZero.passed).toBe(true);

    const prohibited = await runVerificationSpec({
      type: "command",
      command: process.execPath,
      args: ["-e", "console.log('SECRET_TOKEN_LEAK')"],
      prohibitedPattern: "SECRET_TOKEN",
    });
    expect(prohibited.passed).toBe(false);
    expect(prohibited.results[0].error).toContain("prohibited pattern");

    const empty = await runVerificationSpec({
      type: "command",
      command: "   ",
    });
    expect(empty.passed).toBe(false);
    expect(empty.results[0].error).toContain("Empty command");
  });
});

describe("verification engine — vm sandboxed eval checks (no new Function)", () => {
  it("evaluates async scripts with ctx access and boolean/object return shapes", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "bkn-verify-eval-"));
    const sampleFile = path.join(tmpDir, "check.txt");
    fs.writeFileSync(sampleFile, "invariant-ok", "utf8");

    try {
      const passBool = await runVerificationSpec(
        {
          type: "eval",
          script: `
            const content = await Promise.resolve(ctx.fs.readFileSync(ctx.path.join(ctx.rootDir, "check.txt"), "utf8"));
            return content === "invariant-ok" && ctx.filesChanged.includes("check.txt");
          `,
        },
        { rootDir: tmpDir, filesChanged: ["check.txt"], node: { name: "TestRule" } }
      );
      expect(passBool.passed).toBe(true);

      const passObj = await runVerificationSpec({
        type: "eval",
        script: `return { pass: true, details: { checked: 1 } };`,
      });
      expect(passObj.passed).toBe(true);
      expect(passObj.results[0].details).toEqual({ checked: 1 });

      const failObj = await runVerificationSpec({
        type: "eval",
        script: `return { pass: false, message: "missing header" };`,
      });
      expect(failObj.passed).toBe(false);
      expect(failObj.results[0].error).toBe("missing header");
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("enforces timeoutMs on runaway synchronous loops and catches thrown errors", async () => {
    const timedOut = await runVerificationSpec({
      type: "eval",
      script: "while (true) {}",
      timeoutMs: 100,
    });
    expect(timedOut.passed).toBe(false);
    expect(timedOut.results[0].error).toMatch(/timed out/i);

    const thrown = await runVerificationSpec({
      type: "eval",
      script: 'throw new Error("invariant violated");',
    });
    expect(thrown.passed).toBe(false);
    expect(thrown.results[0].error).toContain("invariant violated");
  });
});

describe("static security invariants on shipped mcp-server code", () => {
  it("contains no eval(), new Function(), childProcess.exec(), execSync(), or shell: true in src/ or bin/", () => {
    const forbidden = [
      { label: "eval(", pattern: /\beval\s*\(/ },
      { label: "new Function(", pattern: /\bnew\s+Function\s*\(/ },
      { label: "childProcess.exec(", pattern: /\bchildProcess\.exec\s*\(/ },
      { label: "execSync(", pattern: /\bexecSync\s*\(/ },
      { label: "shell: true", pattern: /\bshell\s*:\s*true\b/ },
    ];

    const filesToScan: string[] = [];
    for (const dir of ["bin", "src"]) {
      const fullDir = path.join(PKG_ROOT, dir);
      for (const entry of fs.readdirSync(fullDir, { withFileTypes: true })) {
        if (entry.isDirectory() && entry.name === "__tests__") continue;
        if (entry.isFile() && /\.(js|mjs|ts)$/.test(entry.name)) {
          filesToScan.push(path.join(fullDir, entry.name));
        }
      }
    }

    expect(filesToScan.length).toBeGreaterThan(5);
    const violations: string[] = [];
    for (const file of filesToScan) {
      const content = fs.readFileSync(file, "utf8");
      for (const { label, pattern } of forbidden) {
        if (pattern.test(content)) {
          violations.push(`${path.relative(PKG_ROOT, file)} matched ${label}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });
});
