// Redige o parecer personalizado do estudo com a API da Claude, a partir dos números do motor de regras.
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { claude, cors, extrairJSON, MODELO, textoDaResposta, usuarioAutenticado } from '../_lib/comum.js';
import { calcularEstudo } from '../../src/app/viabilidade/motor.js';
import { parecerAutomatico, promptParecer } from '../../src/app/viabilidade/parecer.js';
import type { EstudoViabilidade } from '../../src/app/viabilidade/tipos.js';
import { aplicarIdeiaResultado } from '../../src/app/viabilidade/ideia.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (cors(req, res)) return;
  const auth = await usuarioAutenticado(req);
  if (!auth) return res.status(401).json({ error: 'Faça login.' });
  const estudo: EstudoViabilidade = req.body?.estudo;
  if (!estudo) return res.status(400).json({ error: 'Estudo ausente.' });
  // Notas e premissas de profissional só valem para contas profissionais.
  if (estudo.perfil === 'profissional' && auth.perfil?.tipo_acesso !== 'profissional') {
    estudo.perfil = 'comum'; delete estudo.notasProfissional;
  }
  const resultado = aplicarIdeiaResultado({ ...estudo, resultado: calcularEstudo(estudo) }).resultado!;
  try {
    const msg = await claude().messages.create({ model: MODELO, max_tokens: 6000, messages: [{ role: 'user', content: promptParecer(estudo, resultado) }] });
    const texto = extrairJSON<Record<string, string>>(textoDaResposta(msg));
    res.status(200).json({ parecer: texto, origem: 'ia' });
  } catch (e: any) {
    res.status(200).json({ parecer: parecerAutomatico(estudo, resultado), origem: 'automatico', aviso: `IA indisponível (${e?.message || e}); usado o parecer automático.` });
  }
}
