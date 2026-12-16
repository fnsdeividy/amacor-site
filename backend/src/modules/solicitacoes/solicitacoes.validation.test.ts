import { describe, it, expect } from 'vitest';
import {
  validateCriarSolicitacao,
  validateCriarSolicitacaoAdmin,
} from './solicitacoes.validation';

const base = {
  codigoBeneficiario: 'BEN001',
  nomeBeneficiario: 'João Silva',
  cpfCnpj: '123.456.789-00',
  tipoExame: 'Exame de imagem',
  prestadorNome: 'Hospital X',
};

describe('validateCriarSolicitacao — email', () => {
  it('aceita email válido', () => {
    expect(validateCriarSolicitacao({ ...base, email: 'joao@exemplo.com' })).toEqual({ valid: true });
  });

  it('exige email', () => {
    const r = validateCriarSolicitacao(base);
    expect(r.valid).toBe(false);
    expect(r.campos?.email).toBe('Email é obrigatório');
  });

  it('rejeita email em branco', () => {
    expect(validateCriarSolicitacao({ ...base, email: '   ' }).campos?.email).toBe('Email é obrigatório');
  });

  it('rejeita email com formato inválido', () => {
    expect(validateCriarSolicitacao({ ...base, email: 'joao@' }).campos?.email).toBe('Formato de email inválido');
  });

  it('rejeita email acima de 254 caracteres', () => {
    const email = `${'a'.repeat(250)}@x.com`;
    expect(validateCriarSolicitacao({ ...base, email }).campos?.email).toBe(
      'Email deve ter no máximo 254 caracteres'
    );
  });
});

describe('validateCriarSolicitacaoAdmin — email', () => {
  it('email é opcional no balcão', () => {
    expect(validateCriarSolicitacaoAdmin(base)).toEqual({ valid: true });
  });

  it('rejeita email inválido quando informado', () => {
    expect(validateCriarSolicitacaoAdmin({ ...base, email: 'invalido' }).campos?.email).toBe(
      'Formato de email inválido'
    );
  });
});
