type Env = Record<string, string | undefined>;

export function resolveDirectUrl(env: Env, args: readonly string[]): string | undefined {
  void env;
  void args;
  throw new Error("not implemented");
}
