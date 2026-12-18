export type BillerProtocol = 'REST_JSON' | 'SOAP_XML' | 'ASYNC_REST' | 'BATCH_CSV';

export interface FieldDto {
  name: string;
  label: string;
  pattern?: string | null;
  required: boolean;
}

export interface ServiceDto {
  code: string;
  name: string;
  minAmount: number;
  maxAmount: number;
  active: boolean | null;
  fields: FieldDto[];
}

export interface BillerDto {
  id: string;
  code: string;
  name: string;
  protocol: BillerProtocol;
  active: boolean;
  services: ServiceDto[];
}

export interface BillerUpsert {
  code: string;
  name: string;
  protocol: BillerProtocol;
}
