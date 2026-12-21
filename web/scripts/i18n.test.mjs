import ts from "typescript";

import { literalTranslationKeys } from "./i18n-keys.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";

test("literal translation keys use TypeScript escapes and allow comments before the key", () => {
  const source = String.raw`
    t('Caf\u00e9');
    t("Save\x21");
    t(/* translators */ "Open");
  `;
  assert.deepEqual(literalTranslationKeys("labels.ts", source), ["Café", "Save!", "Open"]);
});

test("TSX checks static templates and nested calls but skips examples, methods and dynamic keys", () => {
  const source = `
    // t("Removed")
    const example = 't("Example")';
    other.t("Method");
    t("Prefix " + suffix);
    t(\`Count \${n}\`);
    const view = <p>{t(\`Ready\`)}{t(key, { label: t("Name") })}</p>;
  `;
  assert.deepEqual(literalTranslationKeys("view.tsx", source), ["Ready", "Name"]);
});

const sourceURL = new URL("../src/i18n/index.ts", import.meta.url);
const require = createRequire(sourceURL);
const code = ts.transpileModule(readFileSync(sourceURL, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
}).outputText;

async function load({
  saved = null,
  languages = ["en-US"],
  language = "en-US",
  blocked = false,
  server = false,
  offline = false,
} = {}) {
  const writes = [];
  let reloads = 0;
  const dictionaries = [];
  const context = {
    exports: {},
    require(path) {
      dictionaries.push(path);
      if (offline) throw new Error("Failed to load chunk");
      return require(path);
    },
  };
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
  await vm.runInNewContext(`(async () => {${code}\n})()`, context, { filename: "i18n/index.js" });
  return { api: context.exports, document: context.document, writes, dictionaries, reloads: () => reloads };
}

test("static export remains English and unknown keys fall back safely", async () => {
  const { api } = await load({ server: true });
  assert.equal(api.locale, "en");
  assert.equal(api.intlLocale, "en-US");
  assert.equal(api.t("Unknown {value}", { value: 3 }), "Unknown 3");
});

// ARTEX-V (Victorious fork): English is the only selectable UI language.
test("ARTEX-V offers English only", async () => {
  const { api } = await load();
  assert.equal(api.LOCALES.map((l) => l.code).join(","), "en");
  assert.equal(api.DEFAULT_LOCALE, "en");
});

test("saved preferences for other languages fall back to English", async () => {
  for (const saved of ["zh-CN", "zh-TW", "pt-BR", "fr", "es", "id", "tr", "vi"]) {
    const { api, document, dictionaries } = await load({ saved, languages: ["tr-TR"] });
    assert.equal(api.locale, "en");
    assert.equal(api.intlLocale, "en-US");
    assert.equal(document.documentElement.lang, "en");
    assert.equal(api.t("Language"), "Language");
    assert.deepEqual(dictionaries, []);
  }
});

test("browser languages other than English fall back to English", async () => {
  for (const tag of [
    "zh",
    "zh-CN",
    "ZH-cn",
    "zh-TW",
    "zh-Hant",
    "pt-BR",
    "fr-FR",
    "es-MX",
    "id-ID",
    "tr-TR",
    "vi-VN",
  ]) {
    assert.equal((await load({ languages: [tag] })).api.locale, "en");
  }
  assert.equal((await load({ saved: "invalid", languages: ["de-DE", "zh-CN"] })).api.locale, "en");
  assert.equal((await load({ blocked: true, languages: ["zh-CN"] })).api.locale, "en");
  assert.equal((await load({ languages: null, language: "fr-FR" })).api.locale, "en");
});

test("English lookups keep placeholder and prototype-key safety", async () => {
  const { api } = await load({ saved: "en" });
  assert.equal(api.t("{count} tasks", { count: 3 }), "3 tasks");
  assert.equal(api.t("Task #{id}", { id: 7 }), "Task #7");
  assert.equal(api.t("constructor"), "constructor");
  assert.equal(api.t("toString"), "toString");
  assert.equal(api.t("__proto__"), "__proto__");
  assert.equal(api.t("{count} tasks", Object.create({ count: 3 })), "{count} tasks");
});

test("switching to Spanish persists the locale and reloads once", async () => {
  const state = await load();
  state.api.setLocale("es");
  assert.deepEqual(state.writes, [["artex.locale", "es"]]);
  assert.equal(state.reloads(), 1);
});

test("switching persists the existing storage key and reloads once", async () => {
  const state = await load();
  state.api.setLocale("en");
  assert.equal(state.reloads(), 0);
  state.api.setLocale("zh-CN");
  assert.deepEqual(state.writes, [["artex.locale", "zh-CN"]]);
  assert.equal(state.reloads(), 1);
  const blocked = await load({ blocked: true });
  assert.doesNotThrow(() => blocked.api.setLocale("zh-CN"));
  assert.equal(blocked.reloads(), 1);
});

test("switching to Traditional Chinese persists the locale and reloads once", async () => {
  const state = await load();
  state.api.setLocale("zh-TW");
  assert.deepEqual(state.writes, [["artex.locale", "zh-TW"]]);
  assert.equal(state.reloads(), 1);
});

test("switching to Brazilian Portuguese persists the locale and reloads once", async () => {
  const state = await load();
  state.api.setLocale("pt-BR");
  assert.deepEqual(state.writes, [["artex.locale", "pt-BR"]]);
  assert.equal(state.reloads(), 1);
});

test("switching to French persists the locale and reloads once", async () => {
  const state = await load();
  state.api.setLocale("fr");
  assert.deepEqual(state.writes, [["artex.locale", "fr"]]);
  assert.equal(state.reloads(), 1);
});

test("only the active locale's dictionary is loaded", async () => {
  assert.deepEqual((await load({ server: true })).dictionaries, []);
  assert.deepEqual((await load({ saved: "en", languages: ["fr-FR"] })).dictionaries, []);
  const { LOCALES } = (await load()).api;
  for (const { code: saved } of LOCALES.filter((l) => l.code !== "en")) {
    const { api, dictionaries } = await load({ saved });
    assert.deepEqual(dictionaries, [`./locales/${saved}.json`]);
    assert.notEqual(api.t("Language"), "Language");
  }
});

test("a dictionary that fails to load leaves the UI in English", async () => {
  // ARTEX-V: a saved "fr" is not selectable, so the UI stays English and loads no dictionary.
  const { api, document, dictionaries } = await load({ saved: "fr", offline: true });
  assert.equal(api.locale, "en");
  assert.deepEqual(dictionaries, []);
  assert.equal(document.documentElement.lang, "en");
  assert.equal(api.t("Language"), "Language");
  assert.equal(api.t("{count} tasks", { count: 3 }), "3 tasks");
});
