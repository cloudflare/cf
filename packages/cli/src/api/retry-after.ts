export function parseRetryAfter(
	value: string,
	now = Date.now()
): number | undefined {
	if (/^\d+$/.test(value)) {
		const milliseconds = Number(value) * 1000;
		return Number.isSafeInteger(milliseconds) ? milliseconds : undefined;
	}
	if (
		!/^[A-Z][a-z]{2}, \d{2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}:\d{2} GMT$/.test(
			value
		)
	) {
		return undefined;
	}
	const time = Date.parse(value);
	return Number.isFinite(time) && new Date(time).toUTCString() === value
		? Math.max(0, time - now)
		: undefined;
}
