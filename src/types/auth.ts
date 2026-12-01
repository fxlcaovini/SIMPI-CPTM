export type PerfilUsuarioEnum =
  | 'SOLICITANTE'
  | 'PATRIMONIO'
  | 'ORIGEM'
  | 'DESTINO'
  | 'LOGISTICA';

export interface UserSession {
  id: string;
  nome: string;
  email: string;
  matricula: string | null;
  perfil: PerfilUsuarioEnum;
  localizacaoId: string;
  localizacaoCodigo: string;
  localizacaoNome: string;
  unidadeCodigo: string;
  unidadeNome: string;
}
