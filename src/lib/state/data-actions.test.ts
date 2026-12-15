import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { backupFileName, fileFormats } from "../data/formats";
import { AppState } from "./app.svelte";
import { DataActions, isBackupDue } from "./data-actions";

const now = new Date(2026, 11, 13, 10, 30);

describe("backup (§6.10, §8.1)", () => {
  it("esporta tutti i dati e ricorda quando", async () => {
    const app = new AppState({ databaseName: `data-${crypto.randomUUID()}`, storage: () => null });
    await app.start();
    const files: { fileName: string; text: string }[] = [];
    const actions = new DataActions(app, { download: (fileName, text) => files.push({ fileName, text }), now: () => now });

    expect(actions.backupDue).toBe(false);
    await app.setCreatine(["2026-12-01"]);
    expect(actions.backupDue).toBe(true);

    expect(await actions.exportBackup()).toBe(true);
    expect(files.map((file) => file.fileName)).toEqual([backupFileName(now)]);
    expect(JSON.parse(files[0]!.text)).toMatchObject({ format: fileFormats.backup, version: 2, creatine: ["2026-12-01"] });
    expect(app.preferences.lastBackupAt).toBe(now.toISOString());
    expect(actions.backupDue).toBe(false);
    app.closeDatabase();
  });

  it("invita a un nuovo backup dopo 30 giorni, solo se ci sono dati", () => {
    expect(isBackupDue(null, false, now)).toBe(false);
    expect(isBackupDue(null, true, now)).toBe(true);
    expect(isBackupDue(new Date(2026, 10, 14, 21).toISOString(), true, now)).toBe(false);
    expect(isBackupDue(new Date(2026, 10, 13, 9).toISOString(), true, now)).toBe(true);
  });
});
