import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import express from 'express';

vi.mock('express-rate-limit', () => ({
  default: () => (_req: any, _res: any, next: any) => next(),
}));

vi.mock('../auth/auth.service', () => ({
  verifyToken: (token: string) =>
    token === 'valido' ? { id: '1', nome: 'Admin', email: 'a@b.com', perfil: 'admin' } : null,
}));

import beneficiariosRouter from './beneficiarios.controller';

describe('POST /api/beneficiarios/consulta', () => {
  let app: express.Application;
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('SICCADA_API_URL', 'https://siccada.test/api/');
    vi.stubEnv('SICCADA_API_TOKEN', 'token-teste');
    app = express();
    app.use(express.json());
    app.use('/api/beneficiarios', beneficiariosRouter);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  function consultar(codigo: unknown = '001.000001-00', token = 'valido') {
    return request(app)
      .post('/api/beneficiarios/consulta')
      .set('Authorization', `Bearer ${token}`)
      .send({ codigo });
  }

  function siccadaResponde(body: unknown, status = 200) {
    fetchMock.mockResolvedValue(new Response(JSON.stringify(body), { status }));
  }

  it('devolve os dados do beneficiário e envia o token ao SICCADA', async () => {
    siccadaResponde({
      encontrado: true,
      carteirinha: '001.000001-00',
      nome: 'Maria Teste',
      cpf: '11122233344',
      plano: 'Exclusivo I',
      telefone: '21999990000',
      email: 'maria@exemplo.com',
      email_do_responsavel: false,
      ativo: true,
    });

    const res = await consultar(' 001.000001-00 ');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      codigo: '001.000001-00',
      nome: 'Maria Teste',
      cpfCnpj: '11122233344',
      plano: 'Exclusivo I',
      telefone: '21999990000',
      email: 'maria@exemplo.com',
      emailDoResponsavel: false,
      ativo: true,
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://siccada.test/api/integracao/beneficiario');
    expect(init.headers['X-Integracao-Token']).toBe('token-teste');
    expect(JSON.parse(init.body)).toEqual({ carteirinha: '001.000001-00' });
  });

  it('exige login de administrador', async () => {
    const res = await consultar('001.000001-00', 'invalido');
    expect(res.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([[''], ['   '], ['1'.repeat(21)], [123]])('rejeita código inválido: %j', async (codigo) => {
    const res = await consultar(codigo);
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('retorna 404 quando a carteirinha não existe', async () => {
    siccadaResponde({ encontrado: false });
    expect((await consultar()).status).toBe(404);
  });

  it('retorna 502 quando o SICCADA recusa ou responde algo inesperado', async () => {
    siccadaResponde({ erro: 'Não autorizado' }, 401);
    expect((await consultar()).status).toBe(502);
    siccadaResponde({ type: 'redirect', location: '/auth/login' });
    expect((await consultar()).status).toBe(502);
  });

  it('retorna 504 em timeout', async () => {
    fetchMock.mockRejectedValue(new DOMException('timeout', 'TimeoutError'));
    expect((await consultar()).status).toBe(504);
  });

  it('retorna 503 quando a integração não está configurada', async () => {
    vi.stubEnv('SICCADA_API_TOKEN', '');
    expect((await consultar()).status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
