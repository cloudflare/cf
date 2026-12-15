import { runInTempDir } from "@cloudflare/workers-utils/test-helpers";
import {
	afterEach,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vite-plus/test";
import { captureOutput } from "../helpers/capture-output.js";
import { runCf } from "../helpers/run-cf.js";

interface Tool {
	name: string;
	inputSchema: {
		properties: Record<string, { type: string; description: string }>;
		required: string[];
	};
}

describe("cf tools", () => {
	runInTempDir();

	let output: ReturnType<typeof captureOutput>;

	beforeEach(() => {
		output = captureOutput();
	});

	afterEach(() => vi.restoreAllMocks());

	async function listTools(): Promise<Tool[]> {
		await runCf(["tools"]);
		return (JSON.parse(output.stdout()) as { tools: Tool[] }).tools;
	}

	// https://github.com/cloudflare/cf/issues/690
	it("exposes an optional zone input on zone-scoped commands", async () => {
		const tools = await listTools();
		const tool = tools.find((t) => t.name === "cf_dns_records_list");

		expect(tool?.inputSchema.properties).toHaveProperty("zone");
		expect(tool?.inputSchema.properties).toHaveProperty("name");
		expect(tool?.inputSchema.properties.zone).toMatchObject({
			type: "string",
			description: expect.stringContaining("Zone ID or domain name"),
		});
		// CLOUDFLARE_ZONE_ID can still select the zone, so it is not required.
		expect(tool?.inputSchema.required).not.toContain("zone");
	});

	it("exposes an optional zone input on account-or-zone commands", async () => {
		const tools = await listTools();
		const tool = tools.find((t) => t.name === "cf_custom_csrs_list");

		expect(tool?.inputSchema.properties).toHaveProperty("zone");
		expect(tool?.inputSchema.properties.zone).toMatchObject({
			type: "string",
			description: expect.stringContaining("Zone ID or domain name"),
		});
		// Omitting the zone runs the command against the account.
		expect(tool?.inputSchema.properties.zone?.description).toContain("account");
		expect(tool?.inputSchema.required).not.toContain("zone");
	});

	it("does not add a zone input to commands that have no zone scope", async () => {
		const tools = await listTools();
		const tool = tools.find((t) => t.name === "cf_docs_search");

		expect(tool?.inputSchema.properties).not.toHaveProperty("zone");
	});
});
