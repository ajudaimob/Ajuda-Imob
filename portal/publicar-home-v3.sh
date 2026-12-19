#!/bin/bash
# Nova página inicial comercial do portal www.ajudaimob.com.br (rodar no servidor do portal)
set -e
F=$(grep -rlI "contratos.ajudaimob.com.br" ${ROOTS:-/var/www /srv /opt /home /root /usr/share/caddy /etc/caddy} 2>/dev/null | xargs -r grep -l 'id="painel"' | grep -v '\.bak' | head -1)
[ -z "$F" ] && { echo "ERRO: pagina do portal nao encontrada"; exit 1; }
B=https://raw.githubusercontent.com/ajudaimob/Ajuda-Imob/viabilidades/portal/home-v3
T=$(mktemp -d)
curl -fsSL "$B/conteudo.html" -o "$T/conteudo.html"
curl -fsSL "$B/home-v3.css" -o "$T/home-v3.css"
cp "$F" "$F.bak-home-$(date +%Y%m%d-%H%M)"
perl -0pi -e '
  BEGIN{ local $/; open my $a,"<","'"$T"'/conteudo.html"; $n=<$a>; open my $b,"<","'"$T"'/home-v3.css"; $c=<$b>; }
  my ($h) = /(<header>.*?<\/header>)/s or die "header nao encontrado\n";
  $n =~ s/<!--HEADER-->/$h/;
  s{<section class="(?:hero|h3-hero)">.*?(?=<div class="painel" id="painel")}{$n\n}s or die "conteudo nao encontrado\n";
  s{\n?<style id="home-v3">.*?</style>}{}s;
  s{</head>}{<style id="home-v3">\n$c</style>\n</head>} or die "head\n";
' "$F"
rm -rf "$T"
grep -q 'h3-hero' "$F" && echo "OK: nova pagina inicial publicada em $F (copia de seguranca ao lado)" || echo "ERRO"
