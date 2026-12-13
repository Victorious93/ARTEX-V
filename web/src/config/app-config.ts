import { t } from "@/i18n";

import packageJson from "../../package.json";

const currentYear = new Date().getFullYear();

export const APP_CONFIG = {
  name: "ARTEX-V",
  version: packageJson.version,
  copyright: `© ${currentYear}, ARTEX-V. Fork of ARTEX (AGPL-3.0).`,
  meta: {
    title: "ARTEX-V — Autonomous Penetration Testing Console",
    description: t("Console for the LLM-driven autonomous penetration testing system"),
  },
};
