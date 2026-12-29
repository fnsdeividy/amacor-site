import { logger } from '../../utils/logger';

/**
 * Dados do beneficiário usados para preencher o formulário do balcão.
 */
export interface DadosBeneficiario {
  codigo: string;
  nome: string;
  cpfCnpj: string;
  plano: string;
  telefone: string;
  email: string;
  /** O email é do responsável pelo contrato, não do próprio beneficiário. */
  emailDoResponsavel: boolean;
  ativo: boolean;
}

export type ConsultaBeneficiarioResult =
  | { success: true; beneficiario: DadosBeneficiario | null }
  | { success: false; error: 'not_configured' | 'timeout' | 'communication_error' };

const SICCADA_TIMEOUT = 10_000; // 10 segundos

function texto(valor: unknown): string {
  return typeof valor === 'string' ? valor.trim() : '';
}

/**
 * Consulta um beneficiário no SICCADA pelo número da carteirinha.
 *
 * Endpoint: POST {SICCADA_API_URL}/integracao/beneficiario
 * Autenticação: header X-Integracao-Token
 *
 * O código do beneficiário não vai para os logs.
 */
export async function consultarBeneficiario(codigo: string): Promise<ConsultaBeneficiarioResult> {
  const baseUrl = process.env.SICCADA_API_URL?.replace(/\/+$/, '');
  const token = process.env.SICCADA_API_TOKEN;
  if (!baseUrl || !token) {
    logger.error('beneficiarios.consultar', {
      result: 'failure',
      metadata: { reason: 'SICCADA_API_URL ou SICCADA_API_TOKEN não configurada' },
    });
    return { success: false, error: 'not_configured' };
  }

  try {
    const response = await fetch(`${baseUrl}/integracao/beneficiario`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'X-Integracao-Token': token,
      },
      body: JSON.stringify({ carteirinha: codigo }),
      signal: AbortSignal.timeout(SICCADA_TIMEOUT),
    });

    if (!response.ok) {
      logger.error('beneficiarios.consultar', {
        result: 'failure',
        metadata: { httpStatus: response.status },
      });
      return { success: false, error: 'communication_error' };
    }

    const data = (await response.json()) as Record<string, unknown>;

    if (data.encontrado === false) {
      return { success: true, beneficiario: null };
    }
    if (data.encontrado !== true) {
      logger.error('beneficiarios.consultar', {
        result: 'failure',
        metadata: { reason: 'resposta inesperada do SICCADA' },
      });
      return { success: false, error: 'communication_error' };
    }

    return {
      success: true,
      beneficiario: {
        codigo: texto(data.carteirinha) || codigo,
        nome: texto(data.nome),
        cpfCnpj: texto(data.cpf),
        plano: texto(data.plano),
        telefone: texto(data.telefone),
        email: texto(data.email),
        emailDoResponsavel: data.email_do_responsavel === true,
        ativo: data.ativo !== false,
      },
    };
  } catch (error: unknown) {
    const timeout = error instanceof Error && error.name === 'TimeoutError';
    logger.error('beneficiarios.consultar', {
      result: 'failure',
      metadata: { reason: timeout ? 'timeout' : 'communication_error' },
    });
    return { success: false, error: timeout ? 'timeout' : 'communication_error' };
  }
}
