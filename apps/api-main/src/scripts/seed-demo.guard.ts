export type SeedFlags = { clearOnly: boolean };

export function parseSeedArgs(nodeEnv: string, args: readonly string[]): SeedFlags {
  if (nodeEnv === "production") {
    throw new Error("seed-demo cannot run when NODE_ENV is production");
  }
  if (!args.includes("--yes")) {
    throw new Error("seed-demo requires --yes");
  }
  return { clearOnly: args.includes("--clear") };
}
