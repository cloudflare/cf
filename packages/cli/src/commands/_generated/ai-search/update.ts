import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * update command
 * @generated from apis/overlays/ai-search.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	requestApi,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import {
	compactBody,
	parseBody,
	parseJsonMap,
	parseObjectArray,
	setNestedValue,
} from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { finiteNumber } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 ai-search update <instance-id>\n\nUpdates the configuration of an AI Search instance."
		)
		.positional("instance-id", {
			type: "string",
			description: "AI Search instance ID.",
			demandOption: true,
		})
		.option("namespace", {
			type: "string",
			description: "Namespace to use for this operation.",
			demandOption: true,
		})
		.option("ai-gateway-id", {
			type: "string",
			description: "The ai_gateway_id field",
		})
		.option("ai-search-model", {
			type: "string",
			description:
				"A Workers AI model ID or an AI Gateway model ID compatible with the OpenAI Chat Completions API. An empty string uses the configured or default model.",
		})
		.option("cache", {
			type: "boolean",
			description: "The cache field",
			defaultDescription: "true",
		})
		.option("cache-threshold", {
			type: "string",
			description: "The cache_threshold field",
			choices: [
				"super_strict_match",
				"close_enough",
				"flexible_friend",
				"anything_goes",
			],
			defaultDescription: '"close_enough"',
		})
		.option("cache-ttl", {
			type: "number",
			description:
				"Cache entry TTL in seconds. Allowed values: 600 (10min), 1800 (30min), 3600 (1h), 7200 (2h), 21600 (6h), 43200 (12h), 86400 (24h), 172800 (48h), 259200 (72h), 518400 (6d).",
			defaultDescription: "172800",
		})
		.coerce("cache-ttl", finiteNumber("--cache-ttl"))
		.option("chunk", {
			type: "boolean",
			description: "The chunk field",
			defaultDescription: "true",
		})
		.option("chunk-overlap", {
			type: "number",
			description: "The chunk_overlap field",
			defaultDescription: "10",
		})
		.coerce("chunk-overlap", finiteNumber("--chunk-overlap"))
		.option("chunk-size", {
			type: "number",
			description: "The chunk_size field",
		})
		.coerce("chunk-size", finiteNumber("--chunk-size"))
		.option("custom-metadata", {
			type: "string",
			description:
				'The custom_metadata field. Provide as a JSON array of objects. Shape: [{"data_type": "text" | "number" | "boolean" | ...more, "field_name": string}].',
		})
		.option("embedding-model", {
			type: "string",
			description: "The embedding_model field",
		})
		.option("fusion-method", {
			type: "string",
			description: "The fusion_method field",
			choices: ["max", "rrf"],
			defaultDescription: '"rrf"',
		})
		.option("index-method-keyword", {
			type: "boolean",
			description: "Enable keyword (BM25) storage backend.",
		})
		.option("index-method-vector", {
			type: "boolean",
			description: "Enable vector (embedding) storage backend.",
		})
		.option("indexing-options-file-summary", {
			type: "boolean",
			description:
				"Generates a per-file summary, topics, and keywords during indexing for text files and media transcripts of at least three chunks. The summary and keywords are stored as the item's context metadata (a context you set is kept), and the topics are added to chunk context headers where they fit. Best effort: a file whose summary fails is indexed without one. The model calls are billed to your account through the instance's AI Gateway. Changing this triggers a full re-index. Defaults to false.",
			defaultDescription: "false",
		})
		.option("indexing-options-keyword-tokenizer", {
			type: "string",
			description:
				"Tokenizer used for keyword search indexing. porter provides word-level tokenization with Porter stemming (good for natural language queries). trigram enables character-level substring matching (good for partial matches, code, identifiers). Changing this rebuilds the keyword index and triggers a full re-index. Defaults to porter on create; on update, omitting it keeps the current tokenizer.",
			choices: ["porter", "trigram"],
			defaultDescription: '"porter"',
		})
		.option("indexing-options-use-ocr", {
			type: "boolean",
			description:
				"Enables OCR ingestion for PDFs and images. Changing this triggers a full re-index. Defaults to false.",
			defaultDescription: "false",
		})
		.option("max-num-results", {
			type: "number",
			description: "The max_num_results field",
			defaultDescription: "10",
		})
		.coerce("max-num-results", finiteNumber("--max-num-results"))
		.option("metadata-created-from-aisearch-wizard", {
			type: "boolean",
			description: "The metadata.created_from_aisearch_wizard field",
		})
		.option("metadata-created-from-emdash-plugin-type", {
			type: "string",
			description: "The metadata.created_from_emdash_plugin.type field",
			choices: ["native", "rest"],
		})
		.option("metadata-created-from-emdash-plugin-version", {
			type: "string",
			description: "The metadata.created_from_emdash_plugin.version field",
		})
		.option("metadata-worker-domain", {
			type: "string",
			description: "The metadata.worker_domain field",
		})
		.option("paused", { type: "boolean", description: "The paused field" })
		.option("public-endpoint-params-authorized-hosts", {
			type: "string",
			array: true,
			description: "The public_endpoint_params.authorized_hosts field",
		})
		.option("public-endpoint-params-chat-completions-endpoint-disabled", {
			type: "boolean",
			description:
				"Disable chat completions endpoint for this public endpoint.",
			defaultDescription: "false",
		})
		.option("public-endpoint-params-custom-domains", {
			type: "string",
			array: true,
			description:
				"Custom domain hostnames that alias this public endpoint. GET and create responses return the current set; on update (PUT) this field is only echoed back when supplied in the request body, otherwise it is null (omit it to leave domains unchanged).",
		})
		.option("public-endpoint-params-default-domain-enabled", {
			type: "boolean",
			description:
				"When false, the instance is reachable only via a registered custom domain and the default <public_endpoint_id>.search.ai.cloudflare.com host returns 404. Requires at least one custom domain. Defaults to true. public_endpoint_params is replaced wholesale on update, so resend default_domain_enabled on every update to keep the default host off — omitting it resets to true.",
			defaultDescription: "true",
		})
		.option("public-endpoint-params-enabled", {
			type: "boolean",
			description: "The public_endpoint_params.enabled field",
			defaultDescription: "false",
		})
		.option("public-endpoint-params-mcp-description", {
			type: "string",
			description: "The public_endpoint_params.mcp.description field",
			defaultDescription: '"Finds exactly what you\'re looking for"',
		})
		.option("public-endpoint-params-mcp-disabled", {
			type: "boolean",
			description: "Disable MCP endpoint for this public endpoint.",
			defaultDescription: "false",
		})
		.option("public-endpoint-params-rate-limit-period-ms", {
			type: "number",
			description: "The public_endpoint_params.rate_limit.period_ms field",
		})
		.coerce(
			"public-endpoint-params-rate-limit-period-ms",
			finiteNumber("--public-endpoint-params-rate-limit-period-ms")
		)
		.option("public-endpoint-params-rate-limit-requests", {
			type: "number",
			description: "The public_endpoint_params.rate_limit.requests field",
		})
		.coerce(
			"public-endpoint-params-rate-limit-requests",
			finiteNumber("--public-endpoint-params-rate-limit-requests")
		)
		.option("public-endpoint-params-rate-limit-technique", {
			type: "string",
			description: "The public_endpoint_params.rate_limit.technique field",
			choices: ["fixed", "sliding"],
		})
		.option("public-endpoint-params-search-endpoint-disabled", {
			type: "boolean",
			description: "Disable search endpoint for this public endpoint.",
			defaultDescription: "false",
		})
		.option("reranking", {
			type: "boolean",
			description: "The reranking field",
			defaultDescription: "false",
		})
		.option("reranking-model", {
			type: "string",
			description: "The reranking_model field",
		})
		.option("retrieval-options-boost-by", {
			type: "string",
			description:
				'Metadata fields to boost search results by. Each entry specifies a metadata field and an optional direction. Direction defaults to \'asc\' for numeric/datetime fields and \'exists\' for text/boolean fields. Fields must match \'timestamp\' or a defined custom_metadata field. Provide as a JSON array of objects. Shape: [{"field": string, "direction"?: "asc" | "desc" | "exists" | ...more}]. ? marks optional keys.',
		})
		.option("retrieval-options-keyword-match-mode", {
			type: "string",
			description:
				"Controls which documents become candidates for BM25 scoring. 'and' restricts candidates to documents containing all query terms; 'or' includes any document containing at least one term and ranks results according to BM25 relevance. When omitted on an update, the existing stored value stays unchanged; when never set, search falls back to 'and'.",
			choices: ["and", "or"],
		})
		.option("rewrite-model", {
			type: "string",
			description:
				"A Workers AI model ID or an AI Gateway model ID compatible with the OpenAI Chat Completions API. An empty string uses the configured or default model.",
		})
		.option("rewrite-query", {
			type: "boolean",
			description: "The rewrite_query field",
			defaultDescription: "false",
		})
		.option("score-threshold", {
			type: "number",
			description:
				"Minimum similarity score a chunk must reach to be returned. Defaults to 0.4.",
		})
		.coerce("score-threshold", finiteNumber("--score-threshold"))
		.option("search-for-agents-hostname", {
			type: "string",
			description: "Canonical DNS hostname served by Search for Agents.",
		})
		.option("search-for-agents-zone-id", {
			type: "string",
			description: "Zone ID of the hostname.",
		})
		.option("search-for-agents-zone-name", {
			type: "string",
			description: "Name of the zone that owns the hostname.",
		})
		.option("source", {
			type: "string",
			description: "R2 bucket name or HTTP(S) root website URL to index.",
		})
		.option("source-params-d1-query", {
			type: "string",
			description:
				"Read-only SELECT query run against the D1 database. It must return an `id` column that uniquely identifies each row. Columns named `title` and `content` set the document title and body, and up to 5 `meta_*` columns become filterable custom metadata; any other column is indexed as a labelled field. Every sync reads the full result, up to 100,000 rows, with the instance's token, and those reads count against your D1 usage. Leading and trailing whitespace is trimmed before the query is stored. Omit to keep the stored query.",
		})
		.option("source-params-d1-template", {
			type: "string",
			description:
				"How each row is rendered into the indexed document: labelled renders the title, the labelled fields, then the content; content_only renders the title and content (labelled fields only when there is no content); key_value renders every column as name: value; json renders every column as a JSON object. Omit to keep the stored template.",
			choices: ["labelled", "content_only", "key_value", "json"],
		})
		.option("source-params-exclude-items", {
			type: "string",
			array: true,
			description:
				"List of path patterns to exclude. Uses micromatch glob syntax: * matches within a path segment, ** matches across path segments (e.g., /admin/** matches /admin/users and /admin/settings/advanced). Most accounts have a limit of 10 rules; contact support to raise it.",
		})
		.option("source-params-include-items", {
			type: "string",
			array: true,
			description:
				"List of path patterns to include. Uses micromatch glob syntax: * matches within a path segment, ** matches across path segments (e.g., /blog/** matches /blog/post and /blog/2024/post). Most accounts have a limit of 10 rules; contact support to raise it.",
		})
		.option("source-params-prefix", {
			type: "string",
			description: "The source_params.prefix field",
		})
		.option("source-params-r2-jurisdiction", {
			type: "string",
			description: "The source_params.r2_jurisdiction field",
			defaultDescription: '"default"',
		})
		.option("source-params-web-crawler-discover-options-depth", {
			type: "number",
			description: "Maximum link-follow depth from the seed URL.",
			defaultDescription: "5",
		})
		.coerce(
			"source-params-web-crawler-discover-options-depth",
			finiteNumber("--source-params-web-crawler-discover-options-depth")
		)
		.option(
			"source-params-web-crawler-discover-options-include-external-links",
			{
				type: "boolean",
				description:
					"Follow links that point outside the source domain. Must stay `false` because discover crawls only cover the zone you own.",
				defaultDescription: "false",
			}
		)
		.option("source-params-web-crawler-discover-options-include-subdomains", {
			type: "boolean",
			description: "Follow links to subdomains of the source host.",
			defaultDescription: "false",
		})
		.option("source-params-web-crawler-discover-options-limit", {
			type: "number",
			description: "Maximum number of pages to crawl (1-100000).",
			defaultDescription: "100000",
		})
		.coerce(
			"source-params-web-crawler-discover-options-limit",
			finiteNumber("--source-params-web-crawler-discover-options-limit")
		)
		.option("source-params-web-crawler-discover-options-max-age", {
			type: "number",
			description: "Maximum content age in seconds to accept (0–604800).",
			defaultDescription: "86400",
		})
		.coerce(
			"source-params-web-crawler-discover-options-max-age",
			finiteNumber("--source-params-web-crawler-discover-options-max-age")
		)
		.option("source-params-web-crawler-discover-options-source", {
			type: "string",
			description:
				"Where the crawler looks for URLs: 'sitemaps' reads sitemap XML only, 'links' follows page links only, 'all' does both.",
			choices: ["all", "sitemaps", "links"],
			defaultDescription: '"all"',
		})
		.option(
			"source-params-web-crawler-parse-options-browser-rendering-wait-until",
			{
				type: "string",
				description:
					"Page load event Browser Rendering waits for before capturing content. New web-crawler instances created with `parse_options` default to `networkidle0` when this is omitted. When unset, per-page rendering uses `networkidle2` and discover-mode `/crawl` uses Browser Rendering's default. An update that omits `source_params` keeps the stored value, while one that replaces `source_params` without it clears it. Use `load` or `domcontentloaded` for pages that keep network connections open and never reach network idle. Ignored when `use_browser_rendering` is false.",
				choices: ["load", "domcontentloaded", "networkidle0", "networkidle2"],
			}
		)
		.option("source-params-web-crawler-parse-options-content-selector", {
			type: "string",
			description:
				'List of path-to-selector mappings for extracting specific content from crawled pages. Each entry pairs a URL glob pattern with a CSS selector. The first matching path wins. The crawler stores and indexes only the matched HTML fragment. Omit the field to disable content selection; the API rejects empty arrays. Provide as a JSON array of objects. Shape: [{"path": string, "selector": string}].',
		})
		.option("source-params-web-crawler-parse-options-include-headers", {
			type: "string",
			description:
				'Up to 5 custom HTTP headers sent with each crawl request. Names must use RFC-7230 token characters, excluding spaces, colons, and control characters. Values must use HTAB and printable ASCII only, excluding CR and LF. Provide as a JSON object. Shape: {"<key>": string}.',
		})
		.option("source-params-web-crawler-parse-options-include-images", {
			type: "boolean",
			description:
				"The source_params.web_crawler.parse_options.include_images field",
			defaultDescription: "false",
		})
		.option("source-params-web-crawler-parse-options-specific-sitemaps", {
			type: "string",
			array: true,
			description:
				"List of specific sitemap URLs to use for crawling. Only valid when parse_type is 'sitemap'.",
		})
		.option("source-params-web-crawler-parse-options-use-browser-rendering", {
			type: "boolean",
			description:
				"The source_params.web_crawler.parse_options.use_browser_rendering field",
			defaultDescription: "true",
		})
		.option("source-params-web-crawler-parse-type", {
			type: "string",
			description:
				"How the crawler finds URLs. 'sitemap' reads XML sitemaps; 'discover' follows links recursively and requires the source to belong to a Verified zone on this account.",
			choices: ["sitemap", "discover"],
			defaultDescription: '"sitemap"',
		})
		.option("summarization", {
			type: "boolean",
			description:
				"Deprecated and ignored during indexing and search; changing it still re-indexes existing files on the next sync. Use indexing_options.file_summary instead.",
			deprecated: true,
			defaultDescription: "false",
		})
		.option("summarization-model", {
			type: "string",
			description:
				"Deprecated and ignored during indexing and search; changing it still re-indexes existing files on the next sync. Use indexing_options.file_summary instead.",
			deprecated: true,
		})
		.option("sync-interval", {
			type: "number",
			description:
				"Interval between automatic syncs, in seconds. Allowed values: 900 (15min), 1800 (30min), 3600 (1h), 7200 (2h), 14400 (4h), 21600 (6h), 43200 (12h), 86400 (24h). Defaults to 86400 (24h).",
		})
		.coerce("sync-interval", finiteNumber("--sync-interval"))
		.option("system-prompt-ai-search", {
			type: "string",
			description: "The system_prompt_ai_search field",
		})
		.option("system-prompt-index-summarization", {
			type: "string",
			description:
				"Deprecated and has no effect. Use indexing_options.file_summary instead.",
			deprecated: true,
		})
		.option("system-prompt-rewrite-query", {
			type: "string",
			description: "The system_prompt_rewrite_query field",
		})
		.option("token-id", { type: "string", description: "The token_id field" })
		.option("dry-run", {
			type: "boolean",
			description: "Validate and show what would happen without executing",
			default: false,
		})
		.option("body", {
			type: "string",
			description: "Raw JSON request body (bypasses individual flags)",
		})
		.check((argv) => {
			const groupSet = ["index-method-keyword", "index-method-vector"].some(
				(k) => argv[k] !== undefined
			);
			if (!argv.body && groupSet) {
				const missing = ["index-method-keyword", "index-method-vector"].filter(
					(k) => argv[k] === undefined
				);
				if (missing.length > 0) {
					throw new Error(
						`${missing.map((m) => "--" + m).join(", ")} ${missing.length === 1 ? "is" : "are"} required when any --index-method-* flag is set`
					);
				}
			}
			return true;
		})
		.check((argv) => {
			const groupSet = [
				"metadata-created-from-emdash-plugin-type",
				"metadata-created-from-emdash-plugin-version",
			].some((k) => argv[k] !== undefined);
			if (!argv.body && groupSet) {
				const missing = [
					"metadata-created-from-emdash-plugin-type",
					"metadata-created-from-emdash-plugin-version",
				].filter((k) => argv[k] === undefined);
				if (missing.length > 0) {
					throw new Error(
						`${missing.map((m) => "--" + m).join(", ")} ${missing.length === 1 ? "is" : "are"} required when any --metadata-created-from-emdash-plugin-* flag is set`
					);
				}
			}
			return true;
		})
		.check((argv) => {
			const groupSet = [
				"search-for-agents-hostname",
				"search-for-agents-zone-id",
				"search-for-agents-zone-name",
			].some((k) => argv[k] !== undefined);
			if (!argv.body && groupSet) {
				const missing = [
					"search-for-agents-hostname",
					"search-for-agents-zone-id",
					"search-for-agents-zone-name",
				].filter((k) => argv[k] === undefined);
				if (missing.length > 0) {
					throw new Error(
						`${missing.map((m) => "--" + m).join(", ")} ${missing.length === 1 ? "is" : "are"} required when any --search-for-agents-* flag is set`
					);
				}
			}
			return true;
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "update <instance-id>",
	describe: "Update an AI Search instance.",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "ai-search update",
				classification: {
					safeFlags: [
						"cache",
						"cache-threshold",
						"chunk",
						"fusion-method",
						"index-method-keyword",
						"index-method-vector",
						"indexing-options-file-summary",
						"indexing-options-keyword-tokenizer",
						"indexing-options-use-ocr",
						"metadata-created-from-aisearch-wizard",
						"metadata-created-from-emdash-plugin-type",
						"paused",
						"public-endpoint-params-chat-completions-endpoint-disabled",
						"public-endpoint-params-default-domain-enabled",
						"public-endpoint-params-enabled",
						"public-endpoint-params-mcp-disabled",
						"public-endpoint-params-rate-limit-technique",
						"public-endpoint-params-search-endpoint-disabled",
						"reranking",
						"retrieval-options-keyword-match-mode",
						"rewrite-query",
						"source-params-d1-template",
						"source-params-web-crawler-discover-options-include-external-links",
						"source-params-web-crawler-discover-options-include-subdomains",
						"source-params-web-crawler-discover-options-source",
						"source-params-web-crawler-parse-options-browser-rendering-wait-until",
						"source-params-web-crawler-parse-options-include-images",
						"source-params-web-crawler-parse-options-use-browser-rendering",
						"source-params-web-crawler-parse-type",
						"summarization",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf ai-search update",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "PUT",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/ai-search/namespaces/${argv["namespace"] == null ? "<namespace>" : encodeURIComponent(String(argv["namespace"]))}/instances/${argv["instance-id"] == null ? "<instance-id>" : encodeURIComponent(String(argv["instance-id"]))}`,
						pathParams: {
							namespace: String(argv["namespace"] ?? ""),
							"instance-id": String(argv["instance-id"] ?? ""),
						},
						bodyKind: "json",
						body:
							argv.body !== undefined
								? parseBody(argv.body)
								: compactBody(
										{
											ai_gateway_id: argv["ai-gateway-id"],
											ai_search_model: argv["ai-search-model"],
											cache: argv["cache"],
											cache_threshold: argv["cache-threshold"],
											cache_ttl: argv["cache-ttl"],
											chunk: argv["chunk"],
											chunk_overlap: argv["chunk-overlap"],
											chunk_size: argv["chunk-size"],
											custom_metadata: parseObjectArray(
												argv["custom-metadata"],
												"custom-metadata"
											),
											embedding_model: argv["embedding-model"],
											fusion_method: argv["fusion-method"],
											index_method: {
												keyword: argv["index-method-keyword"],
												vector: argv["index-method-vector"],
											},
											indexing_options: {
												file_summary: argv["indexing-options-file-summary"],
												keyword_tokenizer:
													argv["indexing-options-keyword-tokenizer"],
												use_ocr: argv["indexing-options-use-ocr"],
											},
											max_num_results: argv["max-num-results"],
											metadata: {
												created_from_aisearch_wizard:
													argv["metadata-created-from-aisearch-wizard"],
												created_from_emdash_plugin: {
													type: argv[
														"metadata-created-from-emdash-plugin-type"
													],
													version:
														argv["metadata-created-from-emdash-plugin-version"],
												},
												worker_domain: argv["metadata-worker-domain"],
											},
											paused: argv["paused"],
											public_endpoint_params: {
												authorized_hosts:
													argv["public-endpoint-params-authorized-hosts"],
												chat_completions_endpoint: {
													disabled:
														argv[
															"public-endpoint-params-chat-completions-endpoint-disabled"
														],
												},
												custom_domains:
													argv["public-endpoint-params-custom-domains"],
												default_domain_enabled:
													argv["public-endpoint-params-default-domain-enabled"],
												enabled: argv["public-endpoint-params-enabled"],
												mcp: {
													description:
														argv["public-endpoint-params-mcp-description"],
													disabled: argv["public-endpoint-params-mcp-disabled"],
												},
												rate_limit: {
													period_ms:
														argv["public-endpoint-params-rate-limit-period-ms"],
													requests:
														argv["public-endpoint-params-rate-limit-requests"],
													technique:
														argv["public-endpoint-params-rate-limit-technique"],
												},
												search_endpoint: {
													disabled:
														argv[
															"public-endpoint-params-search-endpoint-disabled"
														],
												},
											},
											reranking: argv["reranking"],
											reranking_model: argv["reranking-model"],
											retrieval_options: {
												boost_by: parseObjectArray(
													argv["retrieval-options-boost-by"],
													"retrieval-options-boost-by"
												),
												keyword_match_mode:
													argv["retrieval-options-keyword-match-mode"],
											},
											rewrite_model: argv["rewrite-model"],
											rewrite_query: argv["rewrite-query"],
											score_threshold: argv["score-threshold"],
											search_for_agents: {
												hostname: argv["search-for-agents-hostname"],
												zone_id: argv["search-for-agents-zone-id"],
												zone_name: argv["search-for-agents-zone-name"],
											},
											source: argv["source"],
											source_params: {
												d1: {
													query: argv["source-params-d1-query"],
													template: argv["source-params-d1-template"],
												},
												exclude_items: argv["source-params-exclude-items"],
												include_items: argv["source-params-include-items"],
												prefix: argv["source-params-prefix"],
												r2_jurisdiction: argv["source-params-r2-jurisdiction"],
												web_crawler: {
													discover_options: {
														depth:
															argv[
																"source-params-web-crawler-discover-options-depth"
															],
														include_external_links:
															argv[
																"source-params-web-crawler-discover-options-include-external-links"
															],
														include_subdomains:
															argv[
																"source-params-web-crawler-discover-options-include-subdomains"
															],
														limit:
															argv[
																"source-params-web-crawler-discover-options-limit"
															],
														max_age:
															argv[
																"source-params-web-crawler-discover-options-max-age"
															],
														source:
															argv[
																"source-params-web-crawler-discover-options-source"
															],
													},
													parse_options: {
														browser_rendering_wait_until:
															argv[
																"source-params-web-crawler-parse-options-browser-rendering-wait-until"
															],
														content_selector: parseObjectArray(
															argv[
																"source-params-web-crawler-parse-options-content-selector"
															],
															"source-params-web-crawler-parse-options-content-selector"
														),
														include_headers: parseJsonMap(
															argv[
																"source-params-web-crawler-parse-options-include-headers"
															],
															"source-params-web-crawler-parse-options-include-headers"
														),
														include_images:
															argv[
																"source-params-web-crawler-parse-options-include-images"
															],
														specific_sitemaps:
															argv[
																"source-params-web-crawler-parse-options-specific-sitemaps"
															],
														use_browser_rendering:
															argv[
																"source-params-web-crawler-parse-options-use-browser-rendering"
															],
													},
													parse_type:
														argv["source-params-web-crawler-parse-type"],
												},
											},
											summarization: argv["summarization"],
											summarization_model: argv["summarization-model"],
											sync_interval: argv["sync-interval"],
											system_prompt_ai_search: argv["system-prompt-ai-search"],
											system_prompt_index_summarization:
												argv["system-prompt-index-summarization"],
											system_prompt_rewrite_query:
												argv["system-prompt-rewrite-query"],
											token_id: argv["token-id"],
										},
										[
											[
												"source_params",
												"web_crawler",
												"parse_options",
												"include_headers",
											],
										]
									),
					});
					return;
				}
				const parsedBody =
					argv.body !== undefined ? parseBody(argv.body) : undefined;
				const client = await createCommandClient(argv);
				const accountId = argv.local ? LOCAL_ACCOUNT_ID : await getAccountId();
				argv.accountId = accountId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					const result = await withProgress(`Updating`, async () =>
						requestApi<unknown>(
							client,
							"PUT",
							`/accounts/${accountId}/ai-search/namespaces/${encodeURIComponent(String(argv["namespace"]))}/instances/${encodeURIComponent(String(argv["instance-id"]))}`,
							{ body: bodyData }
						)
					);
					formatOutput(result, { successLabel: `Updated` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData: Record<string, unknown> = {};
				if (argv["ai-gateway-id"] !== undefined)
					setNestedValue(bodyData, ["ai_gateway_id"], argv["ai-gateway-id"]);
				if (argv["ai-search-model"] !== undefined)
					setNestedValue(
						bodyData,
						["ai_search_model"],
						argv["ai-search-model"]
					);
				if (argv["cache"] !== undefined)
					setNestedValue(bodyData, ["cache"], argv["cache"]);
				if (argv["cache-threshold"] !== undefined)
					setNestedValue(
						bodyData,
						["cache_threshold"],
						argv["cache-threshold"]
					);
				if (argv["cache-ttl"] !== undefined)
					setNestedValue(bodyData, ["cache_ttl"], argv["cache-ttl"]);
				if (argv["chunk"] !== undefined)
					setNestedValue(bodyData, ["chunk"], argv["chunk"]);
				if (argv["chunk-overlap"] !== undefined)
					setNestedValue(bodyData, ["chunk_overlap"], argv["chunk-overlap"]);
				if (argv["chunk-size"] !== undefined)
					setNestedValue(bodyData, ["chunk_size"], argv["chunk-size"]);
				if (argv["custom-metadata"] !== undefined)
					setNestedValue(
						bodyData,
						["custom_metadata"],
						parseObjectArray(argv["custom-metadata"], "custom-metadata")
					);
				if (argv["embedding-model"] !== undefined)
					setNestedValue(
						bodyData,
						["embedding_model"],
						argv["embedding-model"]
					);
				if (argv["fusion-method"] !== undefined)
					setNestedValue(bodyData, ["fusion_method"], argv["fusion-method"]);
				if (argv["index-method-keyword"] !== undefined)
					setNestedValue(
						bodyData,
						["index_method", "keyword"],
						argv["index-method-keyword"]
					);
				if (argv["index-method-vector"] !== undefined)
					setNestedValue(
						bodyData,
						["index_method", "vector"],
						argv["index-method-vector"]
					);
				if (argv["indexing-options-file-summary"] !== undefined)
					setNestedValue(
						bodyData,
						["indexing_options", "file_summary"],
						argv["indexing-options-file-summary"]
					);
				if (argv["indexing-options-keyword-tokenizer"] !== undefined)
					setNestedValue(
						bodyData,
						["indexing_options", "keyword_tokenizer"],
						argv["indexing-options-keyword-tokenizer"]
					);
				if (argv["indexing-options-use-ocr"] !== undefined)
					setNestedValue(
						bodyData,
						["indexing_options", "use_ocr"],
						argv["indexing-options-use-ocr"]
					);
				if (argv["max-num-results"] !== undefined)
					setNestedValue(
						bodyData,
						["max_num_results"],
						argv["max-num-results"]
					);
				if (argv["metadata-created-from-aisearch-wizard"] !== undefined)
					setNestedValue(
						bodyData,
						["metadata", "created_from_aisearch_wizard"],
						argv["metadata-created-from-aisearch-wizard"]
					);
				if (argv["metadata-created-from-emdash-plugin-type"] !== undefined)
					setNestedValue(
						bodyData,
						["metadata", "created_from_emdash_plugin", "type"],
						argv["metadata-created-from-emdash-plugin-type"]
					);
				if (argv["metadata-created-from-emdash-plugin-version"] !== undefined)
					setNestedValue(
						bodyData,
						["metadata", "created_from_emdash_plugin", "version"],
						argv["metadata-created-from-emdash-plugin-version"]
					);
				if (argv["metadata-worker-domain"] !== undefined)
					setNestedValue(
						bodyData,
						["metadata", "worker_domain"],
						argv["metadata-worker-domain"]
					);
				if (argv["paused"] !== undefined)
					setNestedValue(bodyData, ["paused"], argv["paused"]);
				if (argv["public-endpoint-params-authorized-hosts"] !== undefined)
					setNestedValue(
						bodyData,
						["public_endpoint_params", "authorized_hosts"],
						argv["public-endpoint-params-authorized-hosts"]
					);
				if (
					argv["public-endpoint-params-chat-completions-endpoint-disabled"] !==
					undefined
				)
					setNestedValue(
						bodyData,
						["public_endpoint_params", "chat_completions_endpoint", "disabled"],
						argv["public-endpoint-params-chat-completions-endpoint-disabled"]
					);
				if (argv["public-endpoint-params-custom-domains"] !== undefined)
					setNestedValue(
						bodyData,
						["public_endpoint_params", "custom_domains"],
						argv["public-endpoint-params-custom-domains"]
					);
				if (argv["public-endpoint-params-default-domain-enabled"] !== undefined)
					setNestedValue(
						bodyData,
						["public_endpoint_params", "default_domain_enabled"],
						argv["public-endpoint-params-default-domain-enabled"]
					);
				if (argv["public-endpoint-params-enabled"] !== undefined)
					setNestedValue(
						bodyData,
						["public_endpoint_params", "enabled"],
						argv["public-endpoint-params-enabled"]
					);
				if (argv["public-endpoint-params-mcp-description"] !== undefined)
					setNestedValue(
						bodyData,
						["public_endpoint_params", "mcp", "description"],
						argv["public-endpoint-params-mcp-description"]
					);
				if (argv["public-endpoint-params-mcp-disabled"] !== undefined)
					setNestedValue(
						bodyData,
						["public_endpoint_params", "mcp", "disabled"],
						argv["public-endpoint-params-mcp-disabled"]
					);
				if (argv["public-endpoint-params-rate-limit-period-ms"] !== undefined)
					setNestedValue(
						bodyData,
						["public_endpoint_params", "rate_limit", "period_ms"],
						argv["public-endpoint-params-rate-limit-period-ms"]
					);
				if (argv["public-endpoint-params-rate-limit-requests"] !== undefined)
					setNestedValue(
						bodyData,
						["public_endpoint_params", "rate_limit", "requests"],
						argv["public-endpoint-params-rate-limit-requests"]
					);
				if (argv["public-endpoint-params-rate-limit-technique"] !== undefined)
					setNestedValue(
						bodyData,
						["public_endpoint_params", "rate_limit", "technique"],
						argv["public-endpoint-params-rate-limit-technique"]
					);
				if (
					argv["public-endpoint-params-search-endpoint-disabled"] !== undefined
				)
					setNestedValue(
						bodyData,
						["public_endpoint_params", "search_endpoint", "disabled"],
						argv["public-endpoint-params-search-endpoint-disabled"]
					);
				if (argv["reranking"] !== undefined)
					setNestedValue(bodyData, ["reranking"], argv["reranking"]);
				if (argv["reranking-model"] !== undefined)
					setNestedValue(
						bodyData,
						["reranking_model"],
						argv["reranking-model"]
					);
				if (argv["retrieval-options-boost-by"] !== undefined)
					setNestedValue(
						bodyData,
						["retrieval_options", "boost_by"],
						parseObjectArray(
							argv["retrieval-options-boost-by"],
							"retrieval-options-boost-by"
						)
					);
				if (argv["retrieval-options-keyword-match-mode"] !== undefined)
					setNestedValue(
						bodyData,
						["retrieval_options", "keyword_match_mode"],
						argv["retrieval-options-keyword-match-mode"]
					);
				if (argv["rewrite-model"] !== undefined)
					setNestedValue(bodyData, ["rewrite_model"], argv["rewrite-model"]);
				if (argv["rewrite-query"] !== undefined)
					setNestedValue(bodyData, ["rewrite_query"], argv["rewrite-query"]);
				if (argv["score-threshold"] !== undefined)
					setNestedValue(
						bodyData,
						["score_threshold"],
						argv["score-threshold"]
					);
				if (argv["search-for-agents-hostname"] !== undefined)
					setNestedValue(
						bodyData,
						["search_for_agents", "hostname"],
						argv["search-for-agents-hostname"]
					);
				if (argv["search-for-agents-zone-id"] !== undefined)
					setNestedValue(
						bodyData,
						["search_for_agents", "zone_id"],
						argv["search-for-agents-zone-id"]
					);
				if (argv["search-for-agents-zone-name"] !== undefined)
					setNestedValue(
						bodyData,
						["search_for_agents", "zone_name"],
						argv["search-for-agents-zone-name"]
					);
				if (argv["source"] !== undefined)
					setNestedValue(bodyData, ["source"], argv["source"]);
				if (argv["source-params-d1-query"] !== undefined)
					setNestedValue(
						bodyData,
						["source_params", "d1", "query"],
						argv["source-params-d1-query"]
					);
				if (argv["source-params-d1-template"] !== undefined)
					setNestedValue(
						bodyData,
						["source_params", "d1", "template"],
						argv["source-params-d1-template"]
					);
				if (argv["source-params-exclude-items"] !== undefined)
					setNestedValue(
						bodyData,
						["source_params", "exclude_items"],
						argv["source-params-exclude-items"]
					);
				if (argv["source-params-include-items"] !== undefined)
					setNestedValue(
						bodyData,
						["source_params", "include_items"],
						argv["source-params-include-items"]
					);
				if (argv["source-params-prefix"] !== undefined)
					setNestedValue(
						bodyData,
						["source_params", "prefix"],
						argv["source-params-prefix"]
					);
				if (argv["source-params-r2-jurisdiction"] !== undefined)
					setNestedValue(
						bodyData,
						["source_params", "r2_jurisdiction"],
						argv["source-params-r2-jurisdiction"]
					);
				if (
					argv["source-params-web-crawler-discover-options-depth"] !== undefined
				)
					setNestedValue(
						bodyData,
						["source_params", "web_crawler", "discover_options", "depth"],
						argv["source-params-web-crawler-discover-options-depth"]
					);
				if (
					argv[
						"source-params-web-crawler-discover-options-include-external-links"
					] !== undefined
				)
					setNestedValue(
						bodyData,
						[
							"source_params",
							"web_crawler",
							"discover_options",
							"include_external_links",
						],
						argv[
							"source-params-web-crawler-discover-options-include-external-links"
						]
					);
				if (
					argv[
						"source-params-web-crawler-discover-options-include-subdomains"
					] !== undefined
				)
					setNestedValue(
						bodyData,
						[
							"source_params",
							"web_crawler",
							"discover_options",
							"include_subdomains",
						],
						argv[
							"source-params-web-crawler-discover-options-include-subdomains"
						]
					);
				if (
					argv["source-params-web-crawler-discover-options-limit"] !== undefined
				)
					setNestedValue(
						bodyData,
						["source_params", "web_crawler", "discover_options", "limit"],
						argv["source-params-web-crawler-discover-options-limit"]
					);
				if (
					argv["source-params-web-crawler-discover-options-max-age"] !==
					undefined
				)
					setNestedValue(
						bodyData,
						["source_params", "web_crawler", "discover_options", "max_age"],
						argv["source-params-web-crawler-discover-options-max-age"]
					);
				if (
					argv["source-params-web-crawler-discover-options-source"] !==
					undefined
				)
					setNestedValue(
						bodyData,
						["source_params", "web_crawler", "discover_options", "source"],
						argv["source-params-web-crawler-discover-options-source"]
					);
				if (
					argv[
						"source-params-web-crawler-parse-options-browser-rendering-wait-until"
					] !== undefined
				)
					setNestedValue(
						bodyData,
						[
							"source_params",
							"web_crawler",
							"parse_options",
							"browser_rendering_wait_until",
						],
						argv[
							"source-params-web-crawler-parse-options-browser-rendering-wait-until"
						]
					);
				if (
					argv["source-params-web-crawler-parse-options-content-selector"] !==
					undefined
				)
					setNestedValue(
						bodyData,
						[
							"source_params",
							"web_crawler",
							"parse_options",
							"content_selector",
						],
						parseObjectArray(
							argv["source-params-web-crawler-parse-options-content-selector"],
							"source-params-web-crawler-parse-options-content-selector"
						)
					);
				if (
					argv["source-params-web-crawler-parse-options-include-headers"] !==
					undefined
				)
					setNestedValue(
						bodyData,
						[
							"source_params",
							"web_crawler",
							"parse_options",
							"include_headers",
						],
						parseJsonMap(
							argv["source-params-web-crawler-parse-options-include-headers"],
							"source-params-web-crawler-parse-options-include-headers"
						)
					);
				if (
					argv["source-params-web-crawler-parse-options-include-images"] !==
					undefined
				)
					setNestedValue(
						bodyData,
						["source_params", "web_crawler", "parse_options", "include_images"],
						argv["source-params-web-crawler-parse-options-include-images"]
					);
				if (
					argv["source-params-web-crawler-parse-options-specific-sitemaps"] !==
					undefined
				)
					setNestedValue(
						bodyData,
						[
							"source_params",
							"web_crawler",
							"parse_options",
							"specific_sitemaps",
						],
						argv["source-params-web-crawler-parse-options-specific-sitemaps"]
					);
				if (
					argv[
						"source-params-web-crawler-parse-options-use-browser-rendering"
					] !== undefined
				)
					setNestedValue(
						bodyData,
						[
							"source_params",
							"web_crawler",
							"parse_options",
							"use_browser_rendering",
						],
						argv[
							"source-params-web-crawler-parse-options-use-browser-rendering"
						]
					);
				if (argv["source-params-web-crawler-parse-type"] !== undefined)
					setNestedValue(
						bodyData,
						["source_params", "web_crawler", "parse_type"],
						argv["source-params-web-crawler-parse-type"]
					);
				if (argv["summarization"] !== undefined)
					setNestedValue(bodyData, ["summarization"], argv["summarization"]);
				if (argv["summarization-model"] !== undefined)
					setNestedValue(
						bodyData,
						["summarization_model"],
						argv["summarization-model"]
					);
				if (argv["sync-interval"] !== undefined)
					setNestedValue(bodyData, ["sync_interval"], argv["sync-interval"]);
				if (argv["system-prompt-ai-search"] !== undefined)
					setNestedValue(
						bodyData,
						["system_prompt_ai_search"],
						argv["system-prompt-ai-search"]
					);
				if (argv["system-prompt-index-summarization"] !== undefined)
					setNestedValue(
						bodyData,
						["system_prompt_index_summarization"],
						argv["system-prompt-index-summarization"]
					);
				if (argv["system-prompt-rewrite-query"] !== undefined)
					setNestedValue(
						bodyData,
						["system_prompt_rewrite_query"],
						argv["system-prompt-rewrite-query"]
					);
				if (argv["token-id"] !== undefined)
					setNestedValue(bodyData, ["token_id"], argv["token-id"]);
				const result = await withProgress(`Updating`, async () =>
					requestApi<unknown>(
						client,
						"PUT",
						`/accounts/${accountId}/ai-search/namespaces/${encodeURIComponent(String(argv["namespace"]))}/instances/${encodeURIComponent(String(argv["instance-id"]))}`,
						{ body: bodyData }
					)
				);
				formatOutput(result, { successLabel: `Updated` });
			}
		),
};

export default command;
