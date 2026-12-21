import operation from "../../_operations/dns/records/list.js";
import type { CommonYargsOptions, InferArgs } from "#lib/cli-types.js";
import type { ArgClassification } from "#lib/telemetry/index.js";
/**
 * list command
 * @generated from apis/overlays/dns.ts
 */
import type { Argv, CommandModule } from "yargs";
import { createCommandClient, getZoneId } from "#lib/auth.js";
import { formatDryRun } from "#lib/dry-run.js";
import { commandOptions } from "#lib/file-options.js";
import { finiteNumber } from "#lib/input-validation.js";
import { formatOutput } from "#lib/output.js";
import { withProgress } from "#lib/progress.js";
import { runWithTelemetry } from "#lib/telemetry/index.js";

function builder(yargs: Argv<CommonYargsOptions>) {
	return commandOptions(
		yargs.usage(
			"$0 dns records list\n\nList, search, sort, and filter a zone's DNS records. Requests with `cursor` or `prev_cursor` use cursor pagination. Otherwise, the endpoint uses offset pagination. To start cursor pagination, set `cursor` to an empty value, then pass `result_info.cursor` from the previous response to request the next page. Repeat the same filters and sort settings on each continuation request. Cursor-paginated responses do not include `page`, `total_count`, or `total_pages`. Cursor tokens are opaque and can vary in length. Pass them back unchanged and do not assume a fixed length."
		),
		{
			name: {
				type: "string",
				description:
					"Exact value of the DNS record name. This is a convenience alias for `name.exact`.",
			},
			"name-exact": {
				type: "string",
				description:
					"Exact value of the DNS record name. Name filters are case-insensitive.",
			},
			"name-contains": {
				type: "string",
				description:
					"Substring of the DNS record name. Name filters are case-insensitive.",
			},
			"name-startswith": {
				type: "string",
				description:
					"Prefix of the DNS record name. Name filters are case-insensitive.",
			},
			"name-endswith": {
				type: "string",
				description:
					"Suffix of the DNS record name. Name filters are case-insensitive.",
			},
			type: {
				type: "string",
				description: "Record type.",
				choices: [
					"A",
					"AAAA",
					"CAA",
					"CERT",
					"CNAME",
					"DNSKEY",
					"DS",
					"HTTPS",
					"LOC",
					"MX",
					"NAPTR",
					"NS",
					"OPENPGPKEY",
					"PTR",
					"SMIMEA",
					"SRV",
					"SSHFP",
					"SVCB",
					"TLSA",
					"TXT",
					"URI",
				],
			},
			content: {
				type: "string",
				description:
					"Exact value of the DNS record content. This is a convenience alias for `content.exact`.",
			},
			"content-exact": {
				type: "string",
				description:
					"Exact value of the DNS record content. Content filters are case-insensitive.",
			},
			"content-contains": {
				type: "string",
				description:
					"Substring of the DNS record content. Content filters are case-insensitive.",
			},
			"content-startswith": {
				type: "string",
				description:
					"Prefix of the DNS record content. Content filters are case-insensitive.",
			},
			"content-endswith": {
				type: "string",
				description:
					"Suffix of the DNS record content. Content filters are case-insensitive.",
			},
			proxied: {
				type: "boolean",
				description:
					"Whether the record is receiving the performance and security benefits of Cloudflare.",
				defaultDescription: "false",
			},
			match: {
				type: "string",
				description:
					"Whether to match all search requirements or at least one (any). If set to `all`, acts like a logical AND between filters. If set to `any`, acts like a logical OR instead. Note that the interaction between tag filters is controlled by the `tag-match` parameter instead.",
				choices: ["any", "all"],
				defaultDescription: '"all"',
			},
			comment: {
				type: "string",
				description:
					"Exact value of the DNS record comment. This is a convenience alias for `comment.exact`.",
			},
			"comment-present": {
				type: "string",
				description:
					"If this parameter is present, only records *with* a comment are returned.",
			},
			"comment-absent": {
				type: "string",
				description:
					"If this parameter is present, only records *without* a comment are returned.",
			},
			"comment-exact": {
				type: "string",
				description:
					"Exact value of the DNS record comment. Comment filters are case-insensitive.",
			},
			"comment-contains": {
				type: "string",
				description:
					"Substring of the DNS record comment. Comment filters are case-insensitive.",
			},
			"comment-startswith": {
				type: "string",
				description:
					"Prefix of the DNS record comment. Comment filters are case-insensitive.",
			},
			"comment-endswith": {
				type: "string",
				description:
					"Suffix of the DNS record comment. Comment filters are case-insensitive.",
			},
			tag: {
				type: "string",
				description:
					"Condition on the DNS record tag.\n\nParameter values can be of the form `<tag-name>:<tag-value>` to search for an exact `name:value` pair, or just `<tag-name>` to search for records with a specific tag name regardless of its value.\n\nThis is a convenience shorthand for the more powerful `tag.<predicate>` parameters.\nExamples:\n- `tag=important` is equivalent to `tag.present=important`\n- `tag=team:DNS` is equivalent to `tag.exact=team:DNS`",
			},
			"tag-present": {
				type: "string",
				description:
					"Name of a tag which must be present on the DNS record. Tag filters are case-insensitive.",
			},
			"tag-absent": {
				type: "string",
				description:
					"Name of a tag which must *not* be present on the DNS record. Tag filters are case-insensitive.",
			},
			"tag-exact": {
				type: "string",
				description:
					"A tag and value, of the form `<tag-name>:<tag-value>`. The API will only return DNS records that have a tag named `<tag-name>` whose value is `<tag-value>`. Tag filters are case-insensitive.",
			},
			"tag-contains": {
				type: "string",
				description:
					"A tag and value, of the form `<tag-name>:<tag-value>`. The API will only return DNS records that have a tag named `<tag-name>` whose value contains `<tag-value>`. Tag filters are case-insensitive.",
			},
			"tag-startswith": {
				type: "string",
				description:
					"A tag and value, of the form `<tag-name>:<tag-value>`. The API will only return DNS records that have a tag named `<tag-name>` whose value starts with `<tag-value>`. Tag filters are case-insensitive.",
			},
			"tag-endswith": {
				type: "string",
				description:
					"A tag and value, of the form `<tag-name>:<tag-value>`. The API will only return DNS records that have a tag named `<tag-name>` whose value ends with `<tag-value>`. Tag filters are case-insensitive.",
			},
			search: {
				type: "string",
				description:
					"Allows searching in multiple properties of a DNS record simultaneously. This parameter is intended for human users, not automation. Its exact behavior is intentionally left unspecified and is subject to change in the future. This parameter works independently of the `match` setting. For automated searches, please use the other available parameters.",
			},
			"tag-match": {
				type: "string",
				description:
					"Whether to match all tag search requirements or at least one (any). If set to `all`, acts like a logical AND between tag filters. If set to `any`, acts like a logical OR instead. Note that the regular `match` parameter is still used to combine the resulting condition with other filters that aren't related to tags. The legacy `tag-match` parameter is an alias for this parameter.",
				choices: ["any", "all"],
				defaultDescription: '"all"',
			},
			cursor: {
				type: "string",
				description:
					"Opaque token for cursor pagination, obtained from `result_info.cursor` of the previous response. An empty value starts cursor pagination. Mutually exclusive with `page` and `prev_cursor`.",
			},
			"prev-cursor": {
				type: "string",
				description:
					"Opaque token for requesting the previous page in cursor pagination, obtained from `result_info.prev_cursor` of the previous response. Mutually exclusive with `page` and `cursor`.",
			},
			page: {
				type: "number",
				description: "Page number for offset pagination.",
			},
			"per-page": {
				type: "number",
				description: "Number of DNS records per page.",
				defaultDescription: "100",
			},
			order: {
				type: "string",
				description: "Field to order DNS records by.",
				choices: [
					"type",
					"name",
					"content",
					"ttl",
					"proxied",
					"created_on",
					"modified_on",
				],
				defaultDescription: '"type"',
			},
			direction: {
				type: "string",
				description: "Direction to order DNS records in.",
				choices: ["asc", "desc"],
				defaultDescription: '"asc"',
			},
			"include-shadow-metadata": {
				type: "boolean",
				description:
					"Whether to include shadow metadata in the `meta` field of each record in the response. See [Shadowed records](https://developers.cloudflare.com/dns/manage-dns-records/reference/shadowed-records).",
				defaultDescription: "false",
			},
			"shadowed-by-name": {
				type: "string",
				description:
					"Filters the response to records at or below the specified NS delegation name. NS, DS, and NSEC records at the delegation name are excluded because they are not shadowed by that delegation. Those record types are included only when they exist below the delegation. The value must be a non-apex subdomain of the zone. Requires `include_shadow_metadata=true`. See [Shadowed records](https://developers.cloudflare.com/dns/manage-dns-records/reference/shadowed-records).",
			},
			"shadowing-name": {
				type: "string",
				description:
					"Returns NS records that shadow the given name, searching at the name itself and each of its ancestor names within the zone, excluding the zone apex. The value must be a subdomain of the zone; the zone apex is not accepted. See [Shadowed records](https://developers.cloudflare.com/dns/manage-dns-records/reference/shadowed-records).",
			},
			"dry-run": {
				type: "boolean",
				description: "Validate and show what would happen without executing",
				default: false,
			},
		}
	)
		.coerce("page", finiteNumber("--page"))
		.coerce("per-page", finiteNumber("--per-page"));
}

type Args = InferArgs<typeof builder>;

const command: CommandModule<CommonYargsOptions, Args> = {
	command: "list",
	describe: "List DNS Records",
	builder,
	handler: async (argv): Promise<void> =>
		runWithTelemetry(
			{
				command: "dns records list",
				classification: {
					safeFlags: [
						"type",
						"proxied",
						"match",
						"tag-match",
						"order",
						"direction",
						"include-shadow-metadata",
						"dry-run",
					],
				} satisfies ArgClassification<Args>,
			},
			argv as Record<string, unknown>,
			async () => {
				const queryParams: Record<string, unknown> = {
					name: argv["name"],
					"name.exact": argv["name-exact"],
					"name.contains": argv["name-contains"],
					"name.startswith": argv["name-startswith"],
					"name.endswith": argv["name-endswith"],
					type: argv["type"],
					content: argv["content"],
					"content.exact": argv["content-exact"],
					"content.contains": argv["content-contains"],
					"content.startswith": argv["content-startswith"],
					"content.endswith": argv["content-endswith"],
					proxied: argv["proxied"],
					match: argv["match"],
					comment: argv["comment"],
					"comment.present": argv["comment-present"],
					"comment.absent": argv["comment-absent"],
					"comment.exact": argv["comment-exact"],
					"comment.contains": argv["comment-contains"],
					"comment.startswith": argv["comment-startswith"],
					"comment.endswith": argv["comment-endswith"],
					tag: argv["tag"],
					"tag.present": argv["tag-present"],
					"tag.absent": argv["tag-absent"],
					"tag.exact": argv["tag-exact"],
					"tag.contains": argv["tag-contains"],
					"tag.startswith": argv["tag-startswith"],
					"tag.endswith": argv["tag-endswith"],
					search: argv["search"],
					tag_match: argv["tag-match"],
					cursor: argv["cursor"],
					prev_cursor: argv["prev-cursor"],
					page: argv["page"],
					per_page: argv["per-page"],
					order: argv["order"],
					direction: argv["direction"],
					include_shadow_metadata: argv["include-shadow-metadata"],
					shadowed_by_name: argv["shadowed-by-name"],
					shadowing_name: argv["shadowing-name"],
				};
				if (argv.dryRun) {
					await formatDryRun({
						command: "cf dns records list",
						local: argv.local,
						persistTo: argv["persist-to"],
						method: "GET",
						url: `https://api.cloudflare.com/client/v4/zones/${argv.zone ?? argv.zoneId ?? "<zone>"}/dns_records`,
						pathParams: {
							"zone-id": String(argv.zone ?? argv["zone-id"] ?? ""),
						},
						query: queryParams,
						bodyKind: "none",
					});
					return;
				}
				const client = await createCommandClient(argv);
				const zoneId = await getZoneId({ zone: argv.zone }, client, {
					quiet: argv.quiet,
				});
				argv.zoneId = zoneId;

				const result = await withProgress(`Loading`, async () =>
					client.send(operation, { zone_id: zoneId, ...queryParams })
				);
				formatOutput(result, { successLabel: `Loaded` });
			}
		),
};

export default command;
