import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
test("independent intake tickets lead to redacted slip and confirmed return", async ({
	page,
}, info) => {
	await page.goto("/");
	for (const side of ["found", "lost"]) {
		await page.locator("#side").selectOption(side);
		await page.locator("#description").fill("Canvas bag with a zip");
		await page.locator("#sealed").fill("Synthetic inner mark");
		await page.locator("#color").fill("blue");
		await page.getByRole("button", { name: "File ticket" }).click();
	}
	await expect(page.locator("#matches article")).toHaveCount(1);
	const dl = page.waitForEvent("download");
	await page.locator("#slip").click();
	const f = info.outputPath("slip.txt");
	await (await dl).saveAs(f);
	expect(await readFile(f, "utf8")).not.toMatch(/blue|inner mark|Canvas/);
	await page.locator("#matches summary").click();
	await page.getByRole("checkbox").check();
	await page.getByRole("button", { name: "Record return" }).click();
	await expect(page.locator("#counts")).toContainText("1 verified returns");
});
