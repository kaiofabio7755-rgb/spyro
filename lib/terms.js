// Termos da mineração automática. Cada linha é um tema; a ordem final intercala os temas,
// para que toda rodada passe por nichos diferentes. Edite à vontade.

const PT = {
  venda: ['acesso imediato', 'garantia de 7 dias', 'acesso vitalício', 'bônus exclusivos', 'pagamento único', 'receba no whatsapp', 'de R$97 por', 'material digital'],
  formato: ['ebook', 'pdf', 'planilha', 'apostila', 'passo a passo', 'kit digital', 'pack editável', 'curso online'],
  visual: ['fichas visuais', 'atlas visual', 'mapas mentais', 'guia visual', 'manual ilustrado', 'cards para imprimir', 'infográficos', 'resumos ilustrados'],
  saude: ['emagrecimento', 'cardápio semanal', 'desafio 21 dias', 'diabetes receitas', 'dor nas costas', 'menopausa', 'ansiedade', 'jejum intermitente'],
  profissionais: ['enfermagem', 'fisioterapia', 'nutricionista material', 'odontologia', 'psicólogos', 'radiologia', 'farmacologia', 'veterinária'],
  beleza: ['nail designer', 'cronograma capilar', 'sobrancelhas curso', 'maquiagem curso', 'cílios', 'estética facial', 'barbeiro curso', 'skincare'],
  educacao: ['atividades prontas', 'alfabetização', 'educação infantil', 'plano de aula', 'autismo atividades', 'matemática jogos', 'leitura infantil', 'professores material'],
  concursos: ['concurso público', 'oab', 'enem', 'lei seca', 'questões comentadas', 'redação nota', 'cronograma de estudos', 'inglês fluente'],
  religiao: ['estudo bíblico', 'devocional', 'oração', 'bíblia', 'pregação esboços', 'escola dominical', 'mulheres da bíblia', 'salmos'],
  artesanato: ['moldes', 'crochê receitas', 'amigurumi', 'costura moldes', 'feltro', 'papelaria personalizada', 'arquivos de corte', 'sublimação artes'],
  culinaria: ['receitas', 'bolo no pote', 'marmita fitness', 'doces gourmet', 'confeitaria', 'airfryer receitas', 'pães caseiros', 'salgados para vender'],
  pets: ['adestramento', 'cachorro ansioso', 'gatos', 'alimentação natural cães', 'banho e tosa', 'passarinho', 'aquarismo', 'galinhas criação'],
  reparos: ['conserto de celular', 'eletricista', 'ar condicionado manutenção', 'mecânica diagnóstico', 'elétrica automotiva', 'máquina de lavar conserto', 'esquemas elétricos', 'marcenaria projetos'],
  dinheiro: ['renda extra', 'planilha financeira', 'sair das dívidas', 'trabalhar em casa', 'precificação', 'contabilidade', 'prompts', 'canva templates'],
  familia: ['bebê sono', 'gestante', 'desfralde', 'introdução alimentar', 'relacionamento', 'casamento', 'atividades para idosos', 'telas crianças'],
};
const ES = {
  venta: ['acceso inmediato', 'garantía de 7 días', 'acceso de por vida', 'pago único', 'descarga inmediata'],
  formato: ['ebook', 'pdf', 'plantillas', 'paso a paso', 'curso online'],
  visual: ['fichas', 'mapas mentales', 'atlas visual', 'guía visual', 'manual ilustrado'],
  salud: ['bajar de peso', 'diabetes recetas', 'ansiedad', 'enfermería', 'fisioterapia'],
  educacion: ['actividades para niños', 'lectoescritura', 'maestras material', 'inglés curso', 'autismo'],
  oficios: ['reparación de celulares', 'electricista', 'aire acondicionado', 'mecánica', 'carpintería planos'],
  hogar: ['recetas', 'moldes', 'amigurumi', 'repostería', 'costura'],
  vida: ['estudio bíblico', 'devocional', 'adiestramiento perros', 'ingresos extra', 'uñas curso'],
};
const EN = {
  sales: ['instant access', 'money back guarantee', 'lifetime access', 'one time payment', 'instant download'],
  format: ['ebook', 'pdf', 'templates', 'step by step', 'online course'],
  visual: ['cheat sheet', 'visual guide', 'flashcards', 'planner', 'workbook'],
  health: ['weight loss', 'meal plan', 'anxiety', 'nursing', 'physical therapy'],
  education: ['homeschool', 'worksheets', 'reading for kids', 'autism activities', 'teachers printables'],
  trades: ['phone repair', 'electrician', 'hvac', 'auto repair', 'woodworking plans'],
  home: ['recipes', 'crochet patterns', 'sewing patterns', 'cricut files', 'sourdough'],
  life: ['bible study', 'devotional', 'dog training', 'side hustle', 'nail tech'],
};

// 1º de cada tema, depois o 2º de cada tema...
const interleave = (themes) => {
  const lists = Object.values(themes);
  return Array.from({ length: Math.max(...lists.map((l) => l.length)) }, (_, i) => lists.map((l) => l[i])).flat().filter(Boolean);
};
const POOLS = { pt: interleave(PT), es: interleave(ES), en: interleave(EN) };
POOLS.all = interleave(POOLS);
const LANGUAGE = { BR: 'pt', PT: 'pt', MX: 'es', AR: 'es', CO: 'es', CL: 'es', PE: 'es', ES: 'es', ALL: 'all' };

export const poolFor = (country) => POOLS[LANGUAGE[country] ?? 'en'];

/** Palavras salvas sempre, mais os termos há mais tempo sem uso (nunca usados primeiro). */
export function termsFor(country, words, used = new Map(), size = 20) {
  const mine = new Set(words.map((w) => w.toLowerCase()));
  const pool = [...new Set(poolFor(country))].filter((t) => !mine.has(t.toLowerCase()));
  return [...words, ...pool.sort((a, b) => (used.get(a) ?? 0) - (used.get(b) ?? 0)).slice(0, size)];
}
