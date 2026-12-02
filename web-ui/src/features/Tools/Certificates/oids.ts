/** Object identifiers seen in X.509 certificates and requests. Names are language-neutral standard terms. */

export const Oid = {
  rsaEncryption: '1.2.840.113549.1.1.1',
  rsaPss: '1.2.840.113549.1.1.10',
  ecPublicKey: '1.2.840.10045.2.1',
  ed25519: '1.3.101.112',
  ed448: '1.3.101.113',
  x25519: '1.3.101.110',
  dsa: '1.2.840.10040.4.1',
  commonName: '2.5.4.3',
  subjectAltName: '2.5.29.17',
  keyUsage: '2.5.29.15',
  basicConstraints: '2.5.29.19',
  extKeyUsage: '2.5.29.37',
  subjectKeyId: '2.5.29.14',
  authorityKeyId: '2.5.29.35',
  crlDistribution: '2.5.29.31',
  certificatePolicies: '2.5.29.32',
  authorityInfoAccess: '1.3.6.1.5.5.7.1.1',
  nameConstraints: '2.5.29.30',
  extensionRequest: '1.2.840.113549.1.9.14',
  sct: '1.3.6.1.4.1.11129.2.4.2',
  ocspNoCheck: '1.3.6.1.5.5.7.48.1.5',
  ocsp: '1.3.6.1.5.5.7.48.1',
  caIssuers: '1.3.6.1.5.5.7.48.2',
  serverAuth: '1.3.6.1.5.5.7.3.1',
} as const;

const names: Record<string, string> = {
  // Distinguished name attributes
  '2.5.4.3': 'commonName',
  '2.5.4.4': 'surname',
  '2.5.4.5': 'serialNumber',
  '2.5.4.6': 'countryName',
  '2.5.4.7': 'localityName',
  '2.5.4.8': 'stateOrProvinceName',
  '2.5.4.9': 'streetAddress',
  '2.5.4.10': 'organizationName',
  '2.5.4.11': 'organizationalUnitName',
  '2.5.4.12': 'title',
  '2.5.4.13': 'description',
  '2.5.4.15': 'businessCategory',
  '2.5.4.17': 'postalCode',
  '2.5.4.42': 'givenName',
  '2.5.4.97': 'organizationIdentifier',
  '1.2.840.113549.1.9.1': 'emailAddress',
  '0.9.2342.19200300.100.1.25': 'domainComponent',
  '0.9.2342.19200300.100.1.1': 'userId',
  '1.3.6.1.4.1.311.60.2.1.3': 'jurisdictionCountry',
  '1.3.6.1.4.1.311.60.2.1.2': 'jurisdictionState',
  '1.3.6.1.4.1.311.60.2.1.1': 'jurisdictionLocality',
  // Public key algorithms
  [Oid.rsaEncryption]: 'RSA',
  [Oid.rsaPss]: 'RSASSA-PSS',
  [Oid.ecPublicKey]: 'EC',
  [Oid.ed25519]: 'Ed25519',
  [Oid.ed448]: 'Ed448',
  [Oid.x25519]: 'X25519',
  [Oid.dsa]: 'DSA',
  // Curves
  '1.2.840.10045.3.1.7': 'P-256',
  '1.3.132.0.34': 'P-384',
  '1.3.132.0.35': 'P-521',
  '1.3.132.0.10': 'secp256k1',
  '1.3.36.3.3.2.8.1.1.7': 'brainpoolP256r1',
  '1.3.36.3.3.2.8.1.1.11': 'brainpoolP384r1',
  // Signature algorithms
  '1.2.840.113549.1.1.2': 'md2WithRSAEncryption',
  '1.2.840.113549.1.1.4': 'md5WithRSAEncryption',
  '1.2.840.113549.1.1.5': 'sha1WithRSAEncryption',
  '1.2.840.113549.1.1.11': 'sha256WithRSAEncryption',
  '1.2.840.113549.1.1.12': 'sha384WithRSAEncryption',
  '1.2.840.113549.1.1.13': 'sha512WithRSAEncryption',
  '1.2.840.113549.1.1.14': 'sha224WithRSAEncryption',
  '1.2.840.10045.4.1': 'ecdsa-with-SHA1',
  '1.2.840.10045.4.3.1': 'ecdsa-with-SHA224',
  '1.2.840.10045.4.3.2': 'ecdsa-with-SHA256',
  '1.2.840.10045.4.3.3': 'ecdsa-with-SHA384',
  '1.2.840.10045.4.3.4': 'ecdsa-with-SHA512',
  '1.2.840.10040.4.3': 'dsa-with-sha1',
  '2.16.840.1.101.3.4.3.2': 'dsa-with-sha256',
  '1.3.14.3.2.29': 'sha1WithRSASignature',
  // Hashes (inside RSASSA-PSS parameters)
  '1.3.14.3.2.26': 'SHA-1',
  '2.16.840.1.101.3.4.2.1': 'SHA-256',
  '2.16.840.1.101.3.4.2.2': 'SHA-384',
  '2.16.840.1.101.3.4.2.3': 'SHA-512',
  '1.2.840.113549.1.1.8': 'MGF1',
  // Extensions
  [Oid.subjectKeyId]: 'subjectKeyIdentifier',
  [Oid.keyUsage]: 'keyUsage',
  [Oid.subjectAltName]: 'subjectAltName',
  '2.5.29.18': 'issuerAltName',
  [Oid.basicConstraints]: 'basicConstraints',
  [Oid.nameConstraints]: 'nameConstraints',
  [Oid.crlDistribution]: 'cRLDistributionPoints',
  [Oid.certificatePolicies]: 'certificatePolicies',
  '2.5.29.33': 'policyMappings',
  [Oid.authorityKeyId]: 'authorityKeyIdentifier',
  '2.5.29.36': 'policyConstraints',
  [Oid.extKeyUsage]: 'extendedKeyUsage',
  '2.5.29.46': 'freshestCRL',
  [Oid.authorityInfoAccess]: 'authorityInfoAccess',
  '1.3.6.1.5.5.7.1.11': 'subjectInfoAccess',
  [Oid.sct]: 'signedCertificateTimestamps',
  '1.3.6.1.4.1.11129.2.4.3': 'ctPoison',
  '1.3.6.1.5.5.7.1.24': 'tlsFeature',
  '2.16.840.1.113730.1.1': 'netscapeCertType',
  '1.3.6.1.4.1.311.20.2': 'microsoftCertificateTemplate',
  [Oid.extensionRequest]: 'extensionRequest',
  '1.2.840.113549.1.9.7': 'challengePassword',
  // Extended key usages
  [Oid.serverAuth]: 'serverAuth',
  '1.3.6.1.5.5.7.3.2': 'clientAuth',
  '1.3.6.1.5.5.7.3.3': 'codeSigning',
  '1.3.6.1.5.5.7.3.4': 'emailProtection',
  '1.3.6.1.5.5.7.3.8': 'timeStamping',
  '1.3.6.1.5.5.7.3.9': 'OCSPSigning',
  '2.5.29.37.0': 'anyExtendedKeyUsage',
  '1.3.6.1.4.1.311.10.3.4': 'microsoftEncryptedFileSystem',
  '1.3.6.1.4.1.311.20.2.2': 'microsoftSmartcardLogon',
  // Access methods
  [Oid.ocsp]: 'OCSP',
  [Oid.caIssuers]: 'caIssuers',
  // Policies
  '2.23.140.1.2.1': 'domainValidated',
  '2.23.140.1.2.2': 'organizationValidated',
  '2.23.140.1.2.3': 'individualValidated',
  '2.23.140.1.1': 'extendedValidation',
  '2.5.29.32.0': 'anyPolicy',
  // Other names used in subjectAltName (ICP-Brasil, Microsoft)
  '2.16.76.1.3.1': 'ICP-Brasil: birth date, CPF, voter ID and RG of the holder',
  '2.16.76.1.3.2': 'ICP-Brasil: name of the responsible person',
  '2.16.76.1.3.3': 'ICP-Brasil: CNPJ',
  '2.16.76.1.3.4': 'ICP-Brasil: birth date, CPF and RG of the responsible person',
  '2.16.76.1.3.5': 'ICP-Brasil: voter ID',
  '2.16.76.1.3.6': 'ICP-Brasil: CEI',
  '2.16.76.1.3.7': 'ICP-Brasil: CEI of the company',
  '2.16.76.1.3.8': 'ICP-Brasil: company name',
  '1.3.6.1.4.1.311.20.2.3': 'userPrincipalName',
};

/** Short forms used when printing a distinguished name (RFC 4514 plus common extras). */
const shortNames: Record<string, string> = {
  commonName: 'CN',
  surname: 'SN',
  serialNumber: 'serialNumber',
  countryName: 'C',
  localityName: 'L',
  stateOrProvinceName: 'ST',
  streetAddress: 'STREET',
  organizationName: 'O',
  organizationalUnitName: 'OU',
  givenName: 'GN',
  domainComponent: 'DC',
  userId: 'UID',
  emailAddress: 'emailAddress',
  title: 'title',
  postalCode: 'postalCode',
  organizationIdentifier: 'organizationIdentifier',
  businessCategory: 'businessCategory',
};

export function oidName(oid: string): string | undefined {
  return names[oid];
}

/** "name (1.2.3)" when known, otherwise the dotted OID. */
export function describeOid(oid: string): string {
  const name = names[oid];

  return name ? `${name} (${oid})` : oid;
}

export function shortAttributeName(oid: string): string {
  const name = names[oid];

  return (name ? shortNames[name] : undefined) ?? name ?? oid;
}
