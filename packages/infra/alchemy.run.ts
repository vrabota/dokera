import alchemy from "alchemy";
import { TanStackStart } from "alchemy/cloudflare";
import { config } from "dotenv";

config({ path: "./.env" });
config({ path: "../../apps/web/.env" });

const app = await alchemy("dokera");

const stageUrls: Record<string, string> = {
  dev: "https://dokera-web-dev.slavic-rabota.workers.dev",
};

const appUrl = stageUrls[app.stage] ?? alchemy.env.BETTER_AUTH_URL!;

export const web = await TanStackStart("web", {
  cwd: "../../apps/web",
  adopt: true,
  bindings: {
    DATABASE_URL: alchemy.secret.env.DATABASE_URL!,
    CORS_ORIGIN: appUrl,
    BETTER_AUTH_SECRET: alchemy.secret.env.BETTER_AUTH_SECRET!,
    BETTER_AUTH_URL: appUrl,
  },
});

console.log(`Web    -> ${web.url}`);

await app.finalize();
