// Grandes marcas ocultadas por padrão nas Ofertas Escaladas. Para incluir outra, acrescente o site ou o nome da página.

const DOMAINS = `
shopee.com.br mercadolivre.com.br mercadolivre.com mercadolibre.com mercadopago.com.br mercadopago.com amazon.com.br amazon.com aliexpress.com shein.com temu.com
magazineluiza.com.br magalu.com americanas.com.br casasbahia.com.br pontofrio.com.br extra.com.br carrefour.com.br leroymerlin.com.br madeiramadeira.com.br havan.com.br
renner.com.br lojasrenner.com.br cea.com.br riachuelo.com.br marisa.com.br netshoes.com.br centauro.com.br dafiti.com.br zattini.com.br kabum.com.br olx.com.br enjoei.com.br elo7.com.br
nike.com nike.com.br adidas.com.br adidas.com on.com puma.com havaianas.com.br decathlon.com.br gocase.com.br
boticario.com.br grupoboticario.com.br natura.com.br natura-avon.com avon.com.br eudora.com.br sephora.com.br loccitaneaubresil.com belezanaweb.com.br cacaushow.com.br
infinitepay.io pierre.finance nubank.com.br c6bank.com.br c6imobiliario.com.br itau.com.br bradesco.com.br santander.com.br bb.com.br caixa.gov.br bancointer.com.br inter.co picpay.com pagbank.com.br
pagseguro.uol.com.br stone.com.br ton.com.br serasa.com.br willbank.com.br neon.com.br bancopan.com.br xpi.com.br btgpactual.com sicredi.com.br sicoob.com.br
adobe.com google.com microsoft.com apple.com openai.com canva.com lovable.dev samsung.com samsung.com.br motorola.com.br lg.com dell.com lenovo.com hp.com wix.com shopify.com hostinger.com.br hostinger.com
netflix.com primevideo.com disneyplus.com spotify.com globoplay.globo.com tiktok.com kwai.com uber.com 99app.com ifood.com.br rappi.com.br airbnb.com.br airbnb.com booking.com decolar.com 123milhas.com lalamove.com
vivo.com.br claro.com.br tim.com.br oi.com.br mcdonalds.com.br burgerking.com.br coca-cola.com.br panvel.com drogaraia.com.br drogasil.com.br drogariaspacheco.com.br
openenglish.com.br openenglish.com wizard.com.br duolingo.com anhanguera.com unopar.com.br estacio.br uninter.com unip.br descomplica.com.br alura.com.br
betano.bet.br bet365.bet.br sportingbet.bet.br superbet.bet.br novibet.bet.br kto.bet.br
`.trim().split(/\s+/);

// Links curtos usados por afiliados: o anunciante não é a marca.
const AFFILIATE = /^(s\.shopee\.com\.br|shope\.ee|s\.click\.aliexpress\.com)$/;
// Loja de aplicativos: quem anuncia é o dono do aplicativo, então vale só o nome da página.
const APP_STORE = /^(play\.google\.com|apps\.apple\.com|itunes\.apple\.com)$/;

// O nome inteiro da página, ou o começo dele seguido de outra palavra ("Shopee Brasil").
const NAMES = ['shopee', 'mercado livre', 'mercado pago', 'magazine luiza', 'magalu', 'casas bahia', 'americanas', 'shein', 'temu', 'aliexpress', 'amazon', 'o boticario', 'boticario', 'natura', 'avon', 'cacau show',
  'infinitepay', 'pierre finance', 'nubank', 'c6 bank', 'itau', 'bradesco', 'santander', 'banco do brasil', 'banco inter', 'banco pan', 'picpay', 'pagbank', 'pagseguro', 'serasa', 'adobe', 'google', 'microsoft', 'samsung',
  'netflix', 'spotify', 'ifood', 'airbnb', 'lalamove', 'tiktok', 'kwai', 'coca-cola', 'tampax', 'open english', 'duolingo', 'anhanguera', 'unip', 'unopar', 'estacio', 'uninter', 'unicesumar', 'uniasselvi', 'cruzeiro do sul', 'audible', 'quintoandar', 'betano', 'bet365', "l'occitane"];
const EXACT = ['on', 'ton', 'uber', 'vivo', 'claro', 'tim', 'lovable.dev']; // curtos demais para comparar só o começo

const plain = (s) => (s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

export function isBrand({ pageName, domain }) {
  const name = plain(pageName);
  if (EXACT.includes(name) || NAMES.some((n) => name === n || name.startsWith(`${n} `))) return true;
  if (!domain || AFFILIATE.test(domain) || APP_STORE.test(domain)) return false;
  return DOMAINS.some((d) => domain === d || domain.endsWith(`.${d}`));
}
