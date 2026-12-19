#!/bin/bash
# Inclui o card "Viabilidades e avaliações" no portal www.ajudaimob.com.br (rodar no servidor do portal)
set -e
F=$(grep -rlI "contratos.ajudaimob.com.br" ${ROOTS:-/var/www /srv /opt /home /root /usr/share/caddy /etc/caddy} 2>/dev/null | xargs -r grep -l 'id="lista"' | grep -v '\.bak' | head -1)
[ -z "$F" ] && { echo "ERRO: pagina do portal nao encontrada"; exit 1; }
grep -q "viabilidades.ajudaimob.com.br" "$F" && { echo "JA EXISTE em $F"; exit 0; }
curl -fsSL "https://raw.githubusercontent.com/ajudaimob/Ajuda-Imob/viabilidades/portal/card-viabilidades.html" -o /tmp/card-viab.html
cp "$F" "$F.bak-$(date +%Y%m%d-%H%M)"
perl -0pi -e 'BEGIN{local $/; open C,"<","/tmp/card-viab.html"; $c=<C>; chomp $c} s{(<nav class="lista" id="lista"[^>]*>)}{$1$c} or die "lista nao encontrada\n"' "$F"
grep -q "viabilidades.ajudaimob.com.br" "$F" && echo "OK: card incluido em $F (copia de seguranca ao lado)" || echo "ERRO: nao incluiu"
