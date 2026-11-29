import { formatCnpj } from './cnpj';
import { formatCpf } from './cpf';
import { parseAccessKey, type AccessKeyInfo } from './payments';

export interface Party {
  name: string;
  tradeName?: string;
  /** Formatted CNPJ/CPF, or the foreign id. */
  document?: string;
  stateRegistration?: string;
  address?: string;
  email?: string;
  phone?: string;
}

export interface FiscalItem {
  number: number;
  code: string;
  description: string;
  ncm?: string;
  cfop?: string;
  unit?: string;
  quantity: number;
  unitPrice: number;
  total: number;
  /** ICMS CST (regular regime) or CSOSN (Simples Nacional). */
  cst?: string;
  icms: number;
  ipi: number;
  pis: number;
  cofins: number;
}

export type ProtocolStatus = 'authorized' | 'denied' | 'other';

export interface Protocol {
  status: ProtocolStatus;
  code: string;
  reason: string;
  number?: string;
  receivedAt?: string;
}

export type FiscalWarning =
  | { code: 'keyInvalid' }
  | { code: 'keyMismatch'; field: 'issuer' | 'number' | 'protocol' }
  | { code: 'notAuthorized' }
  | { code: 'homologation' }
  | { code: 'totalMismatch'; items: number; declared: number };

export interface FiscalDocument {
  kind: 'nfe' | 'cte';
  key: string;
  keyInfo: AccessKeyInfo | null;
  model: string;
  number: string;
  series: string;
  issuedAt?: string;
  nature?: string;
  /** NF-e only: 0 = entry, 1 = exit. */
  operation?: 'entry' | 'exit';
  environment: 'production' | 'homologation';
  issuer: Party;
  recipient?: Party;
  /** CT-e parties besides the issuer: sender, shipper, receiver, recipient. */
  parties: { role: 'sender' | 'shipper' | 'receiver' | 'recipient'; party: Party }[];
  items: FiscalItem[];
  /** [field, value] pairs, in the order of the XML; zero values are omitted except the final total. */
  totals: [string, number][];
  payments: { method: string; amount: number }[];
  /** CT-e: origin → destination, freight components and cargo. */
  route?: { from: string; to: string };
  components: { name: string; value: number }[];
  cargo?: { product?: string; value: number };
  protocol?: Protocol;
  additionalInfo?: string;
  signed: boolean;
  warnings: FiscalWarning[];
}

export type FiscalResult = { ok: true; document: FiscalDocument } | { ok: false; error: 'xml' | 'unknown' };

const all = (root: Element | Document, name: string): Element[] => Array.from(root.getElementsByTagNameNS('*', name));
const first = (root: Element | Document | undefined, name: string): Element | undefined =>
  root ? all(root, name)[0] : undefined;
/** Text of the first descendant with that name: "emit/xNome" walks direct children. */
function text(root: Element | undefined, path: string): string | undefined {
  let node: Element | undefined = root;

  for (const name of path.split('/')) {
    node = node ? Array.from(node.children).find((child) => child.localName === name) : undefined;
  }

  return node?.textContent.trim() || undefined;
}
const deep = (root: Element | undefined, name: string): string | undefined =>
  first(root, name)?.textContent.trim() || undefined;
const amount = (value: string | undefined): number => (value ? Number(value) || 0 : 0);

function document(value: Element | undefined): string | undefined {
  const cnpj = text(value, 'CNPJ');
  const cpf = text(value, 'CPF');

  return cnpj ? formatCnpj(cnpj) : cpf ? formatCpf(cpf) : text(value, 'idEstrangeiro');
}

function party(element: Element | undefined): Party | undefined {
  if (!element) {
    return undefined;
  }

  const address = Array.from(element.children).find((child) => /^ender/.test(child.localName));
  const line = address
    ? [
        [text(address, 'xLgr'), text(address, 'nro')].filter(Boolean).join(', '),
        text(address, 'xCpl'),
        text(address, 'xBairro'),
        [text(address, 'xMun'), text(address, 'UF')].filter(Boolean).join('/'),
        text(address, 'CEP')?.replace(/^(\d{5})(\d{3})$/, '$1-$2'),
      ]
        .filter(Boolean)
        .join(' · ')
    : undefined;

  return {
    name: text(element, 'xNome') ?? '',
    tradeName: text(element, 'xFant'),
    document: document(element),
    stateRegistration: text(element, 'IE'),
    address: line || undefined,
    email: text(element, 'email'),
    phone: text(element, 'fone') ?? (address && text(address, 'fone')),
  };
}

function protocol(root: Document): Protocol | undefined {
  const info = first(first(root, 'protNFe') ?? first(root, 'protCTe'), 'infProt');

  if (!info) {
    return undefined;
  }

  const code = text(info, 'cStat') ?? '';

  return {
    // 100 authorized, 150 authorized out of time; 110/301/302/303 denied (denegada).
    status: ['100', '150'].includes(code)
      ? 'authorized'
      : ['110', '301', '302', '303'].includes(code)
        ? 'denied'
        : 'other',
    code,
    reason: text(info, 'xMotivo') ?? '',
    number: text(info, 'nProt'),
    receivedAt: text(info, 'dhRecbto'),
  };
}

const NFE_TOTALS = [
  'vProd',
  'vDesc',
  'vFrete',
  'vSeg',
  'vOutro',
  'vII',
  'vIPI',
  'vBC',
  'vICMS',
  'vST',
  'vFCP',
  'vPIS',
  'vCOFINS',
  'vTotTrib',
];

function nfe(root: Document, info: Element): FiscalDocument {
  const ide = first(info, 'ide');
  const items = all(info, 'det').map((det): FiscalItem => {
    const prod = first(det, 'prod');
    const tax = first(det, 'imposto');
    const icms = first(tax, 'ICMS');

    return {
      number: Number(det.getAttribute('nItem')) || 0,
      code: text(prod, 'cProd') ?? '',
      description: text(prod, 'xProd') ?? '',
      ncm: text(prod, 'NCM'),
      cfop: text(prod, 'CFOP'),
      unit: text(prod, 'uCom'),
      quantity: amount(text(prod, 'qCom')),
      unitPrice: amount(text(prod, 'vUnCom')),
      total: amount(text(prod, 'vProd')),
      cst: deep(icms, 'CST') ?? deep(icms, 'CSOSN'),
      icms: amount(deep(icms, 'vICMS')),
      ipi: amount(deep(first(tax, 'IPI'), 'vIPI')),
      pis: amount(deep(first(tax, 'PIS'), 'vPIS')),
      cofins: amount(deep(first(tax, 'COFINS'), 'vCOFINS')),
    };
  });
  const totalsNode = first(info, 'ICMSTot');
  const totals: [string, number][] = NFE_TOTALS.map((field): [string, number] => [
    field,
    amount(text(totalsNode, field)),
  ]).filter(([field, value]) => value !== 0 || field === 'vProd');
  const declared = amount(text(totalsNode, 'vProd'));
  const sum = items.reduce((total, item) => total + item.total, 0);
  const warnings: FiscalWarning[] = [];

  totals.push(['vNF', amount(text(totalsNode, 'vNF'))]);
  if (totalsNode && Math.abs(sum - declared) > 0.009) {
    warnings.push({ code: 'totalMismatch', items: Math.round(sum * 100) / 100, declared });
  }

  return {
    kind: 'nfe',
    key: '',
    keyInfo: null,
    model: text(ide, 'mod') ?? '55',
    number: text(ide, 'nNF') ?? '',
    series: text(ide, 'serie') ?? '',
    issuedAt: text(ide, 'dhEmi') ?? text(ide, 'dEmi'),
    nature: text(ide, 'natOp'),
    operation: text(ide, 'tpNF') === '0' ? 'entry' : text(ide, 'tpNF') === '1' ? 'exit' : undefined,
    environment: text(ide, 'tpAmb') === '2' ? 'homologation' : 'production',
    issuer: party(first(info, 'emit')) ?? { name: '' },
    recipient: party(first(info, 'dest')),
    parties: [],
    items,
    totals,
    payments: all(info, 'detPag').map((payment) => ({
      method: text(payment, 'tPag') ?? '',
      amount: amount(text(payment, 'vPag')),
    })),
    components: [],
    protocol: protocol(root),
    additionalInfo: deep(first(info, 'infAdic'), 'infCpl'),
    signed: Boolean(first(root, 'Signature')),
    warnings,
  };
}

function cte(root: Document, info: Element): FiscalDocument {
  const ide = first(info, 'ide');
  const prest = first(info, 'vPrest');
  const roles = [
    ['sender', 'rem'],
    ['shipper', 'exped'],
    ['receiver', 'receb'],
    ['recipient', 'dest'],
  ] as const;
  const cargo = first(info, 'infCarga');

  return {
    kind: 'cte',
    key: '',
    keyInfo: null,
    model: text(ide, 'mod') ?? '57',
    number: text(ide, 'nCT') ?? '',
    series: text(ide, 'serie') ?? '',
    issuedAt: text(ide, 'dhEmi'),
    nature: text(ide, 'natOp'),
    environment: text(ide, 'tpAmb') === '2' ? 'homologation' : 'production',
    issuer: party(first(info, 'emit')) ?? { name: '' },
    recipient: undefined,
    parties: roles.flatMap(([role, tag]) => {
      const value = party(Array.from(info.children).find((child) => child.localName === tag));

      return value ? [{ role, party: value }] : [];
    }),
    items: [],
    totals: [
      ['vTPrest', amount(text(prest, 'vTPrest'))],
      ['vRec', amount(text(prest, 'vRec'))],
      ['vICMS', amount(deep(first(info, 'imp'), 'vICMS'))],
    ],
    payments: [],
    route: ide && {
      from: [text(ide, 'xMunIni'), text(ide, 'UFIni')].filter(Boolean).join('/'),
      to: [text(ide, 'xMunFim'), text(ide, 'UFFim')].filter(Boolean).join('/'),
    },
    components: prest
      ? all(prest, 'Comp').map((comp) => ({ name: text(comp, 'xNome') ?? '', value: amount(text(comp, 'vComp')) }))
      : [],
    cargo: cargo && { product: text(cargo, 'proPred'), value: amount(text(cargo, 'vCarga')) },
    protocol: protocol(root),
    additionalInfo: deep(first(info, 'compl'), 'xObs'),
    signed: Boolean(first(root, 'Signature')),
    warnings: [],
  };
}

/** Reads an NF-e/NFC-e or CT-e XML (with or without the authorization protocol). The signature is not verified. */
export function parseFiscalXml(xml: string): FiscalResult {
  const root = new DOMParser().parseFromString(xml.trim(), 'application/xml');

  if (!xml.trim() || root.getElementsByTagName('parsererror').length > 0) {
    return { ok: false, error: 'xml' };
  }

  const nfeInfo = first(root, 'infNFe');
  const cteInfo = first(root, 'infCte');
  const info = nfeInfo ?? cteInfo;

  if (!info) {
    return { ok: false, error: 'unknown' };
  }

  const doc = nfeInfo ? nfe(root, nfeInfo) : cte(root, info);
  const key = (info.getAttribute('Id') ?? '').replace(/^(NFe|CTe)/, '');
  const keyInfo = parseAccessKey(key);
  const issuerDocument = text(first(info, 'emit'), 'CNPJ');
  const protocolKey = deep(first(root, 'protNFe') ?? first(root, 'protCTe'), nfeInfo ? 'chNFe' : 'chCTe');

  doc.key = key;
  doc.keyInfo = keyInfo;
  if (!keyInfo) {
    doc.warnings.unshift({ code: 'keyInvalid' });
  } else {
    if (issuerDocument && keyInfo.cnpj !== issuerDocument) {
      doc.warnings.unshift({ code: 'keyMismatch', field: 'issuer' });
    }
    if (doc.number && keyInfo.number !== Number(doc.number)) {
      doc.warnings.unshift({ code: 'keyMismatch', field: 'number' });
    }
  }
  if (protocolKey && protocolKey !== key) {
    doc.warnings.unshift({ code: 'keyMismatch', field: 'protocol' });
  }
  if (doc.protocol?.status !== 'authorized') {
    doc.warnings.unshift({ code: 'notAuthorized' });
  }
  if (doc.environment === 'homologation') {
    doc.warnings.unshift({ code: 'homologation' });
  }

  return { ok: true, document: doc };
}
