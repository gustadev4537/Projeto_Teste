export const ATRIBUTOS={textura:'Textura',cor:'Cor',aroma:'Aroma',sabor:'Sabor',temperatura:'Temperatura'};
export function contarAtributos(registros) {
  const resultado=[];
  for (const [coluna, atributo] of Object.entries(ATRIBUTOS)) {
    const grupos=new Map();
    for (const r of registros) {
      const valor=r.alimentos?.[coluna];
      if (!valor) continue;
      if (!grupos.has(valor)) grupos.set(valor,{atributo,valor,ofertas:0,aceitou:0,parcial:0,recusa:0});
      const g=grupos.get(valor); g.ofertas++; if(r.reacao==='Aceitou')g.aceitou++; else if(r.reacao==='Parcial')g.parcial++; else if(r.reacao==='Recusa')g.recusa++;
    }
    for (const g of grupos.values()) {
      const indice=(g.aceitou+0.5*g.parcial)/g.ofertas;
      g.indice=Math.round(indice*100)/100; g.taxa_recusa=Math.round(g.recusa/g.ofertas*100)/100;
      g.status=g.ofertas<5?'observando':indice<.40?'tende_recusar':indice>=.70?'costuma_aceitar':'varia';
      resultado.push(g);
    }
  }
  return resultado.sort((a,b)=>(a.status==='observando')-(b.status==='observando')||a.indice-b.indice);
}
