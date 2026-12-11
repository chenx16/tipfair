type Env = Record<string, string | undefined>;

/** Prisma CLI commands that connect to the database and so need DIRECT_URL. */
const DB_COMMANDS = new Set(["migrate", "db", "studio"]);

/** Global flags that take a value, so the next arg is not the command. */
const FLAGS_WITH_VALUE = new Set(["--config", "--schema"]);

function prismaCommand(args: readonly string[]): string | undefined {
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (FLAGS_WITH_VALUE.has(arg)) i++;
    else if (!arg.startsWith("-")) return arg;
  }
  return undefined;
}

/**
 * Datasource URL for prisma.config.ts. `prisma generate` (run on `npm install`) and
 * `prisma validate` need no database, so a missing DIRECT_URL returns undefined there,
 * which lets installs and builds work with no .env (CI, Vercel). Commands that connect
 * (migrate, db, studio) throw a clear error instead.
 */
export function resolveDirectUrl(env: Env, args: readonly string[]): string | undefined {
  const url = env.DIRECT_URL;
  if (url) return url;

  const command = prismaCommand(args);
  if (command && DB_COMMANDS.has(command)) {
    throw new Error(
      `DIRECT_URL is not set. \`prisma ${command}\` needs the Neon direct connection string; ` +
        "add DIRECT_URL to .env (see .env.example).",
    );
  }
  return undefined;
}
