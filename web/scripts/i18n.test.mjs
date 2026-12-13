import ts from "typescript";

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";

const sourceURL = new URL("../src/i18n/index.ts", import.meta.url);
const require = createRequire(sourceURL);
const code = ts.transpileModule(readFileSync(sourceURL, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
}).outputText;

function load({ saved = null, languages = ["en-US"], language = "en-US", blocked = false, server = false } = {}) {
  const writes = [];
  let reloads = 0;
  const context = { exports: {}, require };
  if (!server) {
    context.document = { documentElement: { lang: "en" } };
    context.window = {
      localStorage: {
        getItem(key) {
          assert.equal(key, "artex.locale");
          if (blocked) throw new Error("Storage blocked");
          return saved;
        },
        setItem(key, value) {
          if (blocked) throw new Error("Storage blocked");
          writes.push([key, value]);
        },
      },
      navigator: { languages, language },
      location: {
        reload: () => {
          reloads++;
        },
      },
    };
  }
  vm.runInNewContext(code, context, { filename: "i18n/index.js" });
  return { api: context.exports, document: context.document, writes, reloads: () => reloads };
}

test("static export remains English and unknown keys fall back safely", () => {
  const { api } = load({ server: true });
  assert.equal(api.locale, "en");
  assert.equal(api.intlLocale, "en-US");
  assert.equal(api.t("Unknown {value}", { value: 3 }), "Unknown 3");
});

// ARTEX-V (Victorious fork): English is the only selectable UI language.
test("ARTEX-V offers English only", () => {
  const { api } = load();
  assert.equal(api.LOCALES.map((l) => l.code).join(","), "en");
  assert.equal(api.DEFAULT_LOCALE, "en");
});

test("saved preferences for other languages fall back to English", () => {
  for (const saved of ["zh-CN", "pt-BR", "fr", "tr", "vi"]) {
    const { api, document } = load({ saved, languages: ["tr-TR"] });
    assert.equal(api.locale, "en");
    assert.equal(api.intlLocale, "en-US");
    assert.equal(document.documentElement.lang, "en");
    assert.equal(api.t("Language"), "Language");
  }
});

test("browser languages other than English fall back to English", () => {
  for (const tag of ["zh", "zh-CN", "ZH-cn", "pt-BR", "fr-FR", "tr-TR", "vi-VN"]) {
    assert.equal(load({ languages: [tag] }).api.locale, "en");
  }
  assert.equal(load({ saved: "invalid", languages: ["de-DE", "zh-CN"] }).api.locale, "en");
  assert.equal(load({ blocked: true, languages: ["zh-CN"] }).api.locale, "en");
  assert.equal(load({ languages: null, language: "fr-FR" }).api.locale, "en");
});

test("English lookups keep placeholder and prototype-key safety", () => {
  const { api } = load({ saved: "en" });
  assert.equal(api.t("{count} tasks", { count: 3 }), "3 tasks");
  assert.equal(api.t("Task #{id}", { id: 7 }), "Task #7");
  assert.equal(api.t("constructor"), "constructor");
  assert.equal(api.t("toString"), "toString");
  assert.equal(api.t("__proto__"), "__proto__");
  assert.equal(api.t("{count} tasks", Object.create({ count: 3 })), "{count} tasks");
});

test("switching persists the existing storage key and reloads once", () => {
  const state = load();
  state.api.setLocale("en");
  assert.equal(state.reloads(), 0);
  state.api.setLocale("zh-CN");
  assert.deepEqual(state.writes, [["artex.locale", "zh-CN"]]);
  assert.equal(state.reloads(), 1);
  const blocked = load({ blocked: true });
  assert.doesNotThrow(() => blocked.api.setLocale("zh-CN"));
  assert.equal(blocked.reloads(), 1);
});

test("switching to Brazilian Portuguese persists the locale and reloads once", () => {
  const state = load();
  state.api.setLocale("pt-BR");
  assert.deepEqual(state.writes, [["artex.locale", "pt-BR"]]);
  assert.equal(state.reloads(), 1);
});

test("switching to French persists the locale and reloads once", () => {
  const state = load();
  state.api.setLocale("fr");
  assert.deepEqual(state.writes, [["artex.locale", "fr"]]);
  assert.equal(state.reloads(), 1);
});
