import { sanitizeTerminalText } from "../../../lib/ui/sanitize.js";
import { theme } from "../../../lib/ui/theme.js";
import type { LedgerRow, LedgerSnapshot } from "./ledger.js";

const TITLE = "cf dev · usage";
const MAX_NAME_WIDTH = 24;

type Align = "left" | "right";
type Style = (text: string) => string;

interface Cell {
	text: string;
	style?: Style;
}

interface Column {
	title: string;
	align: Align;
}

const COLUMNS: Column[] = [
	{ title: "Worker", align: "left" },
	{ title: "Product", align: "left" },
	{ title: "Operation", align: "left" },
	{ title: "Count", align: "right" },
	{ title: "Est. / hour", align: "right" },
];

export function renderUsage(snapshot: LedgerSnapshot): string {
	if (snapshot.rows.length === 0) {
		return `${theme.brand("◆")} ${theme.bold(TITLE)} ${theme.muted(
			"· waiting for usage from the dev server (CLOUDFLARE_USAGE_PATH)"
		)}`;
	}

	const body = snapshot.rows.map((row, index) =>
		toCells(row, snapshot.rows[index - 1])
	);
	const header = COLUMNS.map((column) => ({
		text: column.title,
		style: theme.muted,
	}));

	const widths = COLUMNS.map((_, column) =>
		Math.max(
			...[header, ...body].map((cells) => cells[column]?.text.length ?? 0)
		)
	);
	const contentWidth =
		widths.reduce((sum, width) => sum + width, 0) + 2 * (widths.length - 1);
	const innerWidth = Math.max(contentWidth, TITLE.length + 4);

	const render = (cells: Cell[]) =>
		cells
			.map((cell, column) => {
				const width = widths[column] ?? 0;
				const padded =
					COLUMNS[column]?.align === "right"
						? cell.text.padStart(width)
						: cell.text.padEnd(width);
				return cell.style ? cell.style(padded) : padded;
			})
			.join("  ") + " ".repeat(innerWidth - contentWidth);

	const border = theme.muted;
	const framed = (content: string) =>
		`${border("│")} ${content} ${border("│")}`;
	const titleFill = innerWidth - TITLE.length - 1;

	return [
		`${border("╭─")} ${theme.bold(TITLE)} ${border("─".repeat(titleFill))}${border("╮")}`,
		framed(" ".repeat(innerWidth)),
		framed(render(header)),
		...body.map((cells) => framed(render(cells))),
		`${border("╰")}${border("─".repeat(innerWidth + 2))}${border("╯")}`,
	].join("\n");
}

/** Rows arrive sorted by Worker and product; name each only once. */
function toCells(row: LedgerRow, previous: LedgerRow | undefined): Cell[] {
	const sameWorker = previous?.worker === row.worker;
	const sameProduct = sameWorker && previous?.product === row.product;
	return [
		{ text: sameWorker ? "" : clean(row.worker), style: theme.bold },
		{ text: sameProduct ? "" : clean(row.product), style: theme.info },
		{ text: clean(row.operation) },
		{ text: formatQuantity(row.quantity) },
		row.perHour > 0
			? { text: `~${formatCompact(row.perHour)}`, style: theme.muted }
			: { text: "—", style: theme.muted },
	];
}

function clean(text: string): string {
	const safe = sanitizeTerminalText(text);
	return safe.length > MAX_NAME_WIDTH
		? `${safe.slice(0, MAX_NAME_WIDTH - 1)}…`
		: safe;
}

export function formatQuantity(value: number): string {
	return value.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

/** Rates are projections: three significant digits, e.g. `3.6M` or `120K`. */
export function formatCompact(value: number): string {
	return value.toLocaleString("en-US", {
		notation: "compact",
		maximumSignificantDigits: 3,
	});
}
