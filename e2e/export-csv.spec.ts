import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("exports the split preview as CSV with formula-guarded names (#8)", async ({ page }) => {
  await page.goto("/shifts/preview");

  const exportButton = page.getByRole("button", { name: "Export CSV" });
  await expect(exportButton).toBeDisabled();

  await page.getByLabel("Total tips ($)").fill("100.00");
  await page.getByLabel("Staff 1 name").fill("Alice");
  await page.getByLabel("Staff 1 hours").fill("5");
  await page.getByLabel("Staff 2 name").fill("=Bob");
  await page.getByLabel("Staff 2 hours").fill("3");
  await page.getByRole("button", { name: "Preview split" }).click();

  await expect(page.getByRole("table", { name: "Split preview" })).toBeVisible();
  await expect(page.getByRole("table", { name: "Totals by role" })).toBeVisible();
  await expect(exportButton).toBeEnabled();

  const downloadPromise = page.waitForEvent("download");
  await exportButton.click();
  const download = await downloadPromise;

  expect(download.suggestedFilename()).toBe("shift-split.csv");
  const csv = await readFile(await download.path(), "utf8");
  expect(csv).toBe(
    "name,role,hours,tips\r\n" +
      "Alice,STAFF,5,62.50\r\n" +
      "'=Bob,STAFF,3,37.50\r\n",
  );
});
