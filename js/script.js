/* GradeCalc — médias ponderadas por disciplina, situação e simulação da nota necessária */

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const escapar = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const banco = {
  ler(k, padrao) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? padrao; } catch { return padrao; } },
  salvar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem storage */ } }
};
const PRESETS = [{ max: 10, min: 7, minFinal: 5, peso: 50 }, { max: 10, min: 6, minFinal: 5, peso: 50 }, { max: 10, min: 5, minFinal: 5, peso: 0, semFinal: true }, { max: 100, min: 70, minFinal: 50, peso: 50 }];
let regras = { ...PRESETS[0], ...banco.ler('gc_regras', {}) };
let discs = banco.ler('gc_discs', null) ?? [
  { id: 1, nome: 'Matemática', avals: [{ n: 'Prova 1', p: 3, v: 6.5 }, { n: 'Prova 2', p: 3, v: 7.0 }, { n: 'Trabalho', p: 2, v: 9.0 }, { n: 'Prova 3', p: 2, v: null }], final: null },
  { id: 2, nome: 'Português', avals: [{ n: 'Prova 1', p: 4, v: 8.5 }, { n: 'Redação', p: 3, v: 9.0 }, { n: 'Seminário', p: 3, v: 8.0 }], final: null },
  { id: 3, nome: 'Física', avals: [{ n: 'Prova 1', p: 1, v: 4.0 }, { n: 'Prova 2', p: 1, v: 5.5 }, { n: 'Lista de exercícios', p: 1, v: 6.0 }], final: null },
  { id: 4, nome: 'História', avals: [{ n: 'Prova 1', p: 1, v: 2.5 }, { n: 'Prova 2', p: 1, v: 3.0 }], final: null }
];
const salvar = () => { banco.salvar('gc_discs', discs); banco.salvar('gc_regras', regras); };
const fmt = (n) => (Math.round(n * 100) / 100).toLocaleString('pt-BR', { minimumFractionDigits: regras.max > 10 ? 0 : 1, maximumFractionDigits: 2 });
const COR = { aprovado: 'var(--verde)', final: 'var(--amarelo)', andamento: 'var(--azul)', reprovado: 'var(--vermelho)', vazio: '#a0a8bf' };

/* ---------- Cálculo ---------- */
// média ponderada considerando só as notas lançadas; e quanto precisa nas que faltam
function analisar(d) {
  const valid = d.avals.filter((a) => +a.p > 0);
  const totW = valid.reduce((s, a) => s + +a.p, 0);
  const feitas = valid.filter((a) => a.v !== null && a.v !== '');
  const wFeito = feitas.reduce((s, a) => s + +a.p, 0), soma = feitas.reduce((s, a) => s + a.v * a.p, 0);
  const parcial = wFeito ? soma / wFeito : null;
  const falta = totW - wFeito;
  const r = { parcial, totW, falta, media: null, situacao: 'vazio' };
  if (!totW || !wFeito) return r;
  if (falta > 0) {
    // nota necessária (igual em todas as avaliações que faltam) para fechar a média de aprovação
    const precisa = (regras.min * totW - soma) / falta;
    r.precisa = precisa; r.situacao = 'andamento';
    r.texto = precisa <= 0 ? 'Já garantiu a média, mesmo zerando o resto ✓' : precisa > regras.max ? `Mesmo tirando ${fmt(regras.max)} no resto, vai para a ${regras.semFinal ? 'reprovação' : 'prova final'}` : valid.length - feitas.length === 1 ? `Precisa tirar ${fmt(precisa)} na avaliação que falta` : `Precisa de média ${fmt(precisa)} nas ${valid.length - feitas.length} avaliações que faltam`;
    return r;
  }
  r.media = soma / totW;
  if (r.media >= regras.min) { r.situacao = 'aprovado'; r.texto = 'Aprovado direto'; return r; }
  if (regras.semFinal) { r.situacao = 'reprovado'; r.texto = `Faltaram ${fmt(regras.min - r.media)} pontos`; return r; }
  const pm = regras.peso / 100;
  // média final = média × peso + prova final × (1 − peso)
  const precisaFinal = (regras.minFinal - r.media * pm) / (1 - pm);
  r.precisaFinal = precisaFinal;
  if (d.final !== null && d.final !== '') {
    r.mediaFinal = r.media * pm + d.final * (1 - pm);
    r.situacao = r.mediaFinal >= regras.minFinal ? 'aprovado' : 'reprovado';
    r.texto = r.situacao === 'aprovado' ? `Aprovado na prova final (média final ${fmt(r.mediaFinal)})` : `Reprovado na prova final (média final ${fmt(r.mediaFinal)})`;
    return r;
  }
  if (precisaFinal > regras.max) { r.situacao = 'reprovado'; r.texto = `Nem com ${fmt(regras.max)} na final dá para passar (precisaria de ${fmt(precisaFinal)})`; return r; }
  r.situacao = 'final'; r.texto = `Prova final: precisa tirar ${fmt(Math.max(0, precisaFinal))}`;
  return r;
}

/* ---------- Desenho ---------- */
function desenhar() {
  const res = discs.map((d) => ({ d, a: analisar(d) }));
  const cont = (s) => res.filter((x) => x.a.situacao === s).length;
  const medias = res.map((x) => x.a.mediaFinal ?? x.a.media ?? x.a.parcial).filter((m) => m !== null && m !== undefined);
  const geral = medias.length ? medias.reduce((s, m) => s + m, 0) / medias.length : null;
  $('#resumo').innerHTML = `<div class="res"><small>Média geral</small><b>${geral !== null ? fmt(geral) : '—'}</b></div>
    <div class="res" style="--c:var(--verde)"><small>Aprovado</small><b>${cont('aprovado')}</b></div>
    <div class="res" style="--c:var(--amarelo)"><small>Em andamento / final</small><b>${cont('andamento') + cont('final')}</b></div>
    <div class="res" style="--c:var(--vermelho)"><small>Reprovado</small><b>${cont('reprovado')}</b></div>`;
  $('#disciplinas').innerHTML = res.length ? res.map(({ d, a }) => {
    const c = COR[a.situacao], m = a.mediaFinal ?? a.media ?? a.parcial;
    const titulo = { aprovado: 'Aprovado ✓', final: 'Prova final', andamento: 'Em andamento', reprovado: 'Reprovado', vazio: 'Sem notas' }[a.situacao];
    return `<article class="disc" data-id="${d.id}">
      <div class="disc__topo"><input value="${escapar(d.nome)}" data-campo="nome" aria-label="Nome da disciplina" maxlength="40"><button class="mini" data-tirar-disc aria-label="Remover ${escapar(d.nome)}">✕</button></div>
      <div class="cab-aval"><span>Avaliação</span><span>Peso</span><span>Nota</span><span></span></div>
      <div class="avals">${d.avals.map((v, i) => `<div class="aval" data-i="${i}">
        <input value="${escapar(v.n)}" data-campo="n" aria-label="Nome da avaliação" maxlength="30">
        <input class="peso" type="number" min="0" step="0.5" value="${v.p}" data-campo="p" aria-label="Peso">
        <input class="nota ${v.v !== null && (v.v < 0 || v.v > regras.max) ? 'invalida' : ''}" type="number" min="0" max="${regras.max}" step="0.1" value="${v.v ?? ''}" placeholder="?" data-campo="v" aria-label="Nota de ${escapar(v.n)}">
        <button class="mini" data-tirar-aval aria-label="Remover avaliação">✕</button></div>`).join('')}</div>
      <button class="add-aval" data-add-aval>+ Avaliação</button>
      ${a.situacao === 'final' || (a.precisaFinal !== undefined && !regras.semFinal) ? `<label class="final-box">Nota da prova final<input type="number" min="0" max="${regras.max}" step="0.1" value="${d.final ?? ''}" placeholder="?" data-final aria-label="Nota da prova final"></label>` : ''}
      <div class="situacao" style="--c:${c}"><span class="media">${m !== null && m !== undefined ? fmt(m) : '—'}</span><b>${titulo}</b><small>${a.texto || 'Lance as notas para ver a situação.'}${a.situacao === 'andamento' ? ` · média parcial ${fmt(a.parcial)}` : ''}</small>
        <span class="barra"><i style="width:${Math.min(100, ((m ?? 0) / regras.max) * 100)}%"></i><span style="left:${(regras.min / regras.max) * 100}%" title="Média para aprovar"></span></span></div>
    </article>`;
  }).join('') : '<p class="vazio">Adicione sua primeira disciplina abaixo.</p>';
}

/* ---------- Edição (salva enquanto digita, redesenha ao sair do campo) ---------- */
const discDe = (el) => discs.find((d) => d.id === +el.closest('.disc').dataset.id);
$('#disciplinas').addEventListener('input', (e) => {
  const el = e.target, d = discDe(el); if (!d) return;
  if (el.dataset.final !== undefined) { d.final = el.value === '' ? null : Math.min(regras.max, Math.max(0, +el.value)); }
  else if (el.dataset.campo === 'nome') d.nome = el.value;
  else if (el.dataset.campo) {
    const a = d.avals[+el.closest('.aval').dataset.i];
    if (el.dataset.campo === 'n') a.n = el.value;
    if (el.dataset.campo === 'p') a.p = Math.max(0, +el.value || 0);
    if (el.dataset.campo === 'v') { a.v = el.value === '' ? null : +el.value; el.classList.toggle('invalida', a.v !== null && (a.v < 0 || a.v > regras.max)); }
  }
  salvar();
  // atualiza só o rodapé da disciplina para não perder o foco
  if (['v', 'p'].includes(el.dataset.campo) || el.dataset.final !== undefined) atualizarCard(el.closest('.disc'), d);
});
function atualizarCard(card, d) {
  const foco = document.activeElement, sel = foco && card.contains(foco) ? [foco.dataset.campo, foco.closest('.aval')?.dataset.i, foco.dataset.final !== undefined] : null;
  desenhar();
  if (sel) {
    const novo = $(`.disc[data-id="${d.id}"]`);
    const alvo = sel[2] ? novo.querySelector('[data-final]') : novo.querySelector(`.aval[data-i="${sel[1]}"] [data-campo="${sel[0]}"]`);
    if (alvo) { alvo.focus(); const v = alvo.value; if (alvo.type === 'text') alvo.setSelectionRange(v.length, v.length); }
  }
}
$('#disciplinas').addEventListener('click', (e) => {
  const d = e.target.closest('.disc') && discDe(e.target); if (!d) return;
  if (e.target.closest('[data-add-aval]')) { d.avals.push({ n: `Avaliação ${d.avals.length + 1}`, p: 1, v: null }); salvar(); desenhar(); $(`.disc[data-id="${d.id}"] .aval:last-child [data-campo="v"]`).focus(); }
  if (e.target.closest('[data-tirar-aval]')) { d.avals.splice(+e.target.closest('.aval').dataset.i, 1); salvar(); desenhar(); }
  if (e.target.closest('[data-tirar-disc]')) {
    const b = e.target.closest('[data-tirar-disc]');
    if (b.textContent !== '?') { b.textContent = '?'; b.title = 'Clique de novo para remover'; return; }
    discs = discs.filter((x) => x !== d); salvar(); desenhar(); toast(`${d.nome} removida`);
  }
});
$('#form-disc').addEventListener('submit', (e) => {
  e.preventDefault();
  const nome = $('#nova-disc').value.trim(); if (!nome) return;
  const d = { id: Date.now(), nome, avals: [{ n: 'Prova 1', p: 1, v: null }, { n: 'Prova 2', p: 1, v: null }], final: null };
  discs.push(d); $('#nova-disc').value = ''; salvar(); desenhar();
  $(`.disc[data-id="${d.id}"] [data-campo="v"]`).focus();
});

/* ---------- Regras ---------- */
function explicar() {
  const max = +$('#r-max').value, min = +$('#r-min').value, mf = +$('#r-minfinal').value, p = +$('#r-peso').value;
  $('#r-explica').innerHTML = `Aprova direto com média <b>${min}</b> ou mais (de ${max}). Abaixo disso, faz prova final e precisa de média final <b>${mf}</b>, calculada como <b>${p}% da média + ${100 - p}% da prova final</b>.`;
}
['r-max', 'r-min', 'r-minfinal', 'r-peso'].forEach((id) => $('#' + id).addEventListener('input', explicar));
$('#abrir-regras').addEventListener('click', () => {
  $('#r-max').value = regras.max; $('#r-min').value = regras.min; $('#r-minfinal').value = regras.minFinal; $('#r-peso').value = regras.peso;
  explicar(); $('#dlg-regras').returnValue = ''; $('#dlg-regras').showModal();
});
let presetSemFinal = regras.semFinal;
$$('[data-preset]').forEach((b) => b.addEventListener('click', () => {
  const p = PRESETS[+b.dataset.preset];
  $('#r-max').value = p.max; $('#r-min').value = p.min; $('#r-minfinal').value = p.minFinal; $('#r-peso').value = p.peso; presetSemFinal = !!p.semFinal; explicar();
}));
$('#dlg-regras').addEventListener('close', () => {
  if ($('#dlg-regras').returnValue !== 'salvar') { presetSemFinal = regras.semFinal; return; }
  regras = { max: +$('#r-max').value || 10, min: +$('#r-min').value || 0, minFinal: +$('#r-minfinal').value || 0, peso: Math.min(90, +$('#r-peso').value || 0), semFinal: presetSemFinal };
  salvar(); desenhar(); toast('Regras atualizadas');
});

let tt;
function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => { t.hidden = true; }, 2200); }

desenhar();
