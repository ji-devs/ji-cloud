import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import moduleBody from "../../src/contract/generated/fixtures/module-body.json";
import { CATALOG, editorPath, playerPath } from "./catalog.ts";

const contract = moduleBody as unknown as { kinds: Record<string, { tables: { modes: { mode: string }[] } }>; moduleKind: Record<string, { asStr: string }> };

describe("the catalog of the developer page", () => {
  it("has every kind of the contract, and each has an editor and a player entry on disk", () => {
    const slugs = new Set<string>(CATALOG.map(({ slug }) => slug));
    expect([...slugs].sort()).toEqual(Object.values(contract.moduleKind).map(({ asStr }) => asStr).sort());
    for (const slug of slugs) {
      for (const side of ["edit", "play"]) expect(fs.existsSync(path.join(__dirname, "../../src/entries/module", slug, side, "index.tsx")), `${slug}/${side}`).toBe(true);
    }
  });

  it("has a playable sample for every mode of every kind, saved under that mode", () => {
    for (const [kind, { tables }] of Object.entries(contract.kinds)) {
      const samples = CATALOG.filter((entry) => entry.kind === kind && entry.playable);
      expect(samples.length, kind).toBeGreaterThan(0);
      for (const { mode } of tables.modes) {
        const sample = samples.find((entry) => entry.mode === mode);
        expect(JSON.stringify(sample?.body), `${kind} ${mode}`).toContain(`"mode":"${mode}"`);
      }
    }
  });

  it("opens every module at an address of its own", () => {
    const addresses = CATALOG.flatMap((entry) => [editorPath(entry), playerPath(entry)]);
    expect(new Set(addresses).size).toBe(addresses.length);
  });
});
