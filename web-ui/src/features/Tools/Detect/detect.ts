/**
 * Guesses which tool can work with a pasted text. Pure and conservative: only recognizable formats match,
 * so ordinary search terms never trigger a suggestion. Results are ranked, most specific first.
 */
export function detectTools(raw: string): string[] {
  const text = raw.trim();

  if (text.length < 4) {
    return [];
  }

  const hits: string[] = [];
  const add = (...ids: string[]) => {
    for (const id of ids) {
      if (!hits.includes(id)) {
        hits.push(id);
      }
    }
  };
  if (/[\u200B-\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF\u00A0]/.test(raw)) {
    add('invisible-characters');
  }
  const digits = text.replace(/[\s.\-/]/g, '');

  if (/^eyJ[\w-]+\.eyJ[\w-]+\.[\w-]*$/.test(text)) {
    add('jwt-decoder');
  }
  if (/^000201[0-9A-Za-z.@:/\-+ *]*6304[0-9A-Fa-f]{4}$/.test(text)) {
    add('pix-decoder');
  }
  if (/^\d{47,48}$/.test(digits) && /^[\d\s.]+$/.test(text)) {
    add('boleto-validator');
  }
  if (/^\d{44}$/.test(digits) && /^[\d\s.]+$/.test(text)) {
    add('nfe-access-key-validator');
  }
  if (/^\d{3}\.?\d{3}\.?\d{3}-?\d{2}$/.test(text)) {
    add('cpf-validator');
  }
  if (/^[0-9A-Za-z]{2}\.?[0-9A-Za-z]{3}\.?[0-9A-Za-z]{3}\/?[0-9A-Za-z]{4}-?\d{2}$/.test(text) && /\d/.test(text)) {
    add('cnpj-validator', 'cnpj-lookup');
  }
  if (/^\d{5}-\d{3}$/.test(text)) {
    add('cep-lookup');
  }
  if (/^\d{10}$|^\d{13}$/.test(text)) {
    add('timestamp-converter');
  }
  if (/^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:?\d{2})?)?$/.test(text)) {
    add('timestamp-converter');
  }
  if (/^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(text) && text.startsWith('#')) {
    add('color-converter');
  }
  if (/^(rgb|hsl)a?\(/i.test(text)) {
    add('color-converter');
  }
  if (/^(\d{1,3}\.){3}\d{1,3}(\/\d{1,2})?$/.test(text) || /^[0-9a-f:]*:[0-9a-f:]*(\/\d{1,3})?$/i.test(text)) {
    add('cidr-calculator', 'reverse-dns');
  }
  if (
    /^(@\w+|([\d*/,\-?A-Za-z]+\s+){4}[\d*/,\-?A-Za-z]+)$/.test(text) &&
    /[*/]|@/.test(text) &&
    text.split(/\s+/).length <= 5
  ) {
    add('cron-explainer');
  }
  if (/^(sudo\s+)?docker\s+(container\s+)?run\s/.test(text)) {
    add('docker-compose-converter');
  }
  // Only public certificate material is handed to other tools through the URL; private keys are never forwarded.
  if (/^-----BEGIN CERTIFICATE REQUEST-----/.test(text)) {
    add('csr-decoder');
  }
  if (/^-----BEGIN (TRUSTED |X509 )?CERTIFICATE-----/.test(text)) {
    add('certificate-decoder', 'certificate-chain');
  }
  if (
    /AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{30,}|xox[abprs]-|-----BEGIN [A-Z ]*PRIVATE KEY|sk_live_|(password|secret|token)\s*[=:]/i.test(
      text,
    )
  ) {
    add('redactor');
  }
  if (/^curl\s/.test(text)) {
    add('curl-converter');
  }
  if (
    /^(content-security-policy(-report-only)?:\s*)?(default|script|style|img|connect|frame|object|base)-(src|uri|ancestors)\s/i.test(
      text,
    )
  ) {
    add('csp-analyzer');
  }
  if (
    /^\[\d{4}-\d{2}-\d{2}[ T][\d:]+\] [\w-]+\.[A-Z]+: /m.test(text) ||
    text.split('\n').filter((line) => /^\s*\{.*\}\s*$/.test(line)).length >= 2
  ) {
    add('log-viewer');
  }
  if (/^[{[]/.test(text)) {
    try {
      JSON.parse(text);
      if (/^\{\s*"log"\s*:/.test(text)) {
        add('har-analyzer');
      }
      add('json-formatter', 'json-to-types', 'jsonpath', 'json-schema', 'yaml-json');
    } catch {
      // Not JSON: leave it to the other detectors.
    }
  }
  if (/\(cost=[\d.]+\.\.[\d.]+ rows=\d+|"Node Type":\s*"/.test(text)) {
    add('postgres-explain');
  }
  if (/^\s*(select|insert\s+into|update|delete\s+from|with|create\s+table)\b/i.test(text)) {
    add('sql-formatter');
    if (/^\s*create\s+table\b/i.test(text)) {
      add('laravel-kit');
    }
  }
  if (/^<\?xml|^<[A-Za-z][\w:-]*[\s>/]/.test(text) && text.endsWith('>')) {
    if (/<infNFe\b|<infCte\b/.test(text)) {
      add('nfe-xml-viewer');
    }
    add('xml-formatter');
  }
  if (/%[0-9A-Fa-f]{2}/.test(text) || /^https?:\/\//i.test(text)) {
    add('url-encoder');
  }
  if (/^H4sI|^eJ[wxy]|^(0x)?(1f8b|789c)/i.test(text) || /^(%[0-9A-Fa-f]{2}){6,}/.test(text)) {
    add('decode-anything');
  }
  if (/^[A-Za-z0-9+/_-]{16,}={0,2}$/.test(text) && !/^[a-f0-9]+$/i.test(text) && !/^\d+$/.test(text)) {
    add('base64', 'decode-anything');
  }
  if (/^[\w.-]+:\s.+$/m.test(text) && text.includes('\n') && !/^[{[<]/.test(text)) {
    add('yaml-json');
  }

  return hits;
}
