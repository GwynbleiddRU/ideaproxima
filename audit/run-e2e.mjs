import { spawn } from "node:child_process";
import console from "node:console";
import process from "node:process";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(import.meta.resolve("@playwright/test/cli"));
const projects = ["chromium", "firefox", "webkit", "webkit-phone"];
const port = Number(process.env.AUDIT_PORT ?? 3100);

// Each engine gets a fresh database and ports for its origin, limiter and mail fixture.
const statuses = await Promise.all(
  projects.map(
    (project, index) =>
      new Promise((resolve) => {
        const child = spawn(
          process.execPath,
          [cli, "test", ...process.argv.slice(2), "-c", "audit/playwright.config.ts", "--project", project],
          {
            env: {
              ...process.env,
              AUDIT_PORT: String(port + index * 3),
              AUDIT_PROJECT: process.env.AUDIT_PORT ? `${project}-${port}` : project,
            },
            stdio: "inherit",
          },
        );
        child.once("error", (error) => {
          console.error(project, error);
          resolve(1);
        });
        child.once("exit", (code) => resolve(code ?? 1));
      }),
  ),
);
process.exitCode = statuses.some((code) => code !== 0) ? 1 : 0;
