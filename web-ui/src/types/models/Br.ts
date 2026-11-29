export type BrLookupOutcome = 'found' | 'not_found';

export interface CepResult {
  outcome: BrLookupOutcome;
  cep: string;
  cached: boolean;
  state: string | null;
  city: string | null;
  neighborhood: string | null;
  street: string | null;
  ibge_city: string | null;
  latitude: string | null;
  longitude: string | null;
  source: string | null;
}

export interface CnpjActivity {
  code: string;
  description: string;
}

export interface CnpjPartner {
  name: string;
  role: string | null;
  since: string | null;
  age_range: string | null;
}

export interface CnpjResult {
  outcome: BrLookupOutcome;
  cnpj: string;
  cached: boolean;
  legal_name: string | null;
  trade_name: string | null;
  status: string | null;
  status_date: string | null;
  status_reason: string | null;
  opened_on: string | null;
  branch: string | null;
  legal_nature: string | null;
  size: string | null;
  share_capital: number | null;
  main_activity: CnpjActivity | null;
  secondary_activities: CnpjActivity[];
  address: {
    street: string | null;
    number: string | null;
    complement: string | null;
    district: string | null;
    city: string | null;
    state: string | null;
    cep: string | null;
  };
  phone: string | null;
  email: string | null;
  simples: boolean | null;
  mei: boolean | null;
  partners: CnpjPartner[];
}
