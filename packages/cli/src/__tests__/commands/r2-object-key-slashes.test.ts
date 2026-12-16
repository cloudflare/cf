import { writeFileSync } from "node:fs";
import { runInTempDir } from "@cloudflare/workers-utils/test-helpers";
import {
	afterEach,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vite-plus/test";
import { setupMsw, TEST_BASE_URL } from "../helpers/msw.js";
import { runCf } from "../helpers/run-cf.js";

/**
 * cloudflare/cf#1067: the R2 object key is documented as taking literal
 * slashes ("MUST NOT be percent-encoded"), so `/` separators in an object
 * key must reach the API as `/`, with each segment encoded on its own.
 */
describe("cf r2 objects (object key slashes)", () => {
	runInTempDir();
	setupMsw();

	const ENV = {
		CLOUDFLARE_API_TOKEN: "test-token",
		CLOUDFLARE_API_BASE_URL: TEST_BASE_URL,
		CLOUDFLARE_ACCOUNT_ID: "test-account",
		DO_NOT_TRACK: "1",
		NO_COLOR: "1",
	};
	const OBJECTS =
		"https://api.cloudflare.com/client/v4/accounts/test-account/r2/buckets/test-bucket/objects";

	let logSpy: ReturnType<typeof vi.spyOn>;
	let errSpy: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		writeFileSync("key.txt", "object body");
		logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
		errSpy = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
	});

	afterEach(() => {
		logSpy.mockRestore();
		errSpy.mockRestore();
	});

	function dryRunUrl(): string {
		const out = logSpy.mock.calls
			.map((c: unknown[]) => String(c[0]))
			.join("\n");
		return (JSON.parse(out) as { url: string }).url;
	}

	it.each([
		[["put", "photos/test-key.jpg", "--file", "key.txt"]],
		[["get", "photos/test-key.jpg"]],
		[["delete", "photos/test-key.jpg", "--force"]],
	])("%j keeps / in the object key literal", async (args) => {
		await runCf(
			["r2", "objects", ...args, "--bucket-name", "test-bucket", "--dry-run"],
			ENV
		);
		expect(dryRunUrl()).toBe(`${OBJECTS}/photos/test-key.jpg`);
	});

	it("encodes the other reserved characters of each segment", async () => {
		await runCf(
			[
				"r2",
				"objects",
				"get",
				"a b/c?d/e#f%g",
				"--bucket-name",
				"test-bucket",
				"--dry-run",
			],
			ENV
		);
		expect(dryRunUrl()).toBe(`${OBJECTS}/a%20b/c%3Fd/e%23f%25g`);
	});
});
