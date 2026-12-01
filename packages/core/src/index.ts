/**
 * Public API of @helpmedev/core. Everything here is re-exported from the web UI's tool logic, which stays the
 * single source of truth (ADR 0018). Add a function to this file to make it public.
 */
// Brazilian documents
export { formatCpf, generateCpf, isValidCpf } from '../../../web-ui/src/features/Tools/Documents/cpf';
export { formatCnpj, generateCnpj, isValidCnpj, normalizeCnpj } from '../../../web-ui/src/features/Tools/Documents/cnpj';
export { formatPis, generatePis, isValidPis } from '../../../web-ui/src/features/Tools/Documents/pis';
export { generateCnh, isValidCnh } from '../../../web-ui/src/features/Tools/Documents/cnh';
export { generateRenavam, isValidRenavam } from '../../../web-ui/src/features/Tools/Documents/renavam';
export { formatCep, generateCep, ufOfCep } from '../../../web-ui/src/features/Tools/Documents/cep';
export { formatVoterId, generateVoterId, isValidVoterId } from '../../../web-ui/src/features/Tools/Documents/voterId';
export { maskDocument, maskDocuments, type MaskMode } from '../../../web-ui/src/features/Tools/Documents/mask';

// Pix, boleto, fiscal keys, CNS
export {
  accessKeyCheckDigit,
  buildPix,
  crc16,
  generateAccessKey,
  generateBoleto,
  generateCns,
  isValidCns,
  parseAccessKey,
  parseBoleto,
  parsePix,
  type AccessKeyInfo,
  type BoletoInfo,
  type PixInfo,
  type PixInput,
} from '../../../web-ui/src/features/Tools/Documents/payments';

// Dates
export { addBusinessDays, brazilianHolidays, businessDaysBetween, easterSunday } from '../../../web-ui/src/features/Tools/Dates/holidays';
export { dateDifference, daysBetween, parseIsoDate, shiftDate, toIsoDate } from '../../../web-ui/src/features/Tools/Dates/dates';
export { explainField, nextRuns, parseCron, type CronSchedule } from '../../../web-ui/src/features/Tools/Developer/cron';

// Developer utilities
export { analyzeCsp } from '../../../web-ui/src/features/Tools/Developer/csp';
export { parseCurl, renderCurl, shellSplit, type CurlTarget, type ParsedCurl } from '../../../web-ui/src/features/Tools/Developer/curl';
export { csvToJson, jsonToCsv, jsonToYaml, parseCsv, yamlToJson } from '../../../web-ui/src/features/Tools/Developer/convert';
export { diffLines, toUnifiedDiff } from '../../../web-ui/src/features/Tools/Developer/diff';
export { escapeText, type EscapeFormat } from '../../../web-ui/src/features/Tools/Developer/escape';
export { convertIdentifiers, slugify, splitWords, toIdentifier, type IdentifierStyle } from '../../../web-ui/src/features/Tools/Developer/identifiers';
export { formatSql } from '../../../web-ui/src/features/Tools/Developer/markup';
export { jsonToTypes, type TypeTarget } from '../../../web-ui/src/features/Tools/Developer/types';
export { contrastRatio, formatColors, parseColor, rgbToHsl, rgbToOklch, wcagLevels } from '../../../web-ui/src/features/Tools/Developer/color';
export { cidr, formatIpv4, formatIpv6, parseIpv4, parseIpv6, permissionsToOctal, permissionsToSymbolic } from '../../../web-ui/src/features/Tools/Developer/network';
export { convertDataSize, parseInBase, toBase } from '../../../web-ui/src/features/Tools/Developer/numbers';
export { ksuid, nanoId, ulid } from '../../../web-ui/src/features/Tools/Developer/ids';
export { base32Decode, base32Encode, hotp, otpauthUri, randomSecret, totp } from '../../../web-ui/src/features/Tools/Developer/totp';
export { analyzeDkim, analyzeDmarc, analyzeSpf } from '../../../web-ui/src/features/Tools/EmailAuth/emailAuth';
export { analyze as analyzeSemver, compare as compareVersions, parseRange, parseVersion, satisfies, type Dialect } from '../../../web-ui/src/features/Tools/Developer/semver';
export { composeToRun, runToCompose } from '../../../web-ui/src/features/Tools/Developer/docker';
export { redact, redactGroups, type RedactGroup, type RedactResult } from '../../../web-ui/src/features/Tools/Developer/redact';
export { decodeLayers, type Decoded } from '../../../web-ui/src/features/Tools/Developer/decode';
export { parseExplain, type ExplainPlan, type PlanNode } from '../../../web-ui/src/features/Tools/Developer/explain';
export { filterEntries as filterHarEntries, parseHar, sanitizeHar, type HarEntry, type HarSummary } from '../../../web-ui/src/features/Tools/Developer/har';
export { filterLogs, parseLogfmt, parseLogs, topMessages, type LogEntry } from '../../../web-ui/src/features/Tools/Developer/logs';
export { parseCreateTable } from '../../../web-ui/src/features/Tools/Developer/laravel/ddl';
export { tableFromJson } from '../../../web-ui/src/features/Tools/Developer/laravel/fromJson';
export { generateAll as generateLaravel, type GeneratedFile } from '../../../web-ui/src/features/Tools/Developer/laravel/generate';
export { cleanText, findSpecialChars, type SpecialChar } from '../../../web-ui/src/features/Tools/Strings/invisible';
export { fromZonedTime, isDaylightSaving, offsetMinutes, viewIn } from '../../../web-ui/src/features/Tools/Dates/timezones';

// Tokens, hashes, JSON
export { decodeJwt, tokenStatus } from '../../../web-ui/src/features/Tools/JwtDecoder/jwt';
export { verifyJwt, SUPPORTED_ALGORITHMS as jwtAlgorithms, type VerifyFailure, type VerifyResult } from '../../../web-ui/src/features/Tools/JwtDecoder/verify';
export { markdownToHtml } from '../../../web-ui/src/features/Tools/Markdown/html';
export { computeHash, encodeDigest, hashAlgorithms } from '../../../web-ui/src/features/Tools/HashGenerator/hash';
export { formatJson, locateError } from '../../../web-ui/src/features/Tools/JsonFormatter/format';

// Agent tools (ADR 0022): the same catalog as WebMCP, with JSON Schemas and the call envelope, plus the MCP server
export { agentCatalogVersion, agentGuide, agentToolDescriptors, findAgentTool, localAgentTools as agentTools } from '../../../web-ui/src/features/Agents/catalog';
export {
  AgentErrorCode,
  AgentToolError,
  type AgentCallResult,
  type AgentError,
  type AgentTool,
  type AgentToolDescriptor,
  type JsonSchema,
} from '../../../web-ui/src/features/Agents/contract';
export { executeAgentTool } from '../../../web-ui/src/features/Agents/execute';
export { agentPrompts, type AgentPrompt } from '../../../web-ui/src/features/Agents/prompts';
export { validateInput } from '../../../web-ui/src/features/Agents/validate';
export { createMcpServer, MCP_PROTOCOL_VERSION, MCP_SUPPORTED_VERSIONS, type JsonRpcResponse, type McpServerOptions } from './mcp';

// LLM cost estimates (list prices, see pricingAsOf)
export {
  claudeModels,
  estimateCost,
  findModelPrice,
  formatUsd,
  pricingAsOf,
  type ModelPrice,
  type TokenUsage,
} from '../../../web-ui/src/utils/llm/pricing';

// The site's tool search, so benchmarks can use it as the lexical baseline (ADR 0026)
export { rankTools, searchTools, type SearchableText, type SearchableTool } from '../../../web-ui/src/features/Catalog/search';
export { rankBm25, tokenize, type Bm25Document } from '../../../web-ui/src/features/Catalog/bm25';
export { buildCorpus, embeddingText, type Corpus, type CorpusEntry } from '../../../web-ui/src/features/Catalog/corpus';
