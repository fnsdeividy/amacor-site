import { Router, Request, Response, NextFunction } from 'express';
import { authMiddleware } from '../../middleware/auth';
import { authenticatedRateLimiter } from '../../middleware/rateLimiter';
import { consultarBeneficiario } from './beneficiarios.service';

const router = Router();

const CODIGO_MAX = 20;

/**
 * POST /api/beneficiarios/consulta
 *
 * Busca os dados do beneficiário no SICCADA para preencher o formulário do balcão.
 * É POST para o código não ficar gravado na URL dos logs de acesso.
 * Requer autenticação JWT (admin): a resposta tem dados pessoais.
 */
router.post(
  '/consulta',
  authenticatedRateLimiter,
  authMiddleware,
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const codigo = typeof req.body?.codigo === 'string' ? req.body.codigo.trim() : '';
      if (!codigo || codigo.length > CODIGO_MAX) {
        res.status(400).json({ erro: 'Código do beneficiário inválido' });
        return;
      }

      const resultado = await consultarBeneficiario(codigo);

      if (!resultado.success) {
        const status = { not_configured: 503, timeout: 504, communication_error: 502 }[resultado.error];
        res.status(status).json({ erro: 'Não foi possível consultar o SICCADA' });
        return;
      }

      if (!resultado.beneficiario) {
        res.status(404).json({ erro: 'Beneficiário não encontrado' });
        return;
      }

      res.set('Cache-Control', 'no-store');
      res.status(200).json(resultado.beneficiario);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
