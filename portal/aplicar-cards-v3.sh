#!/bin/bash
# Portal www.ajudaimob.com.br: aplica o layout v3 dos cards (rodar no servidor do portal)
set -e
B=${B:-https://raw.githubusercontent.com/ajudaimob/Ajuda-Imob/main/portal}
F=$(grep -rlI "contratos.ajudaimob.com.br" ${ROOTS:-/var/www /srv /opt /home /root /usr/share/caddy /etc/caddy} 2>/dev/null | xargs -r grep -l 'id="vazio"' | grep -v '\.bak' | head -1)
[ -z "$F" ] && { echo "ERRO: página do portal não encontrada"; exit 1; }
T=$(mktemp -d)
curl -fsSL "$B/cards-v3.html" -o "$T/nav.html"
curl -fsSL "$B/cards-v3.css" -o "$T/v3.css"
curl -fsSL "$B/cards-v3.js" -o "$T/v3.js"
cp "$F" "$F.bak-$(date +%Y%m%d-%H%M)"
perl -0pi -e '
  BEGIN{ local $/; open my $a,"<","'"$T"'/nav.html"; $n=<$a>; open my $b,"<","'"$T"'/v3.css"; $c=<$b>; open my $d,"<","'"$T"'/v3.js"; $j=<$d>; }
  s{(<nav class="lista" id="lista"[^>]*>).*?(</nav>)}{$1$n$2}s or die "nav nao encontrado\n";
  s{\n?<style id="cards-v3">.*?</style>}{}s; s{\n?<script id="cards-v3">.*?</script>}{}s;
  s{</head>}{<style id="cards-v3">\n$c</style>\n</head>} or die "head\n";
  s{(.*)</body>}{$1<script id="cards-v3">\n$j</script>\n</body>}s or die "body\n";
' "$F"
rm -rf "$T"
grep -q 'id="cards-v3"' "$F" && echo "OK: layout novo aplicado em $F (cópia de segurança ao lado)" || echo "ERRO"
