import { useEffect, useRef, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { prepararFoto } from '../avaliacao/servico';
import { Check, Eraser, ImagePlus, Loader2, PenLine, Trash2, Upload } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useAcesso } from '../acesso/acesso';
import { linhasMarca, minhaMarca, prepararImagem, recortar, salvarMinhaMarca, type MarcaUsuario } from '../viabilidade/marca';

/** Logomarca e assinatura do usuário: saem na capa, no cabeçalho e no fim dos PDFs de estudo e orçamento. */
export function MinhaMarca() {
  const { user } = useAuth();
  const { acesso } = useAcesso();
  const [m, setM] = useState<MarcaUsuario | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState('');
  const [erro, setErro] = useState('');
  const [limparFundo, setLimparFundo] = useState(true);
  const pad = useRef<HTMLCanvasElement>(null);
  const desenhando = useRef(false);
  const [rabiscou, setRabiscou] = useState(false);

  useEffect(() => {
    minhaMarca().then((x) => setM(x || { nome: acesso?.nome || (user?.user_metadata as any)?.nome || '', email: user?.email || '' })).catch(() => setM({}));
  }, [acesso?.nome, user]);

  const campo = (k: keyof MarcaUsuario, v: string) => { setM((x) => ({ ...(x || {}), [k]: v })); setMsg(''); };
  const enviarCarteira = async (f?: File) => {
    if (!f) return;
    if (f.size > 3 * 1024 * 1024) { setMsg('A carteira deve ter até 3 MB.'); return; }
    if (f.type.startsWith('image/')) { try { campo('carteira', await prepararFoto(f)); } catch (e: any) { setMsg(e.message); } return; }
    const url = await new Promise<string>((ok, erro) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result)); fr.onerror = erro; fr.readAsDataURL(f); });
    campo('carteira', url);
  };

  const enviarLogo = async (f?: File) => {
    if (!f) return; setErro('');
    try { campo('logo', await prepararImagem(f, 900, 360, limparFundo)); } catch (e: any) { setErro(e.message); }
  };
  const enviarAssinatura = async (f?: File) => {
    if (!f) return; setErro('');
    try { campo('assinatura', await prepararImagem(f, 700, 220, true)); } catch (e: any) { setErro(e.message); }
  };

  // ---- quadro para assinar com o dedo ou o mouse
  const ponto = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    const c = pad.current!, r = c.getBoundingClientRect();
    return [(ev.clientX - r.left) * (c.width / r.width), (ev.clientY - r.top) * (c.height / r.height)] as const;
  };
  const inicio = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    const g = pad.current!.getContext('2d')!; const [x, y] = ponto(ev);
    g.lineWidth = 4.5; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#1b2440';
    g.beginPath(); g.moveTo(x, y); desenhando.current = true; pad.current!.setPointerCapture(ev.pointerId);
  };
  const mover = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    if (!desenhando.current) return; const g = pad.current!.getContext('2d')!; const [x, y] = ponto(ev);
    g.lineTo(x, y); g.stroke(); setRabiscou(true);
  };
  const fim = () => { desenhando.current = false; };
  const limparPad = () => { const c = pad.current!; c.getContext('2d')!.clearRect(0, 0, c.width, c.height); setRabiscou(false); };
  const usarDesenho = () => { try { campo('assinatura', recortar(pad.current!, 700, 220)); limparPad(); } catch (e: any) { setErro(e.message); } };

  const salvar = async () => {
    if (!m) return; setOcupado(true); setErro(''); setMsg('');
    try { await salvarMinhaMarca(m); setMsg('Pronto! Os próximos estudos e orçamentos já saem com a sua marca e assinatura.'); }
    catch (e: any) { setErro(/marcas_usuario|relation/i.test(e.message) ? 'O banco ainda não tem a tabela de marcas: rode de novo o ACESSO_SUPABASE.sql no Supabase.' : e.message); }
    finally { setOcupado(false); }
  };

  if (!m) return <div className="flex items-center gap-2 text-gray-500"><Loader2 className="w-4 h-4 animate-spin" />Carregando…</div>;

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Minha marca e assinatura</h1>
        <p className="text-gray-500 mt-1">Personalize seus estudos: sua logomarca sai na capa e no topo das páginas, e sua assinatura no fim de cada estudo e orçamento em PDF.</p>
      </div>

      <div className="grid lg:grid-cols-[1.1fr_1fr] gap-6 items-start">
        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle className="text-lg">1. Seus dados</CardTitle><CardDescription>Aparecem em "Preparado por" na capa e embaixo da assinatura.</CardDescription></CardHeader>
            <CardContent className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5"><Label>Nome para assinar</Label><Input value={m.nome || ''} onChange={(e) => campo('nome', e.target.value)} placeholder="Ana Souza" /></div>
              <div className="space-y-1.5"><Label>CRECI, CAU ou CREA</Label><Input value={m.registro || ''} onChange={(e) => campo('registro', e.target.value)} placeholder="CRECI 12345-F" /></div>
              <div className="space-y-1.5"><Label>CNAI (corretor avaliador)</Label><Input value={m.cnai || ''} onChange={(e) => campo('cnai', e.target.value)} placeholder="Nº no Cadastro Nacional de Avaliadores – sai nos PTAMs" /></div>
              <div className="space-y-1.5"><Label>Imobiliária, construtora ou escritório</Label><Input value={m.empresa || ''} onChange={(e) => campo('empresa', e.target.value)} placeholder="Opcional" /></div>
              <div className="space-y-1.5"><Label>Telefone / WhatsApp</Label><Input value={m.telefone || ''} onChange={(e) => campo('telefone', e.target.value)} placeholder="(48) 99999-9999" /></div>
              <div className="space-y-1.5 sm:col-span-2"><Label>E-mail</Label><Input value={m.email || ''} onChange={(e) => campo('email', e.target.value)} /></div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-lg">Dados para as avaliações (PTAM)</CardTitle><CardDescription>Saem na identificação do corretor avaliador, como pede a Resolução COFECI 1.066/2007.</CardDescription></CardHeader>
            <CardContent className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5"><Label>CPF</Label><Input value={m.cpf || ''} onChange={(e) => campo('cpf', e.target.value)} placeholder="000.000.000-00" /></div>
              <div className="space-y-1.5"><Label>Endereço profissional</Label><Input value={m.enderecoProfissional || ''} onChange={(e) => campo('enderecoProfissional', e.target.value)} placeholder="Rua, nº, bairro, cidade" /></div>
              <div className="space-y-1.5 sm:col-span-2"><Label>Currículo resumido</Label><Textarea rows={3} value={m.curriculo || ''} onChange={(e) => campo('curriculo', e.target.value)} placeholder="Ex.: Corretor de imóveis desde 2012, avaliador inscrito no CNAI, curso de Avaliação Imobiliária (COFECI)…" /></div>
              <div className="space-y-1.5 sm:col-span-2"><Label>Carteira profissional (CRECI, CNAI, CREA ou CAU)</Label>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex"><input type="file" accept="application/pdf,image/*" className="hidden" onChange={(e) => enviarCarteira(e.target.files?.[0])} />
                    <span className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm cursor-pointer hover:bg-gray-50"><ImagePlus className="w-4 h-4" />{m.carteira ? 'Trocar carteira' : 'Enviar PDF ou foto da carteira'}</span></label>
                  {m.carteira && <><span className="text-sm text-green-700">Carteira enviada ({m.carteira.startsWith('data:application/pdf') ? 'PDF' : 'imagem'}) – vai anexada no fim de cada avaliação</span><Button variant="ghost" size="sm" className="gap-1 text-red-600" onClick={() => campo('carteira', '')}><Trash2 className="w-4 h-4" />Tirar</Button></>}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-lg">2. Logomarca</CardTitle><CardDescription>PNG, JPG ou SVG. De preferência com fundo transparente.</CardDescription></CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex"><input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="hidden" onChange={(e) => enviarLogo(e.target.files?.[0])} />
                  <span className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm cursor-pointer hover:bg-gray-50"><ImagePlus className="w-4 h-4" />{m.logo ? 'Trocar logomarca' : 'Enviar logomarca'}</span></label>
                {m.logo && <Button variant="ghost" size="sm" className="gap-1 text-red-600" onClick={() => campo('logo', '')}><Trash2 className="w-4 h-4" />Tirar</Button>}
                <label className="flex items-center gap-2 text-sm text-gray-600"><input type="checkbox" checked={limparFundo} onChange={(e) => setLimparFundo(e.target.checked)} />Tirar o fundo branco</label>
              </div>
              {m.logo && <div className="rounded-lg border bg-[repeating-conic-gradient(#f3f4f6_0%_25%,#fff_0%_50%)] bg-[length:16px_16px] p-4 flex justify-center"><img src={m.logo} alt="Sua logomarca" className="max-h-24" /></div>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-lg">3. Assinatura</CardTitle><CardDescription>Assine no quadro com o dedo ou o mouse, ou envie a foto da assinatura num papel branco.</CardDescription></CardHeader>
            <CardContent className="space-y-3">
              <canvas ref={pad} width={900} height={260} className="w-full h-36 rounded-lg border-2 border-dashed border-gray-300 bg-white touch-none cursor-crosshair"
                onPointerDown={inicio} onPointerMove={mover} onPointerUp={fim} onPointerLeave={fim} />
              <div className="flex flex-wrap gap-2">
                <Button size="sm" className="gap-1" disabled={!rabiscou} onClick={usarDesenho}><Check className="w-4 h-4" />Usar esta assinatura</Button>
                <Button size="sm" variant="outline" className="gap-1" onClick={limparPad}><Eraser className="w-4 h-4" />Limpar quadro</Button>
                <label className="inline-flex"><input type="file" accept="image/*" className="hidden" onChange={(e) => enviarAssinatura(e.target.files?.[0])} />
                  <span className="inline-flex items-center gap-2 rounded-md border px-3 h-8 text-sm cursor-pointer hover:bg-gray-50"><Upload className="w-4 h-4" />Enviar foto da assinatura</span></label>
                {m.assinatura && <Button size="sm" variant="ghost" className="gap-1 text-red-600" onClick={() => campo('assinatura', '')}><Trash2 className="w-4 h-4" />Tirar assinatura</Button>}
              </div>
            </CardContent>
          </Card>

          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={salvar} disabled={ocupado} className="gap-2 bg-gradient-to-r from-purple-600 to-blue-600">{ocupado ? <Loader2 className="w-4 h-4 animate-spin" /> : <PenLine className="w-4 h-4" />}Salvar minha marca</Button>
            {msg && <p className="text-sm text-green-700">{msg}</p>}
            {erro && <p className="text-sm text-red-600">{erro}</p>}
          </div>
        </div>

        {/* prévia de como sai no PDF */}
        <Card className="lg:sticky lg:top-24">
          <CardHeader><CardTitle className="text-lg">Como sai no PDF</CardTitle><CardDescription>Capa e fim do estudo.</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg overflow-hidden shadow ring-1 ring-gray-200">
              <div className="relative h-44 bg-[url('/fundo-planos.jpg')] bg-cover bg-[position:78%_40%]">
                <div className="absolute inset-0 bg-gradient-to-b from-black/30 to-black/70" />
                <p className="absolute left-3 top-3 text-[10px] font-bold text-white">AJUDA IMOB VIABILIDADES</p>
                {m.logo && <div className="absolute right-3 top-2 w-28 h-11 rounded bg-white flex items-center justify-center p-1.5"><img src={m.logo} alt="" className="max-h-full max-w-full" /></div>}
                <div className="absolute left-3 bottom-3 text-white"><p className="text-[9px] font-bold text-purple-200">ESTUDO DE VIABILIDADE</p><p className="font-bold leading-tight">Terreno Rua Exemplo – Ingleses</p></div>
              </div>
              <div className="bg-[#14161f] px-3 py-3 text-white">
                <p className="text-[9px] font-bold text-gray-400">PREPARADO POR</p>
                <p className="text-sm font-bold">{m.nome || 'Seu nome'}</p>
                <p className="text-[11px] text-gray-300">{linhasMarca(m).join('  ·  ') || 'CRECI · empresa · telefone · e-mail'}</p>
              </div>
            </div>
            <div className="rounded-lg ring-1 ring-gray-200 bg-white p-5 text-center">
              <p className="text-[10px] font-bold text-gray-500 tracking-wide">ESTUDO PREPARADO POR</p>
              <div className="h-16 flex items-end justify-center">{m.assinatura ? <img src={m.assinatura} alt="Sua assinatura" className="max-h-14" /> : <span className="text-xs text-gray-400 pb-2">(sua assinatura)</span>}</div>
              <div className="mx-auto w-56 border-t border-gray-800 mt-1" />
              <p className="font-bold text-sm mt-1.5">{m.nome || 'Seu nome'}</p>
              {linhasMarca(m).map((l) => <p key={l} className="text-xs text-gray-500">{l}</p>)}
            </div>
            <p className="text-xs text-gray-500">Cada estudo guarda a marca do momento em que foi salvo. Se você mudar a marca depois, os próximos estudos saem com a nova.</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
