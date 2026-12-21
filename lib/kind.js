// Tipo da oferta, deduzido do link, do botão, da categoria da página e do texto. É uma estimativa por pontos.

const plain = (s) => (s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const APP_STORE = /^(play\.google\.com|apps\.apple\.com|itunes\.apple\.com)$|(^|\.)(onelink\.me|app\.link|adj\.st|adjust\.com)$/;
const APP_CTA = /^(instalar|usar app|install|use app)/;

// Plataformas de infoproduto e hospedagens gratuitas, muito usadas em páginas de produto digital.
const INFO_HOST = /(^|\.)(hotmart\.com|kiwify\.com(\.br)?|eduzz\.com|monetizze\.com\.br|braip\.com|ticto\.com\.br|perfectpay\.com\.br|cakto\.com\.br|kirvano\.com|greenn\.com\.br|lowify\.com\.br|vercel\.app|netlify\.app|lovable\.app|github\.io)$/;
const SHOP_HOST = /(^|\.)(shopee\.com\.br|aliexpress\.com|amazon\.com\.br|mercadolivre\.com\.br|nuvemshop\.com\.br|lojaintegrada\.com\.br|myshopify\.com)$/;

const INFO_STRONG = /\be-?books?\b|\bpdfs?\b|apostila|mapas? menta(l|is)|atlas (visual|ilustrado)|\bfichas\b|acesso (imediato|vitalicio|completo)|vitalici[ao]|curso online|cursos? gratuit|metodo|mentoria|masterclass|infoproduto|planilhas?|videoaulas?|aulas? (gratuitas?|gravadas?|ao vivo|online)|treinos? ao vivo|passo a passo|(modelos|artes|arquivos|material|materiais|kit) (prontos? |digita(l|is) )?(editave(l|is)|digita(l|is)|para imprimir|em pdf)|editavel no canva|no canva|download|receitas? (de|para|que|praticas|faceis)|\+ ?\d+ receitas|\bbonus\b|libro digital|curso en linea|online course|cheat sheets?|templates?/g;
const INFO_WEAK = /\bcursos?\b|\baulas?\b|\baprend[aei]|\bguia\b|\bdesafio\b|\bbaix(e|ar)\b|\bconcurso|\baprova(do|cao)|\batividades\b|\bquiz\b|\bprotocolo\b|\bcertificado\b|garantia de \d+ dias|\btreinamento\b|\bpor (apenas |so )?r\$ ?\d{1,2}([,.]\d{2})?\b/g;
const SHOP = /frete gratis|\bentrega (rapida|gratis|para todo)|pague (na|apos a) entrega|\btamanhos?\b|\bestoque\b|leve (outro|\d)|compre \d|\bloja\b|em ate \d+x|\bcalcinha|\btenis\b|\broupas?\b|\bvestido|\bsemijoias?|\bcaneca|\bgarrafa|livro fisico|\bcolecao\b|\bpecas\b|\bacessorios\b|free shipping|envio gratis/g;
const SERVICE = /\bagende\b|\bagendar\b|\bconsulta\b|\bclinica\b|\bhotel\b|\bresort\b|\bhospedagem\b|\bdiarias?\b|\bigreja\b|\badvogad[ao]|\bcirurgia|\borcamento\b|\bunidade\b|\bvestibular\b|\bmatricul|\bposgraduacao|\bpos-graduacao|\bconserto\b|\bvisite\b|assistencia tecnica/g;

const SHOP_CATEGORY = /clothing|vestuario|jewel|shoe|calcado|electronics|retail|accessor|furniture|industrial|food|stationery|toys|phone|cosmetic|beauty supplies/;
const SERVICE_CATEGORY = /hotel|resort|lawyer|legal|advoga|surgeon|dentist|igreja|church|organization|college|university|city hall|government|real estate|imobili|beauty salon|rental|restaurant|hospital|non-?profit|financial/;
const INFO_CATEGORY = /education|educaca?o|educacional|digital creator|criador de conteudo|coach|author|writer|website/;

const hits = (text, re) => new Set(text.match(re) ?? []).size;

/** info: produto digital, curso ou mentoria · shop: produto físico · app: aplicativo · other: serviço local, instituição e o que não deu para identificar. */
export function kindOf(ad) {
  const domain = ad.domain ?? '', cta = plain(ad.cta), text = plain([ad.title, ad.text, ad.description].join(' ')), name = plain(ad.pageName);
  if (APP_STORE.test(domain) || APP_CTA.test(cta)) return 'app';
  const category = plain((ad.pageCategories ?? []).join(' '));
  const info = 2 * hits(text, INFO_STRONG) + hits(text, INFO_WEAK) + hits(name, INFO_STRONG) + hits(name, INFO_WEAK) + (INFO_HOST.test(domain) ? 3 : 0) + (INFO_CATEGORY.test(category) ? 1 : 0);
  const shop = 2 * hits(text, SHOP) + hits(name, SHOP) + (SHOP_HOST.test(domain) ? 5 : 0) + (SHOP_CATEGORY.test(category) ? 3 : 0) + (cta === 'comprar agora' ? 2 : 0);
  const other = 2 * hits(text, SERVICE) + 2 * hits(name, SERVICE) + (SERVICE_CATEGORY.test(category) ? 4 : 0);
  const best = Math.max(info, shop, other);
  if (!best) return 'other';
  return info === best ? 'info' : shop === best ? 'shop' : 'other';
}
