import operation from "../_operations/ai-search/create.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * create command
 * @generated from apis/overlays/ai-search.ts
 */
import type { Argv, CommandModule } from "yargs";
import {
	createCommandClient,
	getAccountId,
	resolveAccountIdSilent,
} from "#lib/auth.js";
import {
	compactBody,
	mergeBodyPositionals,
	parseBody,
	parseJsonMap,
	parseObjectArray,
} from "#lib/body-parser.js";
import { formatDryRun } from "#lib/dry-run.js";
import { resolveFileToken } from "#lib/input-validation.js";
import { LOCAL_ACCOUNT_ID } from "#lib/local.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return yargs
		.usage(
			"$0 ai-search create <id>\n\nCreate a new AI Search instance with the given configuration. If type is omitted or null, a non-blank HTTP(S) source infers web-crawler and any other source infers r2; r2 sources must name an existing bucket. A missing or blank source without a type creates a managed upload-only instance."
		)
		.positional("id", {
			type: "string",
			description: "Unique ID for the new AI Search instance.",
			demandOption: true,
		})
		.option("namespace", {
			type: "string",
			description: "Namespace to use for this operation.",
			default: "default",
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
			default: true,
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
			default: "close_enough",
		})
		.coerce("cache-threshold", (value) =>
			resolveFileToken(value, "cache-threshold", "text")
		)
		.option("cache-ttl", {
			type: "number",
			description:
				"Cache entry TTL in seconds. Allowed values: 600 (10min), 1800 (30min), 3600 (1h), 7200 (2h), 21600 (6h), 43200 (12h), 86400 (24h), 172800 (48h), 259200 (72h), 518400 (6d).",
			default: 172800,
		})
		.option("chunk", {
			type: "boolean",
			description: "The chunk field",
			default: true,
		})
		.option("chunk-overlap", {
			type: "number",
			description: "The chunk_overlap field",
			default: 10,
		})
		.option("chunk-size", {
			type: "number",
			description: "The chunk_size field",
		})
		.option("custom-metadata", {
			type: "string",
			description:
				'The custom_metadata field. Provide as a JSON array of objects or @path/to/file.json. Shape: [{"data_type": "text" | "number" | "boolean" | ...more, "field_name": string}].',
		})
		.option("embedding-model", {
			type: "string",
			description: "The embedding_model field",
		})
		.option("fusion-method", {
			type: "string",
			description: "The fusion_method field",
			choices: ["max", "rrf"],
			default: "rrf",
		})
		.coerce("fusion-method", (value) =>
			resolveFileToken(value, "fusion-method", "text")
		)
		.option("hybrid-search-enabled", {
			type: "boolean",
			description:
				"Deprecated — use index_method instead. Defaults to true for new instances; set false to create a vector-only instance.",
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
		})
		.option("indexing-options-keyword-tokenizer", {
			type: "string",
			description:
				"Tokenizer used for keyword search indexing. porter provides word-level tokenization with Porter stemming (good for natural language queries). trigram enables character-level substring matching (good for partial matches, code, identifiers). Changing this rebuilds the keyword index and triggers a full re-index. Defaults to porter on create; on update, omitting it keeps the current tokenizer.",
			choices: ["porter", "trigram"],
		})
		.coerce("indexing-options-keyword-tokenizer", (value) =>
			resolveFileToken(value, "indexing-options-keyword-tokenizer", "text")
		)
		.option("indexing-options-use-ocr", {
			type: "boolean",
			description:
				"Enables OCR ingestion for PDFs and images. Changing this triggers a full re-index. Defaults to false.",
		})
		.option("max-num-results", {
			type: "number",
			description: "The max_num_results field",
			default: 10,
		})
		.option("metadata-created-from-aisearch-wizard", {
			type: "boolean",
			description: "The metadata.created_from_aisearch_wizard field",
		})
		.option("metadata-created-from-emdash-plugin-type", {
			type: "string",
			description: "The metadata.created_from_emdash_plugin.type field",
			choices: ["native", "rest"],
		})
		.coerce("metadata-created-from-emdash-plugin-type", (value) =>
			resolveFileToken(
				value,
				"metadata-created-from-emdash-plugin-type",
				"text"
			)
		)
		.option("metadata-created-from-emdash-plugin-version", {
			type: "string",
			description: "The metadata.created_from_emdash_plugin.version field",
		})
		.option("metadata-worker-domain", {
			type: "string",
			description: "The metadata.worker_domain field",
		})
		.option("public-endpoint-params-authorized-hosts", {
			type: "string",
			array: true,
			description: "The public_endpoint_params.authorized_hosts field",
		})
		.option("public-endpoint-params-chat-completions-endpoint-disabled", {
			type: "boolean",
			description:
				"Disable chat completions endpoint for this public endpoint.",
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
		})
		.option("public-endpoint-params-enabled", {
			type: "boolean",
			description: "The public_endpoint_params.enabled field",
		})
		.option("public-endpoint-params-mcp-description", {
			type: "string",
			description: "The public_endpoint_params.mcp.description field",
		})
		.option("public-endpoint-params-mcp-disabled", {
			type: "boolean",
			description: "Disable MCP endpoint for this public endpoint.",
		})
		.option("public-endpoint-params-rate-limit-period-ms", {
			type: "number",
			description: "The public_endpoint_params.rate_limit.period_ms field",
		})
		.option("public-endpoint-params-rate-limit-requests", {
			type: "number",
			description: "The public_endpoint_params.rate_limit.requests field",
		})
		.option("public-endpoint-params-rate-limit-technique", {
			type: "string",
			description: "The public_endpoint_params.rate_limit.technique field",
			choices: ["fixed", "sliding"],
		})
		.coerce("public-endpoint-params-rate-limit-technique", (value) =>
			resolveFileToken(
				value,
				"public-endpoint-params-rate-limit-technique",
				"text"
			)
		)
		.option("public-endpoint-params-search-endpoint-disabled", {
			type: "boolean",
			description: "Disable search endpoint for this public endpoint.",
		})
		.option("reranking", {
			type: "boolean",
			description: "The reranking field",
			default: false,
		})
		.option("reranking-model", {
			type: "string",
			description: "The reranking_model field",
		})
		.option("retrieval-options-boost-by", {
			type: "string",
			description:
				'Metadata fields to boost search results by. Each entry specifies a metadata field and an optional direction. Direction defaults to \'asc\' for numeric/datetime fields and \'exists\' for text/boolean fields. Fields must match \'timestamp\' or a defined custom_metadata field. Provide as a JSON array of objects or @path/to/file.json. Shape: [{"field": string, "direction"?: "asc" | "desc" | "exists" | ...more}]. ? marks optional keys.',
		})
		.option("retrieval-options-keyword-match-mode", {
			type: "string",
			description:
				"Controls which documents become candidates for BM25 scoring. 'and' restricts candidates to documents containing all query terms; 'or' includes any document containing at least one term and ranks results according to BM25 relevance. When omitted on an update, the existing stored value stays unchanged; when never set, search falls back to 'and'.",
			choices: ["and", "or"],
		})
		.coerce("retrieval-options-keyword-match-mode", (value) =>
			resolveFileToken(value, "retrieval-options-keyword-match-mode", "text")
		)
		.option("rewrite-model", {
			type: "string",
			description:
				"A Workers AI model ID or an AI Gateway model ID compatible with the OpenAI Chat Completions API. An empty string uses the configured or default model.",
		})
		.option("rewrite-query", {
			type: "boolean",
			description: "The rewrite_query field",
			default: false,
		})
		.option("score-threshold", {
			type: "number",
			description:
				"Minimum similarity score a chunk must reach to be returned. Defaults to 0.4.",
		})
		.option("source", {
			type: "string",
			description:
				"R2 bucket name or HTTP(S) root website URL to index. When type is omitted, the source determines it.",
		})
		.option("source-params-d1-query", {
			type: "string",
			description:
				"Read-only SELECT query run against the D1 database. It must return an `id` column that uniquely identifies each row. Columns named `title` and `content` set the document title and body, and up to 5 `meta_*` columns become filterable custom metadata; any other column is indexed as a labelled field. Every sync reads the full result, up to 100,000 rows, with the instance's token, and those reads count against your D1 usage. Leading and trailing whitespace is trimmed before the query is stored.",
		})
		.option("source-params-d1-template", {
			type: "string",
			description:
				"How each row is rendered into the indexed document: labelled renders the title, the labelled fields, then the content; content_only renders the title and content (labelled fields only when there is no content); key_value renders every column as name: value; json renders every column as a JSON object.",
			choices: ["labelled", "content_only", "key_value", "json"],
		})
		.coerce("source-params-d1-template", (value) =>
			resolveFileToken(value, "source-params-d1-template", "text")
		)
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
		})
		.option("source-params-web-crawler-discover-options-depth", {
			type: "number",
			description: "Maximum link-follow depth from the seed URL.",
		})
		.option(
			"source-params-web-crawler-discover-options-include-external-links",
			{
				type: "boolean",
				description:
					"Follow links that point outside the source domain. Must stay `false` because discover crawls only cover the zone you own.",
			}
		)
		.option("source-params-web-crawler-discover-options-include-subdomains", {
			type: "boolean",
			description: "Follow links to subdomains of the source host.",
		})
		.option("source-params-web-crawler-discover-options-limit", {
			type: "number",
			description: "Maximum number of pages to crawl (1-100000).",
		})
		.option("source-params-web-crawler-discover-options-max-age", {
			type: "number",
			description: "Maximum content age in seconds to accept (0–604800).",
		})
		.option("source-params-web-crawler-discover-options-source", {
			type: "string",
			description:
				"Where the crawler looks for URLs: 'sitemaps' reads sitemap XML only, 'links' follows page links only, 'all' does both.",
			choices: ["all", "sitemaps", "links"],
		})
		.coerce("source-params-web-crawler-discover-options-source", (value) =>
			resolveFileToken(
				value,
				"source-params-web-crawler-discover-options-source",
				"text"
			)
		)
		.option(
			"source-params-web-crawler-parse-options-browser-rendering-wait-until",
			{
				type: "string",
				description:
					"Page load event Browser Rendering waits for before capturing content. New web-crawler instances created with `parse_options` default to `networkidle0` when this is omitted. When unset, per-page rendering uses `networkidle2` and discover-mode `/crawl` uses Browser Rendering's default. An update that omits `source_params` keeps the stored value, while one that replaces `source_params` without it clears it. Use `load` or `domcontentloaded` for pages that keep network connections open and never reach network idle. Ignored when `use_browser_rendering` is false.",
				choices: ["load", "domcontentloaded", "networkidle0", "networkidle2"],
			}
		)
		.coerce(
			"source-params-web-crawler-parse-options-browser-rendering-wait-until",
			(value) =>
				resolveFileToken(
					value,
					"source-params-web-crawler-parse-options-browser-rendering-wait-until",
					"text"
				)
		)
		.option("source-params-web-crawler-parse-options-content-selector", {
			type: "string",
			description:
				'List of path-to-selector mappings for extracting specific content from crawled pages. Each entry pairs a URL glob pattern with a CSS selector. The first matching path wins. The crawler stores and indexes only the matched HTML fragment. Omit the field to disable content selection; the API rejects empty arrays. Provide as a JSON array of objects or @path/to/file.json. Shape: [{"path": string, "selector": string}].',
		})
		.option("source-params-web-crawler-parse-options-include-headers", {
			type: "string",
			description:
				'Up to 5 custom HTTP headers sent with each crawl request. Names must use RFC-7230 token characters, excluding spaces, colons, and control characters. Values must use HTAB and printable ASCII only, excluding CR and LF. Provide as a JSON object or @path/to/file.json. Shape: {"<key>": string}.',
		})
		.option("source-params-web-crawler-parse-options-include-images", {
			type: "boolean",
			description:
				"The source_params.web_crawler.parse_options.include_images field",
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
		})
		.option("source-params-web-crawler-parse-type", {
			type: "string",
			description:
				"How the crawler finds URLs. 'sitemap' reads XML sitemaps; 'discover' follows links recursively and requires the source to belong to a Verified zone on this account.",
			choices: ["sitemap", "discover"],
		})
		.coerce("source-params-web-crawler-parse-type", (value) =>
			resolveFileToken(value, "source-params-web-crawler-parse-type", "text")
		)
		.option("sync-interval", {
			type: "number",
			description:
				"Interval between automatic syncs, in seconds. Allowed values: 900 (15min), 1800 (30min), 3600 (1h), 7200 (2h), 14400 (4h), 21600 (6h), 43200 (12h), 86400 (24h). Defaults to 86400 (24h).",
		})
		.option("token-id", { type: "string", description: "The token_id field" })
		.option("type", {
			type: "string",
			description: "Data source type: r2 or web-crawler.",
			choices: ["r2", "web-crawler", "d1"],
		})
		.coerce("type", (value) => resolveFileToken(value, "type", "text"))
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
				"source-params-d1-query",
				"source-params-d1-template",
			].some((k) => argv[k] !== undefined);
			if (!argv.body && groupSet) {
				const missing = ["source-params-d1-query"].filter(
					(k) => argv[k] === undefined
				);
				if (missing.length > 0) {
					throw new Error(
						`${missing.map((m) => "--" + m).join(", ")} ${missing.length === 1 ? "is" : "are"} required when any --source-params-d1-* flag is set`
					);
				}
			}
			return true;
		});
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "create <id>",
	describe: "Create an AI Search instance.",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "ai-search create",
				classification: {
					safeFlags: [
						"cache",
						"cache-threshold",
						"chunk",
						"fusion-method",
						"hybrid-search-enabled",
						"index-method-keyword",
						"index-method-vector",
						"indexing-options-file-summary",
						"indexing-options-keyword-tokenizer",
						"indexing-options-use-ocr",
						"metadata-created-from-aisearch-wizard",
						"metadata-created-from-emdash-plugin-type",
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
						"type",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				if (argv.dryRun) {
					const __cfDryRunAccountId = await resolveAccountIdSilent();
					await formatDryRun({
						command: "cf ai-search create",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "POST",
						url: `https://api.cloudflare.com/client/v4/accounts/${__cfDryRunAccountId ?? "<account-id>"}/ai-search/namespaces/${argv["namespace"] == null ? "<namespace>" : encodeURIComponent(String(argv["namespace"]))}/instances`,
						pathParams: { namespace: String(argv["namespace"] ?? "") },
						bodyKind: "json",
						body:
							argv.body !== undefined
								? mergeBodyPositionals(parseBody(argv.body), [
										{ name: "id", field: "id", value: argv["id"] },
									])
								: compactBody(
										{
											ai_gateway_id: resolveFileToken(
												argv["ai-gateway-id"] as string | undefined,
												"ai-gateway-id",
												"text"
											),
											ai_search_model: resolveFileToken(
												argv["ai-search-model"] as string | undefined,
												"ai-search-model",
												"text"
											),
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
											embedding_model: resolveFileToken(
												argv["embedding-model"] as string | undefined,
												"embedding-model",
												"text"
											),
											fusion_method: argv["fusion-method"],
											hybrid_search_enabled: argv["hybrid-search-enabled"],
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
													version: resolveFileToken(
														argv[
															"metadata-created-from-emdash-plugin-version"
														] as string | undefined,
														"metadata-created-from-emdash-plugin-version",
														"text"
													),
												},
												worker_domain: resolveFileToken(
													argv["metadata-worker-domain"] as string | undefined,
													"metadata-worker-domain",
													"text"
												),
											},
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
													description: resolveFileToken(
														argv["public-endpoint-params-mcp-description"] as
															| string
															| undefined,
														"public-endpoint-params-mcp-description",
														"text"
													),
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
											reranking_model: resolveFileToken(
												argv["reranking-model"] as string | undefined,
												"reranking-model",
												"text"
											),
											retrieval_options: {
												boost_by: parseObjectArray(
													argv["retrieval-options-boost-by"],
													"retrieval-options-boost-by"
												),
												keyword_match_mode:
													argv["retrieval-options-keyword-match-mode"],
											},
											rewrite_model: resolveFileToken(
												argv["rewrite-model"] as string | undefined,
												"rewrite-model",
												"text"
											),
											rewrite_query: argv["rewrite-query"],
											score_threshold: argv["score-threshold"],
											source: resolveFileToken(
												argv["source"] as string | undefined,
												"source",
												"text"
											),
											source_params: {
												d1: {
													query: resolveFileToken(
														argv["source-params-d1-query"] as
															| string
															| undefined,
														"source-params-d1-query",
														"text"
													),
													template: argv["source-params-d1-template"],
												},
												exclude_items: argv["source-params-exclude-items"],
												include_items: argv["source-params-include-items"],
												prefix: resolveFileToken(
													argv["source-params-prefix"] as string | undefined,
													"source-params-prefix",
													"text"
												),
												r2_jurisdiction: resolveFileToken(
													argv["source-params-r2-jurisdiction"] as
														| string
														| undefined,
													"source-params-r2-jurisdiction",
													"text"
												),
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
											sync_interval: argv["sync-interval"],
											token_id: resolveFileToken(
												argv["token-id"] as string | undefined,
												"token-id",
												"text"
											),
											type: argv["type"],
											id: argv["id"],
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
					argv.body !== undefined
						? mergeBodyPositionals(parseBody(argv.body), [
								{ name: "id", field: "id", value: argv["id"] },
							])
						: undefined;
				const client = await createCommandClient(argv);
				const accountId = argv.local ? LOCAL_ACCOUNT_ID : await getAccountId();
				argv.accountId = accountId;

				if (argv.body !== undefined) {
					const bodyData = parsedBody;
					const result = await withProgress(`Creating`, async () =>
						client.send(operation, {
							body: bodyData,
							account_id: accountId,
							namespace: argv["namespace"],
						})
					);
					formatOutput(result, { successLabel: `Created` });
					return;
				}

				// Assemble request body from individual flags
				const bodyData = compactBody(
					{
						ai_gateway_id: resolveFileToken(
							argv["ai-gateway-id"] as string | undefined,
							"ai-gateway-id",
							"text"
						),
						ai_search_model: resolveFileToken(
							argv["ai-search-model"] as string | undefined,
							"ai-search-model",
							"text"
						),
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
						embedding_model: resolveFileToken(
							argv["embedding-model"] as string | undefined,
							"embedding-model",
							"text"
						),
						fusion_method: argv["fusion-method"],
						hybrid_search_enabled: argv["hybrid-search-enabled"],
						index_method: {
							keyword: argv["index-method-keyword"],
							vector: argv["index-method-vector"],
						},
						indexing_options: {
							file_summary: argv["indexing-options-file-summary"],
							keyword_tokenizer: argv["indexing-options-keyword-tokenizer"],
							use_ocr: argv["indexing-options-use-ocr"],
						},
						max_num_results: argv["max-num-results"],
						metadata: {
							created_from_aisearch_wizard:
								argv["metadata-created-from-aisearch-wizard"],
							created_from_emdash_plugin: {
								type: argv["metadata-created-from-emdash-plugin-type"],
								version: resolveFileToken(
									argv["metadata-created-from-emdash-plugin-version"] as
										| string
										| undefined,
									"metadata-created-from-emdash-plugin-version",
									"text"
								),
							},
							worker_domain: resolveFileToken(
								argv["metadata-worker-domain"] as string | undefined,
								"metadata-worker-domain",
								"text"
							),
						},
						public_endpoint_params: {
							authorized_hosts: argv["public-endpoint-params-authorized-hosts"],
							chat_completions_endpoint: {
								disabled:
									argv[
										"public-endpoint-params-chat-completions-endpoint-disabled"
									],
							},
							custom_domains: argv["public-endpoint-params-custom-domains"],
							default_domain_enabled:
								argv["public-endpoint-params-default-domain-enabled"],
							enabled: argv["public-endpoint-params-enabled"],
							mcp: {
								description: resolveFileToken(
									argv["public-endpoint-params-mcp-description"] as
										| string
										| undefined,
									"public-endpoint-params-mcp-description",
									"text"
								),
								disabled: argv["public-endpoint-params-mcp-disabled"],
							},
							rate_limit: {
								period_ms: argv["public-endpoint-params-rate-limit-period-ms"],
								requests: argv["public-endpoint-params-rate-limit-requests"],
								technique: argv["public-endpoint-params-rate-limit-technique"],
							},
							search_endpoint: {
								disabled:
									argv["public-endpoint-params-search-endpoint-disabled"],
							},
						},
						reranking: argv["reranking"],
						reranking_model: resolveFileToken(
							argv["reranking-model"] as string | undefined,
							"reranking-model",
							"text"
						),
						retrieval_options: {
							boost_by: parseObjectArray(
								argv["retrieval-options-boost-by"],
								"retrieval-options-boost-by"
							),
							keyword_match_mode: argv["retrieval-options-keyword-match-mode"],
						},
						rewrite_model: resolveFileToken(
							argv["rewrite-model"] as string | undefined,
							"rewrite-model",
							"text"
						),
						rewrite_query: argv["rewrite-query"],
						score_threshold: argv["score-threshold"],
						source: resolveFileToken(
							argv["source"] as string | undefined,
							"source",
							"text"
						),
						source_params: {
							d1: {
								query: resolveFileToken(
									argv["source-params-d1-query"] as string | undefined,
									"source-params-d1-query",
									"text"
								),
								template: argv["source-params-d1-template"],
							},
							exclude_items: argv["source-params-exclude-items"],
							include_items: argv["source-params-include-items"],
							prefix: resolveFileToken(
								argv["source-params-prefix"] as string | undefined,
								"source-params-prefix",
								"text"
							),
							r2_jurisdiction: resolveFileToken(
								argv["source-params-r2-jurisdiction"] as string | undefined,
								"source-params-r2-jurisdiction",
								"text"
							),
							web_crawler: {
								discover_options: {
									depth:
										argv["source-params-web-crawler-discover-options-depth"],
									include_external_links:
										argv[
											"source-params-web-crawler-discover-options-include-external-links"
										],
									include_subdomains:
										argv[
											"source-params-web-crawler-discover-options-include-subdomains"
										],
									limit:
										argv["source-params-web-crawler-discover-options-limit"],
									max_age:
										argv["source-params-web-crawler-discover-options-max-age"],
									source:
										argv["source-params-web-crawler-discover-options-source"],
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
								parse_type: argv["source-params-web-crawler-parse-type"],
							},
						},
						sync_interval: argv["sync-interval"],
						token_id: resolveFileToken(
							argv["token-id"] as string | undefined,
							"token-id",
							"text"
						),
						type: argv["type"],
						id: argv["id"],
					},
					[["source_params", "web_crawler", "parse_options", "include_headers"]]
				);
				const result = await withProgress(`Creating`, async () =>
					client.send(operation, {
						body: bodyData,
						account_id: accountId,
						namespace: argv["namespace"],
					})
				);
				formatOutput(result, { successLabel: `Created` });
			}
		),
};

export default command;
