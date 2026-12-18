import { describe, expect, it } from "vite-plus/test";
import {
	accountOrZoneLocal,
	type Derived,
	derive,
	options,
} from "../../../../generator/plugin/args.js";
import {
	bodyParam,
	find,
	method as baseMethod,
	names,
	operation,
	param,
} from "../../helpers/cli-plugin.js";
import type { Method } from "../../../../generator/plugin/commands.js";
import type {
	MultipartField,
	OperationInfo,
} from "../../../../generator/plugin/operation.js";

/** A method `name` with the `x-forge-params` overrides `params`. */
function method(params: Method["params"] | undefined, name: string): Method {
	return baseMethod(name, "example-search", { params });
}

const search = () => method(undefined, "search");

/** A GET with the required query parameter `name`, renamed to `sdkName`. */
function queryOperation(name: string, sdkName?: string): OperationInfo {
	return operation("get", "/accounts/{account_id}/example", {
		queryParams: [param(name, sdkName, { description: "Search query" })],
	});
}

/** A multipart POST with reserved global flag names and an ordinary field. */
function multipartOperation(): OperationInfo {
	const field = (name: string, description: string): MultipartField => ({
		name,
		type: "string",
		isBinary: false,
		readOnly: false,
		description,
	});
	return operation("post", "/accounts/{account_id}/example", {
		hasRequestBody: true,
		requestContentTypes: ["multipart/form-data"],
		multipart: {
			fields: [
				field("mode", "Mode"),
				field("Mode", "Mixed-case mode"),
				field("MODE", "Uppercase mode"),
				field("temporaryAccount", "Temporary account"),
				field("eventCode", "Event code"),
				field("label", "Label"),
			],
		},
	});
}

/** A GET at `path` with the path parameters `account_id` and `params`. */
function pathOperation(
	path: string,
	params: [string, string | undefined][]
): OperationInfo {
	return operation("get", path, {
		pathParams: [
			param("account_id"),
			...params.map(([name, sdk]) => param(name, sdk)),
		],
	});
}

const derived = (m: Method, resource: string, op: OperationInfo): Derived =>
	derive(m, resource, op);

describe("query defaults", () => {
	it.each([false, true])(
		"preserves optional enum-array defaults (required: %s)",
		(required) => {
			const d = derived(
				method({ selector: { default: ["first"] } }, "list"),
				"example",
				operation("get", "/things", {
					queryParams: [
						param("selector", undefined, {
							type: "array",
							required,
							enumValues: ["first", "second"],
						}),
					],
				})
			);
			expect(find(d.args, "selector").default).toEqual(
				required ? undefined : ["first"]
			);
		}
	);
});

describe("account-or-zone", () => {
	it("maps only the paired placeholders to generated locals", () => {
		const path = "/{account_or_zone}/{account_or_zone_id}/load_balancers";
		expect(accountOrZoneLocal(path, "account_or_zone")).toBe("accountOrZone");
		expect(accountOrZoneLocal(path, "account_or_zone_id")).toBe(
			"accountOrZoneId"
		);
		expect(accountOrZoneLocal(path, "load_balancer_id")).toBeUndefined();
		expect(
			accountOrZoneLocal("/things/{account_or_zone}", "account_or_zone")
		).toBeUndefined();
	});
});

describe("deriveArgsFromOp query flags", () => {
	it("names the flag from sdkName without changing the query wire name", () => {
		const d = derived(search(), "example", queryOperation("q", "query"));
		expect(find(d.args, "query").origin).toEqual({ in: "query", name: "q" });
	});

	it("kebab-cases a camelCase sdkName", () => {
		const d = derived(
			search(),
			"example",
			queryOperation("accountId", "filterAccountId")
		);
		expect(names(d.args)).toEqual(["filter-account-id"]);
	});

	it("lets sdkName move a query param off the global mode flag", () => {
		expect(() => derived(search(), "example", queryOperation("mode"))).toThrow(
			"query parameter `mode` → --mode, which is a global cf option."
		);
		const d = derived(
			search(),
			"example",
			queryOperation("mode", "search-mode")
		);
		expect(find(d.args, "search-mode").origin).toEqual({
			in: "query",
			name: "mode",
		});
	});

	it.each([
		["temporary_account", "temporary-account"],
		["temporaryAccount", "temporary-account"],
		["event_code", "event-code"],
		["eventCode", "event-code"],
	])("rejects the query field %s, which resolves to a global", (name, flag) => {
		expect(() => derived(search(), "example", queryOperation(name))).toThrow(
			`query parameter \`${name}\` → --${flag}, which is a global cf option. Set x-forge-params["${name}"].flagName.`
		);
	});

	it("classifies by the wire name", () => {
		const d = derived(
			search(),
			"example",
			queryOperation("zone_id", "zone_tag")
		);
		expect(find(d.args, "zone-tag").isZone).toBe(true);
	});
});

describe("deriveArgsFromOp header flags", () => {
	it("names the flag from sdkName without changing the header wire name", () => {
		const op = operation("get", "/accounts/{account_id}/example", {
			headerParams: [
				param("cf-r2-jurisdiction", "jurisdiction", {
					required: false,
					description: "Jurisdiction",
				}),
			],
		});
		const d = derived(search(), "example", op);
		expect(find(d.args, "jurisdiction").origin).toEqual({
			in: "header",
			name: "cf-r2-jurisdiction",
		});
	});
});

describe("deriveArgsFromOp path params", () => {
	const consumerPath =
		"/accounts/{account_id}/queues/{queue_id}/consumers/{consumer_id}";
	const renamed: [string, string | undefined][] = [
		["queue_id", "queue"],
		["consumer_id", "consumer"],
	];

	it.each(["worker_id", "workerId", "script_name", "scriptName"])(
		"normalizes the Workers path parameter %s without changing its wire name",
		(name) => {
			const d = derived(
				method(undefined, "list"),
				"workers",
				pathOperation(`/accounts/{account_id}/workers/{${name}}/versions`, [
					[name, undefined],
				])
			);
			expect(d.args).toMatchObject([
				{
					name: "worker",
					isWorkerName: true,
					positional: false,
					origin: { in: "path", name },
				},
			]);
		}
	);

	it("keeps the legacy Worker positional available as a flag", () => {
		const d = derived(
			method(undefined, "get"),
			"workers",
			pathOperation("/accounts/{account_id}/workers/workers/{worker_id}", [
				["worker_id", undefined],
			])
		);
		expect(d.args).toMatchObject([
			{ name: "worker", isWorkerName: true, positional: true },
		]);
		expect(options(d)).toEqual(d.args);
	});

	it("leaves Worker identifiers outside the Workers root unchanged", () => {
		const d = derived(
			method(undefined, "get"),
			"example",
			pathOperation("/accounts/{account_id}/example/{worker_id}", [
				["worker_id", undefined],
			])
		);
		expect(d.args).toMatchObject([
			{ name: "worker-id", isWorkerName: false, positional: true },
		]);
	});

	it("keeps a defaulted path parameter optional beside a body positional", () => {
		const op = pathOperation(
			"/accounts/{account_id}/namespaces/{namespace}/things",
			[["namespace", undefined]]
		);
		op.bodyParams = [
			bodyParam("id", "string", ["id"], {
				required: true,
				description: "Thing ID",
			}),
		];
		const d = derived(
			method(
				{ namespace: { default: "default" }, id: { positional: true } },
				"create"
			),
			"example",
			op
		);
		expect(d.args).toEqual([
			expect.objectContaining({
				name: "namespace",
				required: false,
				positional: false,
				default: "default",
				origin: { in: "path", name: "namespace" },
			}),
			expect.objectContaining({
				name: "id",
				required: true,
				positional: true,
				origin: { in: "body", path: ["id"] },
			}),
		]);
	});

	it.each(["default", ""])(
		"never promotes a path parameter with default %j, even when explicitly positional",
		(defaultValue) => {
			const d = derived(
				method(
					{
						consumer_id: {
							default: defaultValue,
							positional: true,
							required: true,
						},
					},
					"get"
				),
				"example",
				pathOperation(consumerPath, renamed)
			);
			expect(find(d.args, "consumer")).toMatchObject({
				positional: false,
				required: false,
				default: defaultValue,
			});
		}
	);

	it("honors an explicit optional flag override", () => {
		const d = derived(
			method(
				{
					consumer_id: {
						required: false,
						positional: false,
						description: "Optional consumer",
					},
				},
				"get"
			),
			"example",
			pathOperation(consumerPath, renamed)
		);
		expect(find(d.args, "consumer")).toMatchObject({
			positional: false,
			required: false,
			description: "Optional consumer",
		});
	});

	it("honors explicit positional placement for a container parameter", () => {
		const d = derived(
			method(
				{ queue_id: { positional: true }, consumer_id: { positional: false } },
				"get"
			),
			"example",
			pathOperation(consumerPath, renamed)
		);
		expect(d.args.map((a) => [a.name, a.positional])).toEqual([
			["queue", true],
			["consumer", false],
		]);
	});

	it("honors required false for an optional positional", () => {
		const d = derived(
			method({ consumer_id: { required: false } }, "get"),
			"example",
			pathOperation(consumerPath, renamed)
		);
		expect(find(d.args, "consumer")).toMatchObject({
			positional: true,
			required: false,
		});
	});

	it("treats an explicit null default as no default", () => {
		const d = derived(
			method({ consumer_id: { default: null } }, "get"),
			"example",
			pathOperation(consumerPath, renamed)
		);
		const consumer = find(d.args, "consumer");
		expect(consumer).toMatchObject({ positional: true, required: true });
		expect(consumer.default).toBeUndefined();
	});

	it("names the positional and demoted flag from sdkName", () => {
		const d = derived(
			method(undefined, "get"),
			"example",
			pathOperation(consumerPath, renamed)
		);
		expect(names(d.args)).toEqual(["queue", "consumer"]);
		const [queue, consumer] = d.args;
		expect(queue?.positional).toBe(false);
		expect(queue?.required).toBe(true);
		expect(queue?.origin).toEqual({ in: "path", name: "queue_id" });
		expect(consumer?.positional).toBe(true);
		expect(consumer?.origin).toEqual({ in: "path", name: "consumer_id" });
	});

	it("demotes every renamed path param to a flag for list operations", () => {
		const d = derived(
			method(undefined, "list"),
			"example",
			pathOperation(consumerPath, renamed)
		);
		expect(d.args.map((a) => [a.name, a.positional, a.origin])).toEqual([
			["queue", false, { in: "path", name: "queue_id" }],
			["consumer", false, { in: "path", name: "consumer_id" }],
		]);
	});

	it("keeps wire-name zone and worker handling when renamed", () => {
		const zone = derived(
			method(undefined, "get"),
			"example",
			pathOperation("/zones/{zone_id}/things/{thing_id}", [
				["zone_id", "zone_tag"],
				["thing_id", undefined],
			])
		);
		expect(names(zone.args)).toEqual(["thing-id"]);

		const worker = derived(
			method(undefined, "get"),
			"workers",
			pathOperation(
				"/accounts/{account_id}/workers/scripts/{script_name}/settings",
				[["script_name", "worker_script"]]
			)
		);
		expect(names(worker.args)).toEqual(["worker"]);
		const [a] = worker.args;
		expect(a?.positional).toBe(false);
		expect(a?.isWorkerName).toBe(true);
		expect(a?.origin).toEqual({ in: "path", name: "script_name" });
	});

	it("does not let a rename make an ordinary param look like a zone", () => {
		const d = derived(
			method(undefined, "get"),
			"example",
			pathOperation("/accounts/{account_id}/things/{thing_id}", [
				["thing_id", "zone_id"],
			])
		);
		expect(names(d.args)).toEqual(["zone-id"]);
		expect(d.args[0]?.positional).toBe(true);
		expect(d.args[0]?.isZone).toBe(false);
	});
});

describe("deriveArgsFromOp body flags", () => {
	it.each([
		["account_id", false],
		["account_id", true],
		["zone_id", false],
	] as const)(
		"keeps a renamed required body %s separate from its path scope (flagName: %s)",
		(wire, explicit) => {
			const d = derived(
				method(
					explicit ? { [wire]: { flagName: "target-id" } } : undefined,
					"create"
				),
				"example",
				operation("post", `/things/{${wire}}`, {
					bodyParams: [
						bodyParam(explicit ? wire : "target-id", "string", [wire], {
							required: true,
						}),
					],
					hasRequestBody: true,
					requestContentTypes: ["application/json"],
				})
			);
			expect(d.hasBodyParams).toBe(true);
			expect(d.args).toMatchObject([
				{
					name: "target-id",
					required: true,
					origin: { in: "body", path: [wire] },
				},
			]);
		}
	);

	it("does not treat Worker-ID body fields as the Worker path selector", () => {
		const d = derived(
			method(undefined, "create"),
			"workers",
			operation("post", "/accounts/{account_id}/workers", {
				bodyParams: [
					bodyParam("worker_id", "string", ["worker_id"], { required: true }),
				],
				hasRequestBody: true,
				requestContentTypes: ["application/json"],
			})
		);
		expect(d.args).toMatchObject([
			{ name: "worker-id", required: true, isWorkerName: false },
		]);
	});

	it.each(["temporaryAccount", "eventCode"])(
		"rejects the camelCase body field %s, which resolves to a global",
		(name) => {
			const op = operation("post", "/accounts/{account_id}/example", {
				bodyParams: [bodyParam(name, "string", [name])],
				hasRequestBody: true,
				requestContentTypes: ["application/json"],
			});
			expect(() => derived(search(), "example", op)).toThrow(
				`body field \`${name}\``
			);
		}
	);

	it("uses exact description overrides without inheriting parent object prose", () => {
		const op = operation("put", "/accounts/{account_id}/example", {
			bodyParams: [
				bodyParam("settings-enabled", "boolean", ["settings", "enabled"], {
					description: "Enable the setting",
				}),
				bodyParam("settings-label", "string", ["settings", "label"], {
					description: "API label",
				}),
			],
			hasRequestBody: true,
			requestContentTypes: ["application/json"],
		});
		const d = derived(
			method(
				{
					settings: { description: "Settings as JSON" },
					"settings.label": { description: "Choose a label" },
				},
				"update"
			),
			"example",
			op
		);
		expect(find(d.args, "settings-enabled").description).toBe(
			"Enable the setting"
		);
		expect(find(d.args, "settings-label").description).toBe("Choose a label");
	});

	it("uses a map description override and retains JSON input help", () => {
		const op = operation("put", "/accounts/{account_id}/example", {
			bodyParams: [
				bodyParam("tags", "object", ["tags"], { description: "API prose" }),
			],
			hasRequestBody: true,
			requestContentTypes: ["application/json"],
		});
		const d = derived(
			method(
				{ tags: { description: "Choose tags explicitly.", required: true } },
				"update"
			),
			"example",
			op
		);
		expect(find(d.args, "tags")).toMatchObject({
			type: "objectMap",
			required: true,
			description: "Choose tags explicitly. Provide as a JSON object.",
		});
	});

	it("uses forge's Fern-derived names for flags and conflicts", () => {
		const op = operation("post", "/accounts/{account_id}/example", {
			bodyParams: [
				bodyParam(
					"mtls-certificate-id",
					"string",
					["mtls", "mtls_certificate_id"],
					{ description: "Certificate", conflicts: ["token"] }
				),
				bodyParam("token", "string", ["access_token"], {
					description: "Token",
					implies: ["mtls-certificate-id"],
				}),
			],
			hasRequestBody: true,
			requestContentTypes: ["application/json"],
		});
		const d = derived(method(undefined, "create"), "example", op);
		expect(names(d.args)).toEqual(["mtls-certificate-id", "token"]);
		expect(d.args[0]?.origin).toEqual({
			in: "body",
			path: ["mtls", "mtls_certificate_id"],
		});
		expect(d.args[0]?.conflicts).toEqual(["token"]);
		expect(d.args[1]?.origin).toEqual({ in: "body", path: ["access_token"] });
		expect(d.args[1]?.implies).toEqual(["mtls-certificate-id"]);
	});
});

describe("x-forge-params flagName", () => {
	const json = {
		hasRequestBody: true,
		requestContentTypes: ["application/json"],
	};

	it.each<[string, OperationInfo, string, Derived["args"][number]["origin"]]>([
		[
			"path",
			pathOperation("/accounts/{account_id}/things/{thing_id}", [
				["thing_id", undefined],
			]),
			"thing_id",
			{ in: "path", name: "thing_id" },
		],
		[
			"query",
			queryOperation("mode", "search-mode"),
			"mode",
			{ in: "query", name: "mode" },
		],
		[
			"header",
			operation("get", "/accounts/{account_id}/example", {
				headerParams: [param("cf-mode")],
			}),
			"cf-mode",
			{ in: "header", name: "cf-mode" },
		],
		[
			"top-level body",
			operation("post", "/accounts/{account_id}/example", {
				...json,
				bodyParams: [bodyParam("mode", "string", ["mode"])],
			}),
			"mode",
			{ in: "body", path: ["mode"] },
		],
		[
			"nested body",
			operation("post", "/accounts/{account_id}/example", {
				...json,
				bodyParams: [
					bodyParam("settings-mode", "string", ["settings", "mode"]),
				],
			}),
			"settings.mode",
			{ in: "body", path: ["settings", "mode"] },
		],
	])(
		"renames a %s field's flag and keeps its wire name",
		(_, op, key, origin) => {
			const d = derived(
				method({ [key]: { flagName: "chosen-name" } }, "get"),
				"example",
				op
			);
			expect(find(d.args, "chosen-name").origin).toEqual(origin);
		}
	);

	it("prefers flagName to the Fern name, and the Fern name to the wire name", () => {
		const renamed = derived(
			method({ mode: { flagName: "chosen-mode" } }, "search"),
			"example",
			queryOperation("mode", "search-mode")
		);
		expect(names(renamed.args)).toEqual(["chosen-mode"]);
		const fern = derived(
			search(),
			"example",
			queryOperation("mode", "search-mode")
		);
		expect(names(fern.args)).toEqual(["search-mode"]);
	});

	it("keeps oneOf conflicts and implies pointing at a renamed flag", () => {
		const op = operation("post", "/accounts/{account_id}/example", {
			...json,
			bodyParams: [
				bodyParam(
					"mtls-certificate-id",
					"string",
					["mtls", "mtls_certificate_id"],
					{
						conflicts: ["token"],
					}
				),
				bodyParam("token", "string", ["access_token"], {
					implies: ["mtls-certificate-id"],
				}),
			],
		});
		const d = derived(
			method({ access_token: { flagName: "access-token-value" } }, "create"),
			"example",
			op
		);
		expect(names(d.args)).toEqual([
			"mtls-certificate-id",
			"access-token-value",
		]);
		expect(d.args[0]?.conflicts).toEqual(["access-token-value"]);
		expect(d.args[1]?.implies).toEqual(["mtls-certificate-id"]);
	});

	it("classifies a field by its name before the rename", () => {
		const op = operation("post", "/accounts/{account_id}/example", {
			...json,
			bodyParams: [bodyParam("target", "string", ["target"])],
		});
		const d = derived(
			method({ target: { flagName: "zone-id" } }, "create"),
			"example",
			op
		);
		expect(find(d.args, "zone-id").isZone).toBe(false);
	});

	it.each(["Search Query", "-mode", 7])(
		"rejects the malformed flagName %j",
		(flagName) => {
			expect(() =>
				derived(
					method({ mode: { flagName } }, "search"),
					"example",
					queryOperation("mode", "search-mode")
				)
			).toThrow(
				`GET /accounts/{account_id}/example (example-search): API fields need other CLI flag names:\n      query parameter \`mode\` has x-forge-params["mode"].flagName ${JSON.stringify(flagName)}, which is not a kebab-case flag name.`
			);
		}
	);

	it("rejects a flagName another field of the command already resolves to", () => {
		const op = queryOperation("q", "query");
		op.method = "post";
		Object.assign(op, json);
		op.bodyParams = [bodyParam("name", "string", ["name"])];
		expect(() =>
			derived(method({ q: { flagName: "name" } }, "search"), "example", op)
		).toThrow(
			'body field `name` and query parameter `q` (from x-forge-params["q"].flagName) both resolve to --name.'
		);
	});

	it("keeps the first of two fields whose natural names match", () => {
		const op = pathOperation("/accounts/{account_id}/queues/{queue_id}", [
			["queue_id", undefined],
		]);
		op.method = "put";
		Object.assign(op, json);
		op.bodyParams = [bodyParam("queue-id", "string", ["queue_id"])];
		const d = derived(method(undefined, "update"), "example", op);
		expect(d.args.map((a) => a.origin)).toEqual([
			{ in: "path", name: "queue_id" },
		]);
	});

	it.each<[string, string, string, string]>([
		["/zones/{zone_id}/things/{thing_id}", "example", "zone_id", "--zone"],
		[
			"/accounts/{account_id}/workers/scripts/{script_name}/settings",
			"workers",
			"script_name",
			"--worker",
		],
	])(
		"rejects a flagName on a parameter cf fills itself (%s)",
		(path, resource, key, flag) => {
			const op = pathOperation(path, [[key, undefined]]);
			expect(() =>
				derived(method({ [key]: { flagName: "chosen" } }, "get"), resource, op)
			).toThrow(
				`path parameter \`${key}\` is filled by ${flag}, so x-forge-params["${key}"].flagName has no effect. Remove it.`
			);
		}
	);
});

describe("cf-owned flag clashes", () => {
	const post = (rest: Partial<OperationInfo>) =>
		operation("post", "/accounts/{account_id}/example", {
			hasRequestBody: true,
			requestContentTypes: ["application/json"],
			...rest,
		});
	const body = (name: string) =>
		post({ bodyParams: [bodyParam(name, "string", [name])] });

	it.each([
		["profile", "is a global cf option"],
		["json", "is reserved for a future cf option"],
		["experimental_gate", "is in cf's reserved --experimental-* namespace"],
		["n", "is a single-letter name cf reserves for aliases"],
		["body", "is a flag cf adds to this command"],
		["dry_run", "is a flag cf adds to this command"],
		["force", "is a flag cf adds to this command"],
	])("rejects a body field named %s", (name, reason) => {
		expect(() => derived(search(), "example", body(name))).toThrow(
			`body field \`${name}\` → --${name.replaceAll("_", "-")}, which ${reason}. Set x-forge-params["${name}"].flagName.`
		);
	});

	it("reserves --force on a command that does not emit it", () => {
		expect(() => derived(search(), "example", queryOperation("force"))).toThrow(
			"query parameter `force` → --force, which is a flag cf adds to this command."
		);
	});

	it("reserves --file only where cf uploads a file", () => {
		expect(names(derived(search(), "example", body("file")).args)).toEqual([
			"file",
		]);
		const upload = body("file");
		upload.requestContentTypes = ["application/octet-stream"];
		expect(() => derived(search(), "example", upload)).toThrow(
			"body field `file` → --file, which is a flag cf adds to this command."
		);
	});

	it("reserves --text only where the response is raw bytes", () => {
		expect(names(derived(search(), "example", body("text")).args)).toEqual([
			"text",
		]);
		const raw = body("text");
		raw.responses = [["200", { content: ["application/octet-stream"] }]];
		expect(() => derived(search(), "example", raw)).toThrow(
			"body field `text` → --text, which is a flag cf adds to this command."
		);
	});

	it.each(["worker", "worker-id", "script-name"])(
		"reserves --%s where cf selects a Worker",
		(flag) => {
			const op = pathOperation(
				"/accounts/{account_id}/workers/workers/{worker_id}",
				[["worker_id", undefined]]
			);
			op.queryParams = queryOperation("selector").queryParams;
			expect(() =>
				derived(method({ selector: { flagName: flag } }, "get"), "workers", op)
			).toThrow(
				`--${flag} (from x-forge-params["selector"].flagName), which is a flag cf adds to this command.`
			);
		}
	);

	it("lists every clash of an operation in one error", () => {
		const op = post({
			bodyParams: [
				bodyParam("profile", "string", ["profile"]),
				bodyParam("json", "string", ["json"]),
			],
		});
		expect(() => derived(search(), "example", op)).toThrow(
			[
				"POST /accounts/{account_id}/example (example-search): API fields need other CLI flag names:",
				'      body field `profile` → --profile, which is a global cf option. Set x-forge-params["profile"].flagName.',
				'      body field `json` → --json, which is reserved for a future cf option. Set x-forge-params["json"].flagName.',
				"    A flagName renames only the CLI flag; the wire name stays. Fix this in the upstream OpenAPI schema or Forge annotations. A local compatibility overlay requires the strong justification documented in AGENTS.md.",
			].join("\n")
		);
	});

	it("rejects a flagName that cf owns", () => {
		expect(() =>
			derived(
				method({ label: { flagName: "quiet" } }, "search"),
				"example",
				body("label")
			)
		).toThrow(
			'body field `label` → --quiet (from x-forge-params["label"].flagName), which is a global cf option. Choose another flagName.'
		);
	});

	it.each(["preview", "yes", "output", "table"])(
		"lets a body field take --%s",
		(name) => {
			expect(names(derived(search(), "example", body(name)).args)).toEqual([
				name,
			]);
		}
	);
});

describe("deriveArgsFromOp multipart flags", () => {
	it("rejects every form field that normalizes to a global, in one error", () => {
		expect(() => derived(search(), "example", multipartOperation())).toThrow(
			[
				"POST /accounts/{account_id}/example (example-search): API fields need other CLI flag names:",
				...[
					["mode", "mode"],
					["Mode", "mode"],
					["MODE", "mode"],
					["temporaryAccount", "temporary-account"],
					["eventCode", "event-code"],
				].map(
					([field, flag]) =>
						`      form-data field \`${field}\` → --${flag}, which is a global cf option. Set x-forge-params["${field}"].flagName.`
				),
			].join("\n")
		);
	});
});

describe("deriveArgsFromOp object-array body flags", () => {
	/** A deployment POST whose required `versions` is an array of `itemType`. */
	function versionsOperation(itemType?: string): OperationInfo {
		return operation("post", "/accounts/{account_id}/workers/deployments", {
			bodyParams: [
				bodyParam("versions", "array", ["versions"], {
					itemType,
					required: true,
					description: "Deployment versions as JSON.",
				}),
			],
			hasRequestBody: true,
			requestContentTypes: ["application/json"],
			requestBodyRequired: ["versions"],
		});
	}

	it("keeps an object array as one JSON-valued flag", () => {
		const d = derived(search(), "workers", versionsOperation("object"));
		const versions = find(d.args, "versions");
		expect(versions.type).toBe("objectArray");
		expect(versions.required).toBe(true);
		expect(versions.description).toBe(
			"Deployment versions as JSON. Provide as a JSON array of objects."
		);
		expect(versions.origin).toEqual({ in: "body", path: ["versions"] });
		expect(d.hasBody).toBe(true);
		expect(d.hasBodyParams).toBe(true);
	});

	it("preserves scalar arrays as repeatable flags", () => {
		const d = derived(search(), "workers", versionsOperation());
		expect(find(d.args, "versions").type).toBe("array");
	});

	it("does not let scalar overlay choices replace the JSON representation", () => {
		const overrides = {
			versions: { choices: ["not-an-object-array"], positional: true },
		};
		const d = derived(
			method(overrides, "search"),
			"workers",
			versionsOperation("object")
		);
		const versions = find(d.args, "versions");
		expect(versions.type).toBe("objectArray");
		expect(versions.positional).toBe(false);
		expect(versions.choices).toBeUndefined();
	});
});

describe("nested body defaults", () => {
	const create = (
		bodyParams: OperationInfo["bodyParams"],
		required: string[]
	): OperationInfo =>
		operation("post", "/accounts/{account_id}/tests", {
			pathParams: [param("account_id")],
			bodyParams,
			hasRequestBody: true,
			requestContentTypes: ["application/json"],
			requestBodyRequired: required,
		});
	const field = (
		name: string,
		path: string[],
		required: boolean,
		dflt?: string,
		optionalParentPath: string[] | null = null
	) =>
		bodyParam(name, "string", path, {
			required,
			default: dflt,
			optionalParentPath,
		});
	const createMethod = baseMethod("create", "test-create", {
		description: "Create a test resource",
	});
	const defaultFor = (op: OperationInfo, name: string) =>
		derive(createMethod, "test", op).args.find((a) => a.name === name)?.default;

	it("does not create an optional parent object", () => {
		const op = create(
			[
				field("format-type", ["format", "type"], true, undefined, ["format"]),
				field(
					"format-compression",
					["format", "compression"],
					false,
					"uncompressed",
					["format"]
				),
			],
			[]
		);
		const d = derive(createMethod, "test", op);
		expect(find(d.args, "format-compression").default).toBeUndefined();
		expect(d.optionalParentGroups).toEqual([
			{
				parentName: "format",
				groupSetFlags: ["format-type", "format-compression"],
				requiredFlags: ["format-type"],
			},
		]);
	});

	it("scopes requirements to the nearest optional object", () => {
		const op = create(
			[
				field(
					"rule-settings-add-headers",
					["rule_settings", "add_headers"],
					false,
					undefined,
					["rule_settings"]
				),
				field(
					"rule-settings-forward-enabled",
					["rule_settings", "forward", "enabled"],
					false,
					undefined,
					["rule_settings", "forward"]
				),
				field(
					"rule-settings-forward-worker-id",
					["rule_settings", "forward", "worker_id"],
					true,
					undefined,
					["rule_settings", "forward"]
				),
				field(
					"rule-settings-redirect-include-context",
					["rule_settings", "redirect", "include_context"],
					false,
					undefined,
					["rule_settings", "redirect"]
				),
				field(
					"rule-settings-redirect-target-uri",
					["rule_settings", "redirect", "target_uri"],
					true,
					undefined,
					["rule_settings", "redirect"]
				),
			],
			[]
		);
		const d = derive(createMethod, "test", op);
		expect(d.optionalParentGroups).toEqual([
			{
				parentName: "rule-settings-forward",
				groupSetFlags: [
					"rule-settings-forward-enabled",
					"rule-settings-forward-worker-id",
				],
				requiredFlags: ["rule-settings-forward-worker-id"],
			},
			{
				parentName: "rule-settings-redirect",
				groupSetFlags: [
					"rule-settings-redirect-include-context",
					"rule-settings-redirect-target-uri",
				],
				requiredFlags: ["rule-settings-redirect-target-uri"],
			},
		]);
	});

	it("retains a nested default when its parent is required", () => {
		const op = create(
			[field("settings-mode", ["settings", "mode"], false, "automatic")],
			["settings"]
		);
		expect(defaultFor(op, "settings-mode")).toBe("automatic");
	});

	it("retains a default on a top-level field", () => {
		const op = create(
			[field("strategy", ["strategy"], false, "automatic")],
			[]
		);
		expect(defaultFor(op, "strategy")).toBe("automatic");
	});

	it("rejects the top-level mode field, which resolves to a global", () => {
		const op = create([field("mode", ["mode"], false, "automatic")], []);
		expect(() => derive(createMethod, "test", op)).toThrow(
			"body field `mode` → --mode, which is a global cf option."
		);
	});
});

describe("enum body flag defaults (cloudflare/cf#1084)", () => {
	const createMethod = baseMethod("create", "test-create", {
		description: "Create a test resource",
	});
	const kindDefault = (choices: string[], dflt: string) => {
		const op = operation("post", "/accounts/{account_id}/tests", {
			pathParams: [param("account_id")],
			bodyParams: [
				bodyParam("kind", "string", ["kind"], {
					enumValues: choices,
					default: dflt,
				}),
			],
			hasRequestBody: true,
			requestContentTypes: ["application/json"],
		});
		const kind = find(derive(createMethod, "test", op).args, "kind");
		expect(kind.type).toBe("enum");
		expect(kind.choices).toEqual(choices);
		return kind.default;
	};

	it("drops an empty-string default that is not one of the choices", () => {
		// yargs checks defaults against choices, so "" would reject every call.
		expect(kindDefault(["edge"], "")).toBeUndefined();
	});

	it("drops any default that is not one of the choices", () => {
		expect(kindDefault(["off", "geo"], "dynamic_latency")).toBeUndefined();
	});

	it("keeps a default that is one of the choices", () => {
		expect(kindDefault(["off", "geo"], "geo")).toBe("geo");
	});
});
