// Poder Paralelo · referência sem dependências. Não inicia rede, compra nem gravação.
const ORIGENS = Object.freeze({
  cria: 'Cria do Bairro', comer: 'Filho de Comerciante', herd: 'Herdeiro Político',
  cont: 'Contador', raul: 'Modo Raul'
})
const UFS = new Set(['SP','PE','PR','MT'])
// Sincronizado com o jogo (ESTADOS[].cid em js/jogo/01-base.js) em 17/12/2026.
const CIDADES = new Set(['São Paulo','Campinas','Recife','Caruaru','Curitiba','Foz do Iguaçu','Cuiabá','Rondonópolis'])
const EVENTOS = new Set(['game_start','game_resume','state_selected','origin_selected',
  'tutorial_complete','tutorial_skip','week_1_complete','week_10_complete',
  'achievement_unlocked','share_open','share_result'])
const MARCOS = new Set(['game_start','state_selected','origin_selected','tutorial_complete',
  'tutorial_skip','week_1_complete','week_10_complete','achievement_unlocked'])
const RESULTADOS = new Set(['solicitado','download','cancelado','falha'])
// Sincronizado com todas as chamadas conquista('...') do jogo em 17/12/2026.
const CONQUISTAS = new Set(['milhao','legal','absolvido','dono-bairro','dono-cidade','dono-estado',
  'dono-brasil','dono-quebrada','delator','solto','saiu','emp','mc','bolso','casa-mae',
  'cabeca','racha','racha-r','dono-central','rei-golpe',
  'el-vereador','el-prefeito','el-depest','el-depfed','el-senador','el-governador','el-presidente'])
const CODIGOS = {
  utm_source: ['instagram','tiktok','youtube','poder_paralelo'],
  utm_medium: ['organic_social','referral'],
  utm_campaign: ['primeiro_milhao'],
  utm_content: ['lava_rapido','contrato','semanas','card']
}
const idValido = v => typeof v === 'string' && /^[a-zA-Z0-9_-]{8,80}$/.test(v)
// Identificador da ocorrência, gerado pelo jogo. Repetir o envio reaproveita o mesmo id.
const ocorrenciaValida = v => typeof v === 'string' && /^ev_[a-f0-9]{24}$/.test(v)
const origemValida = v => typeof v === 'string' && Object.hasOwn(ORIGENS,v)

// O site decide se e quando pode reter a primeira campanha válida.
export function campanha(link) {
  let url
  try { url = new URL(link, 'https://poderparalelo.app.br/') } catch { return null }
  const dados = {}
  for (const [campo, valores] of Object.entries(CODIGOS)) {
    const entradas = url.searchParams.getAll(campo)
    if (entradas.length !== 1) return null
    const valor = entradas[0].trim().toLowerCase()
    if (!valores.includes(valor)) return null
    dados[campo] = valor
  }
  return dados
}

// Ajuda de interface. A autorização financeira continua no servidor.
export function aceitaPacote(partida) {
  return !!partida && !partida.fim && ['cria','raul'].includes(partida.ori)
}

// O identificador deve ser gerado pelo produto, nunca fornecido pelo jogador.
export function eventoJogo(nome, p = {}) {
  if (!EVENTOS.has(nome) || !p || !idValido(p.partida) || !origemValida(p.origem) ||
      !UFS.has(p.uf) || !Number.isSafeInteger(p.semana) || p.semana < 0) return null
  if (nome === 'week_1_complete' && p.semana !== 1) return null
  if (nome === 'week_10_complete' && p.semana !== 10) return null
  const dados = {v:1, evento:nome, partida:p.partida, origem:p.origem, uf:p.uf, semana:p.semana}
  if (p.id !== undefined) {
    if (!ocorrenciaValida(p.id)) return null
    dados.id = p.id
  }
  if (nome === 'achievement_unlocked') {
    if (!CONQUISTAS.has(p.conquista)) return null
    dados.conquista = p.conquista
  }
  if (nome === 'share_result') {
    if (!RESULTADOS.has(p.resultado)) return null
    dados.resultado = p.resultado
  }
  if (MARCOS.has(nome)) {
    dados.chave = [p.partida,nome,dados.conquista].filter(Boolean).join(':')
  }
  return dados
}

export function marcoSemana(antes, p) {
  if (!Number.isSafeInteger(antes) || !p || p.semana !== antes + 1) return null
  if (p.semana === 1) return eventoJogo('week_1_complete',p)
  if (p.semana === 10) return eventoJogo('week_10_complete',p)
  return null
}

// Faça a escuta na página. A referência da janela vem do iframe real do jogo.
export function receberEvento(ev, janelaJogo, origemEsperada) {
  if (!ev || !janelaJogo || ev.source !== janelaJogo || ev.origin !== origemEsperada) return null
  try {
    const u = new URL(origemEsperada)
    if (!['https:','http:'].includes(u.protocol) || u.origin !== origemEsperada) return null
  } catch { return null }
  const m = ev.data
  if (m?.origem !== 'poder-paralelo' || m.tipo !== 'telemetria-v1' || m.dados?.v !== 1) return null
  // Reconstruir por lista positiva em vez de repassar dados brutos do navegador.
  return eventoJogo(m.dados.evento, m.dados)
}

// Não afirme que a carreira inteira foi legal. O marco é do saldo virtual limpo.
export function cardMilhao(s, cidadeInicial, mostrarContexto = true) {
  if (!s || !Array.isArray(s.conq) || !origemValida(s.ori)) return null
  const marco = s.conq.find(c => c?.id === 'milhao')
  if (!marco || !Number.isSafeInteger(marco.w) || marco.w < 0) return null
  const contexto = mostrarContexto ? [ORIGENS[s.ori], CIDADES.has(cidadeInicial) ? cidadeInicial : null]
    .filter(Boolean).join(' · ') : ''
  return {
    marca:'PODER PARALELO · FICÇÃO 18+', titulo:'PRIMEIRO MILHÃO LIMPO',
    resultado:'Semana ' + marco.w, contexto,
    convite:'Em quantas semanas você consegue?',
    link:'https://poderparalelo.app.br/?utm_source=poder_paralelo&utm_medium=referral&utm_campaign=primeiro_milhao&utm_content=card'
  }
}
