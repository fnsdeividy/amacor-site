import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AdminNovaSolicitacao from './AdminNovaSolicitacao';

vi.mock('../../contexts/AdminAuthContext', () => ({
  useAdminAuth: () => ({
    session: {
      token: 'token-teste',
      usuario: { id: '1', nome: 'Admin', email: 'admin@test.com', perfil: 'admin' },
      isAuthenticated: true,
    },
  }),
}));

const MARIA = {
  codigo: '001.000001-00',
  nome: 'Maria Teste',
  cpfCnpj: '11122233344',
  plano: 'Exclusivo I',
  telefone: '21999990000',
  email: 'maria@exemplo.com',
  emailDoResponsavel: false,
  ativo: true,
};

describe('AdminNovaSolicitacao', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    render(
      <MemoryRouter>
        <AdminNovaSolicitacao />
      </MemoryRouter>
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const codigo = () => screen.getByLabelText(/Código do beneficiário/);
  const nome = () => screen.getByLabelText(/Nome do beneficiário/);
  const email = () => screen.getByLabelText('Email');
  const telefone = () => screen.getByLabelText('Telefone');

  function responder(body: unknown, status = 200) {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }));
  }

  function digitarCodigo(valor: string) {
    fireEvent.change(codigo(), { target: { value: valor } });
    fireEvent.blur(codigo());
  }

  it('preenche os dados ao informar o código, aplicando a máscara', async () => {
    responder(MARIA);
    digitarCodigo('00100000100');

    await waitFor(() => expect(nome()).toHaveValue('Maria Teste'));
    expect(codigo()).toHaveValue('001.000001-00');
    expect(screen.getByLabelText(/CPF\/CNPJ/)).toHaveValue('11122233344');
    expect(screen.getByLabelText('Plano')).toHaveValue('Exclusivo I');
    expect(telefone()).toHaveValue('21999990000');
    expect(email()).toHaveValue('maria@exemplo.com');

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/beneficiarios/consulta');
    expect(init.headers.Authorization).toBe('Bearer token-teste');
    expect(JSON.parse(init.body)).toEqual({ codigo: '001.000001-00' });
  });

  it('não busca de novo ao sair do campo sem trocar o código', async () => {
    responder(MARIA);
    digitarCodigo('001.000001-00');
    await waitFor(() => expect(nome()).toHaveValue('Maria Teste'));

    fireEvent.change(email(), { target: { value: 'novo@exemplo.com' } });
    fireEvent.blur(codigo());

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(email()).toHaveValue('novo@exemplo.com');
  });

  it('não mistura dados de dois beneficiários', async () => {
    responder(MARIA);
    digitarCodigo('001.000001-00');
    await waitFor(() => expect(nome()).toHaveValue('Maria Teste'));

    fireEvent.change(codigo(), { target: { value: '001.000002-00' } });
    expect(nome()).toHaveValue('');
    expect(email()).toHaveValue('');

    responder({ ...MARIA, codigo: '001.000002-00', nome: 'João Teste', telefone: '', email: '' });
    fireEvent.blur(codigo());
    await waitFor(() => expect(nome()).toHaveValue('João Teste'));
    expect(telefone()).toHaveValue('');
    expect(email()).toHaveValue('');
  });

  it('ignora a resposta de um código que já foi trocado', async () => {
    let responderPrimeira: (r: Response) => void = () => {};
    fetchMock.mockReturnValueOnce(new Promise<Response>((resolve) => { responderPrimeira = resolve; }));
    digitarCodigo('001.000001-00');

    responder({ ...MARIA, nome: 'João Teste' });
    digitarCodigo('001.000002-00');
    await waitFor(() => expect(nome()).toHaveValue('João Teste'));

    responderPrimeira(new Response(JSON.stringify(MARIA), { status: 200 }));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(nome()).toHaveValue('João Teste');
  });

  it('mantém o que foi digitado quando o código não existe ou a consulta falha', async () => {
    fireEvent.change(nome(), { target: { value: 'Digitado' } });

    responder({ erro: 'Beneficiário não encontrado' }, 404);
    digitarCodigo('999.999999-99');
    expect(await screen.findByText(/Código não encontrado/)).toBeInTheDocument();
    expect(nome()).toHaveValue('Digitado');

    responder({ erro: 'x' }, 502);
    digitarCodigo('999.999999-98');
    expect(await screen.findByText(/Preencha manualmente/)).toBeInTheDocument();
    expect(nome()).toHaveValue('Digitado');
  });

  it('avisa quando o beneficiário está excluído e quando o email é do responsável', async () => {
    responder({ ...MARIA, ativo: false, emailDoResponsavel: true });
    digitarCodigo('001.000001-00');

    expect(await screen.findByText(/beneficiário excluído/)).toBeInTheDocument();
    expect(screen.getByText(/email é do responsável/)).toBeInTheDocument();
  });

  it('envia telefone e email na solicitação', async () => {
    responder(MARIA);
    digitarCodigo('001.000001-00');
    await waitFor(() => expect(nome()).toHaveValue('Maria Teste'));

    fireEvent.change(screen.getByLabelText(/Tipo de exame/), { target: { value: 'Exame de imagem' } });
    fireEvent.change(screen.getByLabelText(/Prestador \(rede/), { target: { value: 'Outros' } });
    responder({ protocolo: 'AMCR-1', numeroInterno: 1 }, 201);
    fireEvent.click(screen.getByRole('button', { name: 'Registrar Solicitação' }));

    expect(await screen.findByText(/AMCR-1/)).toBeInTheDocument();
    const body = fetchMock.mock.calls[1][1].body as FormData;
    expect(body.get('email')).toBe('maria@exemplo.com');
    expect(body.get('telefone')).toBe('21999990000');
  });
});
