import { describe, expect, it } from "vite-plus/test";
import { parseRetryAfter } from "../../api/retry-after.js";

describe("parseRetryAfter", () => {
	const now = Date.UTC(1994, 10, 6, 8, 49, 32);

	it.each([
		"Sun, 06 Nov 1994 08:49:37 GMT",
		"Sunday, 06-Nov-94 08:49:37 GMT",
		"Sun Nov  6 08:49:37 1994",
	])("interprets %s as UTC", (value) => {
		expect(parseRetryAfter(value, now)).toBe(5000);
	});

	it.each([
		"Monday, 06-Nov-94 08:49:37 GMT",
		"Sunday, 31-Nov-94 08:49:37 GMT",
		"Sun Nov 6 08:49:37 1994",
		"1994-11-06T08:49:37Z",
	])("rejects invalid HTTP-date %s", (value) => {
		expect(parseRetryAfter(value, now)).toBeUndefined();
	});

	it("resolves RFC 850 dates across a century boundary", () => {
		expect(
			parseRetryAfter(
				"Saturday, 01-Jan-00 00:00:00 GMT",
				Date.UTC(1999, 11, 31, 23, 59, 59)
			)
		).toBe(1000);
		expect(
			parseRetryAfter(
				"Sunday, 06-Nov-94 08:49:37 GMT",
				Date.UTC(2044, 10, 6, 8, 49, 36)
			)
		).toBe(0);
	});

	it("interprets a leap second at the end of the previous day", () => {
		expect(
			parseRetryAfter(
				"Sat, 31 Dec 2016 23:59:60 GMT",
				Date.UTC(2016, 11, 31, 23, 59, 55)
			)
		).toBe(5000);
	});
});
