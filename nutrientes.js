export const NUTRIENTES = {
  kcal:['Calorias','kcal','Macronutrientes','info'], proteina_g:['Proteína','g','Macronutrientes','minimo'],
  carboidrato_g:['Carboidrato','g','Macronutrientes','faixa'], gordura_g:['Gordura','g','Macronutrientes','faixa'],
  fibra_g:['Fibra','g','Macronutrientes','minimo'], calcio_mg:['Cálcio','mg','Minerais','minimo'],
  ferro_mg:['Ferro','mg','Minerais','minimo'], magnesio_mg:['Magnésio','mg','Minerais','minimo'],
  sodio_mg:['Sódio','mg','Minerais','limite'], zinco_mg:['Zinco','mg','Minerais','minimo'],
  vitamina_a_mcg:['Vitamina A','mcg','Vitaminas','minimo'], vitamina_b9_mcg:['Vitamina B9 (folato)','mcg','Vitaminas','minimo'],
  vitamina_b12:['Vitamina B12','mcg','Vitaminas','minimo'], vitamina_c_mg:['Vitamina C','mg','Vitaminas','minimo'],
  vitamina_d_mcg:['Vitamina D','mcg','Vitaminas','minimo']
};

export function referenciaDiaria(idade, sexo) {
  if (!idade || idade < 1) return null;
  const s = String(sexo || '').toLowerCase()[0];
  const p = (m, f) => s === 'f' ? f : s === 'm' ? m : (m + f) / 2;
  let min, lim, amdr;
  if (idade <= 3) { min={proteina_g:13,fibra_g:19,calcio_mg:700,ferro_mg:7,magnesio_mg:80,zinco_mg:3,vitamina_a_mcg:300,vitamina_b9_mcg:150,vitamina_b12:.9,vitamina_c_mg:15,vitamina_d_mcg:15}; lim={sodio_mg:1200}; amdr={carboidrato_g:[45,65],gordura_g:[30,40],proteina_g:[5,20]}; }
  else if (idade <= 8) { min={proteina_g:19,fibra_g:25,calcio_mg:1000,ferro_mg:10,magnesio_mg:130,zinco_mg:5,vitamina_a_mcg:400,vitamina_b9_mcg:200,vitamina_b12:1.2,vitamina_c_mg:25,vitamina_d_mcg:15}; lim={sodio_mg:1500}; amdr={carboidrato_g:[45,65],gordura_g:[25,35],proteina_g:[10,30]}; }
  else if (idade <= 13) { min={proteina_g:34,fibra_g:p(31,26),calcio_mg:1300,ferro_mg:8,magnesio_mg:240,zinco_mg:8,vitamina_a_mcg:600,vitamina_b9_mcg:300,vitamina_b12:1.8,vitamina_c_mg:45,vitamina_d_mcg:15}; lim={sodio_mg:1800}; amdr={carboidrato_g:[45,65],gordura_g:[25,35],proteina_g:[10,30]}; }
  else if (idade <= 18) { min={proteina_g:p(52,46),fibra_g:p(38,26),calcio_mg:1300,ferro_mg:p(11,15),magnesio_mg:p(410,360),zinco_mg:p(11,9),vitamina_a_mcg:p(900,700),vitamina_b9_mcg:400,vitamina_b12:2.4,vitamina_c_mg:p(75,65),vitamina_d_mcg:15}; lim={sodio_mg:2300}; amdr={carboidrato_g:[45,65],gordura_g:[25,35],proteina_g:[10,30]}; }
  else { const primeiro=idade<=50; const ca=primeiro?1000:p(1000,1200); min={proteina_g:p(56,46),fibra_g:p(primeiro?38:30,primeiro?25:21),calcio_mg:ca,ferro_mg:primeiro?p(8,18):8,magnesio_mg:idade<=30?p(400,310):p(420,320),zinco_mg:p(11,8),vitamina_a_mcg:p(900,700),vitamina_b9_mcg:400,vitamina_b12:2.4,vitamina_c_mg:p(90,75),vitamina_d_mcg:idade<=70?15:20}; lim={sodio_mg:2300}; amdr={carboidrato_g:[45,65],gordura_g:idade<=50?[20,35]:[20,35],proteina_g:[10,35]}; }
  return { minimo:min, limite:lim, amdr };
}
