export const UNIDADES = { g:'g (gramas)', ml:'ml (mililitros)', colher_sopa:'colher(es) de sopa', xicara:'xícara(s) de chá' };
export function fatoresAlimento(a) {
  const dens = a.densidade_g_ml != null ? Number(a.densidade_g_ml) : null;
  return { g:1, ml:dens, colher_sopa:a.g_colher_sopa != null?Number(a.g_colher_sopa):(dens!=null?dens*15:null), xicara:a.g_xicara != null?Number(a.g_xicara):(dens!=null?dens*240:null) };
}
export function paraGramas(a, unidade, quantidade) {
  const fator=fatoresAlimento(a)[unidade];
  return fator == null ? null : Number(quantidade)*fator;
}
