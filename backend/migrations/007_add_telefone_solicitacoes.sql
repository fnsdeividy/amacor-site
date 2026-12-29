-- Migration 007: adiciona telefone de contato à solicitação
-- Preenchido no balcão; nullable para preservar registros antigos e os
-- criados pelo próprio beneficiário.
ALTER TABLE solicitacoes
  ADD COLUMN IF NOT EXISTS telefone VARCHAR(30);
