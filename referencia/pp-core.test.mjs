import test from 'node:test'
import assert from 'node:assert/strict'
import { campanha, aceitaPacote, eventoJogo, marcoSemana, receberEvento, cardMilhao } from './pp-core.mjs'
const p = { partida:'run_0123456789', origem:'comer', uf:'SP', semana:0 }
const url = 'https://poderparalelo.app.br/?utm_source=instagram&utm_medium=organic_social&utm_campaign=primeiro_milhao&utm_content=lava_rapido'
const site = 'https://poderparalelo.app.br'
const janela = {}
const mensagem = { source:janela, origin:site, data:{ origem:'poder-paralelo',tipo:'telemetria-v1',
  dados:eventoJogo('game_start',p) } }
test('atribui apenas campanha conhecida e descarta dados externos',()=>{
  const c=campanha(url+'&nome=Teste')
  assert.equal(c.utm_source,'instagram')
  assert.equal(Object.keys(c).length,4)
  assert.ok(!('nome' in c))
})
test('rejeita código livre, repetição e campanha incompleta',()=>{
  for(const u of [url+'&utm_source=youtube',url.replace('instagram','valor_livre'),site])
    assert.equal(campanha(u),null)
})
test('somente partidas compatíveis em andamento recebem oferta de pacote',()=>{
  for (const ori of ['cria','raul']) {
    assert.equal(aceitaPacote({ori}),true)
    assert.equal(aceitaPacote({ori,fim:'preso'}),false)
  }
  for(const x of [null,{}, {ori:'comer'}, {ori:'herd'}, {ori:'cont'}]) assert.equal(aceitaPacote(x),false)
})
test('save nunca vira início, compra ou crédito',()=>{
  for(const evento of ['save','purchase','creditado','refund','delivery_confirmed'])
    assert.equal(eventoJogo(evento,p),null)
})
test('somente campos permitidos saem do jogo',()=>{
  const e=eventoJogo('game_start',{...p,nome:'teste',dados:{},valor:123,email:'teste'})
  assert.deepEqual(Object.keys(e).sort(),['chave','evento','origem','partida','semana','uf','v'])
})
test('marcos recebem chaves estáveis, retomadas são ocorrências distintas',()=>{
  const key = eventoJogo('game_start',p).chave
  assert.equal(key,eventoJogo('game_start',p).chave)
  assert.notEqual(key,eventoJogo('game_start',{...p,partida:'run_98765432'}).chave)
  assert.ok(!('chave' in eventoJogo('game_resume',p)))
})
test('semanas 1 e 10 só contam na transição correta',()=>{
  const resultado=[]
  for(let i=0;i<15;i++) {
    const e=marcoSemana(i,{...p,semana:i+1})
    if(e) resultado.push(e.evento)
  }
  assert.deepEqual(resultado,['week_1_complete','week_10_complete'])
  assert.equal(marcoSemana(10,{...p,semana:10}),null)
  assert.equal(marcoSemana(0,{...p,semana:10}),null)
})
test('recusa estado, origem ou semana inválidos',()=>{
  for(const invalido of [{uf:'XX'},{origem:'outra'},{semana:-1},{semana:0.5},{partida:'a'}])
    assert.equal(eventoJogo('game_start',{...p,...invalido}),null)
})
test('conquistas diferentes geram chaves diferentes e dados livres são descartados',()=>{
  const f=conquista=>eventoJogo('achievement_unlocked',{...p,conquista})
  assert.notEqual(f('milhao').chave,f('legal').chave)
  assert.equal(f('texto_livre'),null)
})
test('receptor exige janela e origem corretas',()=>{
  assert.equal(receberEvento(mensagem,janela,site).evento,'game_start')
  assert.equal(receberEvento(mensagem,{},site),null)
  assert.equal(receberEvento(mensagem,janela,'https://example.org'),null)
  assert.equal(receberEvento(mensagem,janela,'*'),null)
})
test('receptor não emite compra nem aceita outra versão',()=>{
  for (const delta of [{evento:'purchase'},{v:2}]) {
    const data={...mensagem.data,dados:{...mensagem.data.dados,...delta}}
    assert.equal(receberEvento({...mensagem,data},janela,site),null)
  }
})
test('card exige conquista e mantém semana original sem divulgar nome',()=>{
  assert.equal(cardMilhao({ori:'comer',conq:[]},'São Paulo'),null)
  const s={nome:'TestePrivado',ori:'comer',w:90,conq:[{id:'milhao',w:58}]}
  const card=cardMilhao(s,'São Paulo')
  assert.equal(card.resultado,'Semana 58')
  assert.ok(!JSON.stringify(card).includes('TestePrivado'))
  assert.equal(cardMilhao(s,'São Paulo',false).contexto,'')
  assert.equal(campanha(card.link).utm_content,'card')
})
test('cancelar não conta como envio',()=>{
  assert.equal(eventoJogo('share_result',{...p,resultado:'cancelado'}).resultado,'cancelado')
  assert.equal(eventoJogo('share_result',{...p,resultado:'publicado'}),null)
})

test('ocorrência: id do jogo é mantido se válido e recusado se livre',()=>{
  const id='ev_'+'a1'.repeat(12)
  assert.equal(eventoJogo('game_start',{...p,id}).id,id)
  assert.equal(eventoJogo('game_start',{...p,id:'qualquer'}),null)
  assert.ok(!('id' in eventoJogo('game_start',p)))
})
test('conquistas do jogo real são aceitas',()=>{
  for (const c of ['dono-central','rei-golpe','el-depfed','casa-mae','cabeca'])
    assert.ok(eventoJogo('achievement_unlocked',{...p,conquista:c}))
})
