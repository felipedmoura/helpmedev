import type { i18n as I18n } from 'i18next';

import { locales } from '_enums/Locale';
import type { ToolCategory } from '_enums/Tool/ToolCategory';
import { toolCategories } from '_enums/Tool/ToolCategory';
import { base64Codec } from '_features/Tools/Base64Codec/manifest';
import { dnsLookup } from '_features/Tools/DnsLookup/manifest';
import { cepLookup, cnpjLookup } from '_features/Tools/BrLookup/manifest';
import { domainRdap } from '_features/Tools/DomainRdap/manifest';
import { reverseDns } from '_features/Tools/ReverseDns/manifest';
import { emailAuth } from '_features/Tools/EmailAuth/manifest';
import { webInspect } from '_features/Tools/WebInspect/manifest';
import { tlsCheck } from '_features/Tools/TlsCheck/manifest';
import { siteFiles } from '_features/Tools/SiteFiles/manifest';
import { hashGenerator } from '_features/Tools/HashGenerator/manifest';
import { jsonFormatter } from '_features/Tools/JsonFormatter/manifest';
import { jwtDecoder } from '_features/Tools/JwtDecoder/manifest';
import { markdownPreview } from '_features/Tools/Markdown/manifest';
import { regexTester } from '_features/Tools/RegexTester/manifest';
import { timestampConverter } from '_features/Tools/TimestampConverter/manifest';
import { toolNamespace, type ToolManifest } from '_features/Tools/types';
import { urlCodec } from '_features/Tools/UrlCodec/manifest';
import { uuidGenerator } from '_features/Tools/UuidGenerator/manifest';
import { certificateTools } from '_features/Tools/Certificates/manifests';
import { developerTools } from '_features/Tools/Developer/manifests';
import { dateTools } from '_features/Tools/Dates/manifests';
import { documentTools } from '_features/Tools/Documents/manifests';
import { identityTools } from '_features/Tools/Identity/manifests';
import { geometryTools, mathTools } from '_features/Tools/Math/manifests';
import { miscTools } from '_features/Tools/Misc/manifests';
import { stringTools } from '_features/Tools/Strings/manifests';
import { llmTools } from '_features/Tools/Llm/manifests';

/**
 * Registered tools, in display order within their category.
 * To add a tool: create its folder with a manifest and add it here.
 */
export const tools: readonly ToolManifest[] = [
  jsonFormatter,
  base64Codec,
  urlCodec,
  uuidGenerator,
  timestampConverter,
  regexTester,
  jwtDecoder,
  markdownPreview,
  hashGenerator,
  ...developerTools,
  ...certificateTools,
  ...documentTools,
  ...identityTools,
  ...miscTools,
  ...stringTools,
  ...mathTools,
  ...geometryTools,
  ...dateTools,
  dnsLookup,
  emailAuth,
  webInspect,
  tlsCheck,
  siteFiles,
  domainRdap,
  cepLookup,
  cnpjLookup,
  reverseDns,
  ...llmTools,
];

export function findTool(id: string | undefined): ToolManifest | undefined {
  return tools.find((tool) => tool.id === id);
}

export function toolsInCategory(category: ToolCategory): ToolManifest[] {
  return tools.filter((tool) => tool.category === category);
}

/** Categories that currently have at least one tool, in display order. */
export const categoriesInUse: ToolCategory[] = toolCategories.filter(
  (category) => toolsInCategory(category).length > 0,
);

export function registerToolTranslations(i18n: I18n): void {
  for (const tool of tools) {
    for (const locale of locales) {
      i18n.addResourceBundle(locale, toolNamespace(tool.id), tool.messages[locale], true, true);
    }
  }
}
