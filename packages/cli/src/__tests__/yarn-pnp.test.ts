import { describe, expect, it } from "vite-plus/test";
import pkg from "../../package.json" with { type: "json" };

/**
 * Yarn's Plug'n'Play linker serves packages from its zip cache, but Node loads
 * cf's ESM entry points itself and fails with `EBADF` there on some Node
 * versions (22.19.0 and 24.15.0, not 24.22.1). Asking Yarn to unplug cf keeps
 * `yarn cf` working on every supported Node version.
 */
describe("Yarn PnP packaging", () => {
	it("asks Yarn to unplug cf", () => {
		expect(pkg.preferUnplugged).toBe(true);
	});
});
