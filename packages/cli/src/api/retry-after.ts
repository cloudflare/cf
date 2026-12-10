const DELAY_SECONDS_PATTERN = /^\d+$/;
const IMF_FIXDATE_PATTERN =
	/^[A-Z][a-z]{2}, \d{2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}:\d{2} GMT$/;
const RFC_850_DATE_PATTERN =
	/^([A-Z][a-z]+), (\d{2})-([A-Z][a-z]{2})-(\d{2}) (\d{2}:\d{2}:\d{2}) GMT$/;
const ASCTIME_DATE_PATTERN =
	/^([A-Z][a-z]{2}) ([A-Z][a-z]{2}) (\d{2}| \d) (\d{2}:\d{2}:\d{2}) (\d{4})$/;
const LEAP_SECOND_GMT_SUFFIX_PATTERN = /:60 GMT$/;
const LEAP_SECOND_CLOCK_SUFFIX_PATTERN = /:60$/;

const shortWeekdays = new Map([
	["Monday", "Mon"],
	["Tuesday", "Tue"],
	["Wednesday", "Wed"],
	["Thursday", "Thu"],
	["Friday", "Fri"],
	["Saturday", "Sat"],
	["Sunday", "Sun"],
]);

export function parseRetryAfter(
	value: string,
	now = Date.now()
): number | undefined {
	if (DELAY_SECONDS_PATTERN.test(value)) {
		const milliseconds = Number(value) * 1000;
		return Number.isSafeInteger(milliseconds) ? milliseconds : undefined;
	}
	const httpDate = normalizeHttpDate(value, now);
	if (httpDate === undefined) {
		return undefined;
	}
	const leapSecond = httpDate.endsWith(":60 GMT");
	const date = leapSecond
		? httpDate.replace(LEAP_SECOND_GMT_SUFFIX_PATTERN, ":59 GMT")
		: httpDate;
	const time = Date.parse(date);
	return Number.isFinite(time) && new Date(time).toUTCString() === date
		? Math.max(0, time + (leapSecond ? 1000 : 0) - now)
		: undefined;
}

function normalizeHttpDate(value: string, now: number): string | undefined {
	if (IMF_FIXDATE_PATTERN.test(value)) {
		return value;
	}

	const rfc850 = RFC_850_DATE_PATTERN.exec(value);
	if (rfc850) {
		const [, weekday, day, month, year, clock] = rfc850;
		if (!weekday || !day || !month || !year || !clock) {
			return undefined;
		}
		const shortWeekday = shortWeekdays.get(weekday);
		if (!shortWeekday) {
			return undefined;
		}
		const cutoff = new Date(now);
		cutoff.setUTCFullYear(cutoff.getUTCFullYear() + 50);
		const cutoffYear = cutoff.getUTCFullYear();
		let fullYear = Math.floor(cutoffYear / 100) * 100 + Number(year);
		const candidate = Date.parse(
			`${day} ${month} ${fullYear} ${clock.replace(LEAP_SECOND_CLOCK_SUFFIX_PATTERN, ":59")} GMT`
		);
		if (fullYear > cutoffYear || candidate > cutoff.getTime()) {
			fullYear -= 100;
		}
		return `${shortWeekday}, ${day} ${month} ${fullYear} ${clock} GMT`;
	}

	const asctime = ASCTIME_DATE_PATTERN.exec(value);
	if (asctime) {
		const [, weekday, month, day, clock, year] = asctime;
		if (weekday && month && day && clock && year) {
			return `${weekday}, ${day.trimStart().padStart(2, "0")} ${month} ${year} ${clock} GMT`;
		}
	}
}
