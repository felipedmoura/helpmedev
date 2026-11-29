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

// Tokens, hashes, JSON
export { decodeJwt, tokenStatus } from '../../../web-ui/src/features/Tools/JwtDecoder/jwt';
export { computeHash, encodeDigest, hashAlgorithms } from '../../../web-ui/src/features/Tools/HashGenerator/hash';
export { formatJson, locateError } from '../../../web-ui/src/features/Tools/JsonFormatter/format';
