import { cp, mkdir, mkdtemp, readdir, rm, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { migrateBundler, migrateWranglerConfig } from "@cloudflare/autoconfig";
import { getCloudflareApiBaseUrl } from "@cloudflare/workers-utils/compliance";
import { getAuthToken } from "../../lib/auth-token.js";
import { runProjectCommand } from "../../lib/autoconfig.js";
import { CliExit } from "../../lib/cli-exit.js";
import { getAccountId, getComplianceRegion } from "../../lib/context.js";
import { withCloudflareDotEnv } from "../../lib/dotenv.js";
import { log } from "../../lib/ui/log.js";
import { findWranglerConfig } from "../../lib/wrangler-migration.js";
import { writeWorkerFiles } from "./template.js";

export async function importDashboardWorker(
	worker: string,
	target: string,
	template: Record<string, string>,
	mode: string | undefined
): Promise<void> {
	const env = await withCloudflareDotEnv({ mode }, async () => {
		const complianceRegion = await getComplianceRegion();
		const apiToken = await getAuthToken({ complianceRegion });
		const accountId = await getAccountId({ complianceRegion });
		return {
			CLOUDFLARE_API_TOKEN: apiToken,
			CLOUDFLARE_ACCOUNT_ID: accountId,
			CLOUDFLARE_COMPLIANCE_REGION: complianceRegion,
			CLOUDFLARE_API_BASE_URL: getCloudflareApiBaseUrl({
				compliance_region: complianceRegion,
			}),
			WRANGLER_SEND_METRICS: "false",
		};
	});
	const scratch = await mkdtemp(join(tmpdir(), "cf-init-from-dash-"));
	try {
		log.info("Downloading Worker source and configuration");
		const result = await runProjectCommand("npx", scratch, {
			args: [
				"--yes",
				"--ignore-scripts",
				"wrangler@4.172.1",
				"init",
				`--from-dash=${worker}`,
				"--yes",
				"--no-delegate-c3",
			],
			env,
			output: "silent",
			sensitiveEnv: ["CLOUDFLARE_API_TOKEN"],
		});
		if (result.signal) {
			throw new CliExit(result.exitCode, { signal: result.signal });
		}
		if (result.exitCode !== 0) {
			throw new Error(
				`Wrangler could not download the Worker ${worker} (exit code ${result.exitCode}).`
			);
		}

		const download = join(scratch, worker);
		const downloadedConfig = await findWranglerConfig(download);
		if (downloadedConfig === undefined) {
			throw new Error("Wrangler did not download a Worker configuration file.");
		}

		const project = await mkdtemp(join(scratch, "project-"));
		const configPath = join(project, basename(downloadedConfig));
		await cp(join(download, "src"), join(project, "src"), { recursive: true });
		await cp(downloadedConfig, configPath);
		const {
			"cloudflare.config.ts": _config,
			"src/index.ts": _entrypoint,
			"test/index.test.ts": _test,
			...files
		} = template;
		await writeWorkerFiles(project, files);

		const settings = await migrateWranglerConfig(configPath);
		const build = await migrateBundler(configPath, {
			bundler: "vite",
			installDependencies: false,
		});
		const needsIntervention =
			settings.status === "needs-intervention" ||
			build.status === "needs-intervention";
		if (!needsIntervention) {
			await unlink(configPath);
		}
		await mkdir(target, { recursive: true });
		for (const entry of await readdir(project)) {
			await cp(join(project, entry), join(target, entry), {
				recursive: true,
				force: false,
				errorOnExist: true,
			});
		}
		for (const followUp of [...settings.followUps, ...build.followUps]) {
			log.warn(followUp.message);
		}
		if (needsIntervention) {
			throw new Error(
				`Imported the Worker into ${target}, but its configuration requires manual changes. The original Wrangler configuration was kept for reference.`
			);
		}
	} finally {
		await rm(scratch, { recursive: true, force: true });
	}
}
