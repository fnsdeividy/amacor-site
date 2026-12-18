-- Migration 006: adiciona email de contato à solicitação
-- Obrigatório para novas solicitações do beneficiário (validado na API);
-- a coluna é nullable para preservar registros antigos e criações via balcão.
ALTER TABLE solicitacoes
  ADD COLUMN IF NOT EXISTS email VARCHAR(254);
