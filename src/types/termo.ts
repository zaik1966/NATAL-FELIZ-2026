export interface DispositivoInfo {
  id: string;
  tipo: string;
  sistema: string;
  navegador: string;
  tela: string;
  fusoHorario: string;
  userAgent: string;
}

export interface TermoPayload {
  protocolo: string;
  dataHoraLocal: string;
  responsavel: string;
  documento: string;
  cpf: string;
  endereco: string;
  telefone: string;
  email: string;
  crianca: string;
  nascimento: string;
  parentesco: string;
  tamanho: string;
  preferencia: string;
  cessaoImagem: 'Autorizo' | 'Não autorizo';
  declaracoesAceitas: string;
  assinaturaDigitada: string;
  assinaturaDesenhada: string;
  dispositivo: DispositivoInfo;
}

export type SyncStatus = 'synced' | 'pending' | 'error';

export interface TermoRecord {
  payload: TermoPayload;
  syncStatus: SyncStatus;
  syncMessage: string;
  createdAtIso: string;
  endpointUsed?: string;
}

export interface TermoFormValues {
  responsavel: string;
  documento: string;
  cpf: string;
  endereco: string;
  telefone: string;
  email: string;
  crianca: string;
  nascimento: string;
  parentesco: string;
  tamanhoRoupa: string;
  tamanhoCalcado: string;
  preferencia: string;
  cessaoImagem: 'Autorizo' | 'Não autorizo' | '';
  aceiteVeracidade: boolean;
  aceiteRetirada: boolean;
  aceiteLgpd: boolean;
  assinaturaDigitada: string;
}
