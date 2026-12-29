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

describe('validateCriarSolicitacaoAdmin — telefone', () => {
  it('telefone é opcional e aceita formatos livres', () => {
    expect(validateCriarSolicitacaoAdmin({ ...base, telefone: '' })).toEqual({ valid: true });
    expect(validateCriarSolicitacaoAdmin({ ...base, telefone: '(21) 99999-0000' })).toEqual({ valid: true });
  });

  it('rejeita telefone acima de 30 caracteres ou que não é texto', () => {
    expect(validateCriarSolicitacaoAdmin({ ...base, telefone: '9'.repeat(31) }).campos?.telefone).toBe(
      'Telefone deve ter no máximo 30 caracteres'
    );
    expect(validateCriarSolicitacaoAdmin({ ...base, telefone: ['1', '2'] }).campos?.telefone).toBe(
      'Telefone deve ser texto'
    );
  });
});
