#!/bin/bash
# Inclui o card "SC Imóveis · Manutenções" no portal www.ajudaimob.com.br (rodar no servidor do portal)
F=$(grep -rlI "contratos.ajudaimob.com.br" /var/www /srv /opt /home /root /usr/share/caddy /etc/caddy 2>/dev/null | xargs -r grep -l 'id="vazio"' | head -1)
[ -z "$F" ] && { echo "ERRO: página do portal não encontrada"; exit 1; }
grep -q "manutencao.ajudaimob.com.br" "$F" && { echo "JÁ EXISTE em $F"; exit 0; }
cp "$F" "$F.bak-$(date +%Y%m%d-%H%M)"
cat > /tmp/card-manut.html <<'CARD'
<a class="sis" href="https://manutencao.ajudaimob.com.br/" data-k="manutencao manutenção chamados sinistro inquilino reparos orcamento proprietario sc imoveis"><div class="ic logo"><img src="https://manutencao.ajudaimob.com.br/icone.svg" alt="SC Imóveis Manutenções"></div><div><h3>SC Imóveis · Manutenções</h3><p>Chamados de manutenção dos inquilinos com fotos, orçamentos com a taxa da imobiliária, aprovação do proprietário e PDFs.</p><div class="tags"><span class="tag">Chamados</span><span class="tag">Orçamentos</span><span class="tag">Inquilinos</span></div></div><span class="dom">manutencao.ajudaimob.com.br</span><span class="seta" aria-hidden="true">→</span></a>
CARD
perl -0pi -e 'BEGIN{local $/; open C,"<","/tmp/card-manut.html"; $c=<C>; chomp $c} s{(\n[ \t]*<p class="vazio")}{\n      $c$1}' "$F"
grep -q "manutencao.ajudaimob.com.br" "$F" && echo "OK: card incluído em $F (cópia de segurança ao lado)" || echo "ERRO: não incluiu"
