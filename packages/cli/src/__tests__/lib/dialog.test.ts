import { CANCEL_SYMBOL } from "@clack/core";
import { describe, expect, it, vi } from "vite-plus/test";
import { createDialogs } from "../../lib/dialog.js";

function setup(nonInteractive = false) {
	const driver = {
		confirm: vi.fn(),
		password: vi.fn(),
		select: vi.fn(),
		text: vi.fn(),
	};
	return {
		driver,
		dialogs: createDialogs({ driver, isNonInteractive: () => nonInteractive }),
	};
}

const choices = [
	{ title: "One", value: "one" },
	{ title: "Two", value: "two", description: "Second choice" },
] as const;

describe("dialogs", () => {
	it("marks cancellation in every renderer without trying the fallback", async () => {
		const { driver, dialogs } = setup();
		const cancel = { name: "CliExit", code: 130, cancelled: true };
		const onNonInteractive = vi.fn();
		for (const render of Object.values(driver)) {
			render.mockResolvedValue(CANCEL_SYMBOL);
		}

		await expect(
			dialogs.confirm("Continue?", { defaultValue: false, onNonInteractive })
		).rejects.toMatchObject(cancel);
		await expect(
			dialogs.prompt("Name", { onNonInteractive })
		).rejects.toMatchObject(cancel);
		await expect(
			dialogs.prompt("Secret", { kind: "secret", onNonInteractive })
		).rejects.toMatchObject(cancel);
		await expect(
			dialogs.select("Choose", { choices, onNonInteractive })
		).rejects.toMatchObject(cancel);
		expect(onNonInteractive).not.toHaveBeenCalled();
		expect(driver.password).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({ mask: "•", output: process.stderr })
		);
	});

	it.each([false, true])(
		"rejects empty choices before rendering or falling back (noninteractive: %s)",
		async (nonInteractive) => {
			const { driver, dialogs } = setup(nonInteractive);
			const onNonInteractive = vi.fn();
			await expect(
				dialogs.select("Choose", { choices: [], onNonInteractive })
			).rejects.toThrow("No choices are available for this prompt.");
			expect(driver.select).not.toHaveBeenCalled();
			expect(onNonInteractive).not.toHaveBeenCalled();
		}
	);

	it("passes the interactive choice, label and hint through to stderr", async () => {
		const { driver, dialogs } = setup();
		driver.select.mockResolvedValue("two");
		await expect(
			dialogs.select("Choose", {
				choices,
				defaultOption: 1,
				onNonInteractive: () => "one",
			})
		).resolves.toBe("two");
		expect(driver.select).toHaveBeenCalledExactlyOnceWith({
			message: "Choose",
			output: process.stderr,
			initialValue: "two",
			options: [
				{ label: "One", value: "one" },
				{ label: "Two", value: "two", hint: "Second choice" },
			],
		});
	});

	it("uses only the supplied non-interactive policies, not interactive defaults", async () => {
		const { driver, dialogs } = setup(true);
		await expect(
			dialogs.confirm("Continue?", {
				defaultValue: true,
				onNonInteractive: () => false,
			})
		).resolves.toBe(false);
		await expect(
			dialogs.prompt("Name", {
				defaultValue: "interactive",
				onNonInteractive: () => "",
			})
		).resolves.toBe("");
		await expect(
			dialogs.select("Choose", {
				choices,
				defaultOption: 0,
				onNonInteractive: async () => "two" as const,
			})
		).resolves.toBe("two");
		for (const render of Object.values(driver)) {
			expect(render).not.toHaveBeenCalled();
		}
	});

	it("retries rejected asynchronous text validation on stderr", async () => {
		const { driver, dialogs } = setup();
		driver.text.mockResolvedValueOnce("old").mockResolvedValueOnce("new");
		const validation = vi.fn(
			async (value: string) => value === "new" || "Try again"
		);
		const error = vi.spyOn(console, "error").mockImplementation(() => {});
		try {
			await expect(
				dialogs.prompt("Name", {
					validateAnswer: validation,
					onNonInteractive: () => "fallback",
				})
			).resolves.toBe("new");
			expect(validation.mock.calls).toEqual([["old"], ["new"]]);
			expect(error).toHaveBeenCalledWith("Try again");
		} finally {
			error.mockRestore();
		}
	});
});
