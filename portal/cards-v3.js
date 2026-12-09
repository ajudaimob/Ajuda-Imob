{
/* Portal v3: Residencial Fortaleza sempre por último e grupos vazios somem na busca */
const L=document.getElementById('lista'),V=document.getElementById('vazio'),Q=document.getElementById('q');
if(L&&V){
  L.querySelectorAll(':scope > a.sis').forEach(a=>{const g=L.querySelector('.grp:not([data-fim]) .gr');if(g)g.appendChild(a)});
  L.querySelectorAll('.grp[data-fim]').forEach(g=>L.insertBefore(g,V));
  if(Q)Q.addEventListener('input',()=>L.querySelectorAll('.grp').forEach(g=>g.hidden=!g.querySelector('.sis:not([hidden])')));
}
}
