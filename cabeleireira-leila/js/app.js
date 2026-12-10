/* Cabeleireira Leila - comportamento da página */
(() => {
  'use strict';

  const SUPABASE_URL = 'https://qhnmlzsociestkpxkiyj.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_9crySxqnBfoDRmRSEBBGSA_E5DDFGkn';
  const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

  const SERVICOS = [
    { id: 'corte',       nome: 'Corte feminino',       preco: 80,  duracao: '1h',     img: 'assets/img/corte.svg',       desc: 'Corte sob medida para o formato do rosto e o tipo do fio, com finalização.' },
    { id: 'escova',      nome: 'Escova modelada',      preco: 60,  duracao: '45 min', img: 'assets/img/escova.svg',      desc: 'Lavagem, escova e ondas ou fios lisos para sair do salão pronta.' },
    { id: 'coloracao',   nome: 'Coloração',            preco: 180, duracao: '2h30',   img: 'assets/img/coloracao.svg',   desc: 'Cor uniforme ou mechas, com produtos que cuidam da fibra capilar.' },
    { id: 'hidratacao',  nome: 'Hidratação profunda',  preco: 90,  duracao: '1h15',   img: 'assets/img/hidratacao.svg',  desc: 'Reposição de água e nutrientes para fios macios e com brilho.' },
    { id: 'alisamento',  nome: 'Alisamento',           preco: 250, duracao: '3h',     img: 'assets/img/alisamento.svg',  desc: 'Redução de volume e frizz com acabamento liso e natural.' },
    { id: 'manicure',    nome: 'Manicure e pedicure',  preco: 70,  duracao: '1h30',   img: 'assets/img/manicure.svg',    desc: 'Cutilagem, esmaltação e hidratação das mãos e dos pés.' },
    { id: 'sobrancelha', nome: 'Design de sobrancelha',preco: 45,  duracao: '30 min', img: 'assets/img/sobrancelha.svg', desc: 'Desenho que valoriza o seu olhar, com pinça ou linha.' },
    { id: 'maquiagem',   nome: 'Maquiagem',            preco: 150, duracao: '1h15',   img: 'assets/img/maquiagem.svg',   desc: 'Make para festas, formaturas e eventos, com cílios e fixação.' }
  ];

  const HORAS = ['09:00','10:00','11:00','12:00','13:00','14:00','15:00','16:00','17:00','18:00'];

  const $ = (sel) => document.querySelector(sel);
  const el = {
    lista: $('#lista-servicos'),
    form: $('#form-agendamento'),
    id: $('#agendamento-id'),
    nome: $('#nome'),
    telefone: $('#telefone'),
    email: $('#email'),
    servico: $('#servico'),
    data: $('#data'),
    hora: $('#hora'),
    obs: $('#observacoes'),
    btnSalvar: $('#btn-salvar'),
    btnDescartar: $('#btn-cancelar-edicao'),
    aviso: $('#aviso'),
    tituloForm: $('#titulo-form'),
    textoForm: $('#texto-form'),
    secaoAgendar: $('#agendar'),
    resumo: $('#resumo'),
    resumoNome: $('#resumo-nome'),
    resumoPreco: $('#resumo-preco'),
    formBusca: $('#form-busca'),
    buscaTel: $('#busca-telefone'),
    avisoBusca: $('#aviso-busca'),
    listaAg: $('#lista-agendamentos')
  };

  let editando = null; // objeto do agendamento em edição
  let telefoneBuscado = '';

  /* ---------- utilidades ---------- */
  const brl = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 0 });
  const digitos = (s) => String(s || '').replace(/\D/g, '');
  const servicoPorId = (id) => SERVICOS.find((s) => s.id === id);
  const MESES = ['JAN','FEV','MAR','ABR','MAI','JUN','JUL','AGO','SET','OUT','NOV','DEZ'];

  function hojeISO() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }
  function ehDomingo(iso) {
    const [a, m, d] = iso.split('-').map(Number);
    return new Date(a, m - 1, d).getDay() === 0;
  }
  function dataBR(iso) {
    const [a, m, d] = iso.split('-');
    return `${d}/${m}/${a}`;
  }
  function mascaraTelefone(v) {
    const n = digitos(v).slice(0, 11);
    if (n.length <= 2) return n ? `(${n}` : '';
    if (n.length <= 6) return `(${n.slice(0, 2)}) ${n.slice(2)}`;
    if (n.length <= 10) return `(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}`;
    return `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`;
  }
  function criar(tag, classe, texto) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texto !== undefined) e.textContent = texto;
    return e;
  }
  function mostrarAviso(alvo, texto, tipo) {
    alvo.textContent = texto;
    alvo.className = `aviso aviso--${tipo}`;
    alvo.hidden = false;
  }
  function esconderAviso(alvo) { alvo.hidden = true; alvo.textContent = ''; }

  /* ---------- Supabase ---------- */
  function erroApi(error) {
    console.error('Erro Supabase:', error);
    if (error.code === '23505') return new Error('Esse horário acabou de ser ocupado. Escolha outro.');
    return new Error(`Algo deu errado (${error.message}). Tente novamente.`);
  }

  const semHora = (r) => ({ ...r, hora: r.hora.slice(0, 5) });

  const api = {
    async ocupados(data) {
      const { data: linhas, error } = await db
        .from('agendamentos').select('hora').eq('data', data).eq('status', 'ativo');
      if (error) throw erroApi(error);
      return linhas.map((r) => r.hora.slice(0, 5));
    },

    async buscar(telefone) {
      const { data: linhas, error } = await db
        .from('agendamentos').select('*')
        .eq('telefone', telefone).eq('status', 'ativo').gte('data', hojeISO())
        .order('data').order('hora');
      if (error) throw erroApi(error);
      return linhas.map(semHora);
    },

    async criar(c) {
      const { error } = await db.from('agendamentos').insert({
        nome: c.nome, telefone: c.telefone, email: c.email || null,
        servico: c.servico, data: c.data, hora: c.hora, observacoes: c.observacoes || null
      });
      if (error) throw erroApi(error);
    },

    async alterar(c) {
      const { data: linhas, error } = await db.from('agendamentos').update({
        nome: c.nome, email: c.email || null, servico: c.servico,
        data: c.data, hora: c.hora, observacoes: c.observacoes || null
      }).eq('id', c.id).eq('telefone', c.telefone).eq('status', 'ativo').select('id');
      if (error) throw erroApi(error);
      if (!linhas.length) throw new Error('Agendamento não encontrado.');
    },

    async cancelar(id, telefone) {
      const { data: linhas, error } = await db.from('agendamentos')
        .update({ status: 'cancelado' })
        .eq('id', id).eq('telefone', telefone).eq('status', 'ativo').select('id');
      if (error) throw erroApi(error);
      if (!linhas.length) throw new Error('Agendamento não encontrado.');
    }
  };

  /* ---------- serviços ---------- */
  function renderizarServicos() {
    el.lista.textContent = '';
    SERVICOS.forEach((s) => {
      const card = criar('article', 'servico');
      const img = criar('img', 'servico__img');
      img.src = s.img; img.alt = `Ilustração de ${s.nome.toLowerCase()}`;
      img.width = 400; img.height = 300; img.loading = 'lazy';
      const corpo = criar('div', 'servico__corpo');
      corpo.append(criar('h3', '', s.nome), criar('p', 'servico__desc', s.desc));

      const rodape = criar('div', 'servico__rodape');
      const preco = criar('div');
      preco.append(criar('span', 'servico__preco', brl(s.preco)), criar('span', 'servico__duracao', `Duração: ${s.duracao}`));
      const btn = criar('button', 'botao botao--principal botao--pequeno', 'Agendar');
      btn.type = 'button';
      btn.setAttribute('aria-label', `Agendar ${s.nome}`);
      btn.addEventListener('click', () => escolherServico(s.id));
      rodape.append(preco, btn);

      corpo.append(rodape);
      card.append(img, corpo);
      el.lista.append(card);
    });

    el.servico.textContent = '';
    el.servico.append(new Option('Escolha um serviço', ''));
    SERVICOS.forEach((s) => el.servico.append(new Option(`${s.nome} (${brl(s.preco)})`, s.id)));
  }

  function atualizarResumo() {
    const s = servicoPorId(el.servico.value);
    el.resumo.hidden = !s;
    if (s) {
      el.resumoNome.textContent = s.nome;
      el.resumoPreco.textContent = `${brl(s.preco)} · duração de ${s.duracao}`;
    }
  }

  function escolherServico(id) {
    if (editando) descartarEdicao();
    el.servico.value = id;
    atualizarResumo();
    limparErro('servico');
    el.secaoAgendar.scrollIntoView({ behavior: 'smooth' });
    setTimeout(() => el.nome.focus({ preventScroll: true }), 400);
  }

  /* ---------- horários ---------- */
  async function carregarHorarios(manter = '') {
    const data = el.data.value;
    el.hora.textContent = '';
    if (!data) {
      el.hora.append(new Option('Escolha a data primeiro', ''));
      el.hora.disabled = true;
      return;
    }
    if (ehDomingo(data)) {
      el.hora.append(new Option('Fechado aos domingos', ''));
      el.hora.disabled = true;
      mostrarErro('data', 'O salão não abre aos domingos. Escolha outro dia.');
      return;
    }
    limparErro('data');
    el.hora.append(new Option('Carregando horários...', ''));
    el.hora.disabled = true;
    let ocupados = [];
    try {
      ocupados = await api.ocupados(data);
    } catch (e) {
      mostrarAviso(el.aviso, e.message, 'erro');
    }
    // evita resposta antiga sobrescrever escolha mais nova
    if (el.data.value !== data) return;
    el.hora.textContent = '';
    el.hora.append(new Option('Escolha o horário', ''));
    HORAS.forEach((h) => {
      const ocupado = ocupados.includes(h) && h !== manter;
      const op = new Option(ocupado ? `${h} (ocupado)` : h, h);
      op.disabled = ocupado;
      el.hora.append(op);
    });
    el.hora.disabled = false;
    if (manter) el.hora.value = manter;
  }

  /* ---------- validação ---------- */
  function mostrarErro(campo, msg) {
    const small = document.querySelector(`[data-erro="${campo}"]`);
    if (!small) return;
    small.textContent = msg;
    small.closest('.campo').classList.add('invalido');
  }
  function limparErro(campo) {
    const small = document.querySelector(`[data-erro="${campo}"]`);
    if (!small) return;
    small.textContent = '';
    small.closest('.campo').classList.remove('invalido');
  }
  function validar() {
    ['nome', 'telefone', 'email', 'servico', 'data', 'hora'].forEach(limparErro);
    let primeiro = null;
    const falha = (campo, msg, input) => { mostrarErro(campo, msg); if (!primeiro) primeiro = input; };

    if (el.nome.value.trim().length < 3) falha('nome', 'Digite seu nome completo.', el.nome);
    const tel = digitos(el.telefone.value);
    if (tel.length < 10 || tel.length > 11) falha('telefone', 'Digite o telefone com DDD.', el.telefone);
    const email = el.email.value.trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) falha('email', 'Esse e-mail parece incompleto.', el.email);
    if (!el.servico.value) falha('servico', 'Escolha um serviço.', el.servico);
    if (!el.data.value) falha('data', 'Escolha uma data.', el.data);
    else if (el.data.value < hojeISO()) falha('data', 'Escolha uma data a partir de hoje.', el.data);
    else if (ehDomingo(el.data.value)) falha('data', 'O salão não abre aos domingos.', el.data);
    if (!el.hora.value) falha('hora', 'Escolha um horário.', el.hora);

    if (primeiro) primeiro.focus();
    return !primeiro;
  }

  /* ---------- salvar (inserir ou alterar) ---------- */
  async function salvar(evento) {
    evento.preventDefault();
    esconderAviso(el.aviso);
    if (!validar()) return;

    const corpo = {
      nome: el.nome.value.trim(),
      telefone: digitos(el.telefone.value),
      email: el.email.value.trim(),
      servico: el.servico.value,
      data: el.data.value,
      hora: el.hora.value,
      observacoes: el.obs.value.trim()
    };

    el.btnSalvar.disabled = true;
    el.btnSalvar.textContent = 'Salvando...';

    try {
      if (editando) {
        corpo.id = editando.id;
        await api.alterar(corpo);
        mostrarAviso(el.aviso, 'Agendamento alterado com sucesso.', 'ok');
        const tel = corpo.telefone;
        sairModoEdicao();
        el.form.reset();
        el.hora.disabled = true;
        atualizarResumo();
        el.buscaTel.value = mascaraTelefone(tel);
        await buscarAgendamentos(tel, true);
      } else {
        await api.criar(corpo);
        mostrarAviso(el.aviso, `Agendado para ${dataBR(corpo.data)} às ${corpo.hora}. Até lá!`, 'ok');
        const tel = corpo.telefone;
        el.form.reset();
        el.hora.textContent = '';
        el.hora.append(new Option('Escolha a data primeiro', ''));
        el.hora.disabled = true;
        atualizarResumo();
        el.buscaTel.value = mascaraTelefone(tel);
        await buscarAgendamentos(tel, true);
      }
    } catch (e) {
      mostrarAviso(el.aviso, e.message, 'erro');
      if (el.data.value) carregarHorarios(editando ? editando.hora : '');
    } finally {
      el.btnSalvar.disabled = false;
      el.btnSalvar.textContent = editando ? 'Salvar alterações' : 'Confirmar agendamento';
    }
  }

  /* ---------- buscar ---------- */
  async function buscarAgendamentos(telefone, silencioso = false) {
    const tel = digitos(telefone);
    esconderAviso(el.avisoBusca);
    if (tel.length < 10) {
      mostrarAviso(el.avisoBusca, 'Digite o telefone com DDD.', 'erro');
      el.listaAg.textContent = '';
      return;
    }
    telefoneBuscado = tel;
    try {
      const lista = await api.buscar(tel);
      renderizarAgendamentos(lista);
      if (!lista.length && !silencioso) {
        mostrarAviso(el.avisoBusca, 'Nenhum horário futuro encontrado para esse telefone.', 'erro');
      }
    } catch (e) {
      mostrarAviso(el.avisoBusca, e.message, 'erro');
    }
  }

  function renderizarAgendamentos(lista) {
    el.listaAg.textContent = '';
    lista.forEach((ag) => {
      const s = servicoPorId(ag.servico);
      const [, mes, dia] = ag.data.split('-');
      const li = criar('li', 'ag');

      const data = criar('div', 'ag__data');
      data.append(criar('span', 'ag__dia', dia), criar('span', 'ag__mes', MESES[Number(mes) - 1]));

      const info = criar('div');
      info.append(
        criar('h3', '', s ? s.nome : ag.servico),
        criar('p', '', `${dataBR(ag.data)} às ${ag.hora}${s ? ' · ' + brl(s.preco) : ''}`),
        criar('p', '', ag.nome)
      );

      const acoes = criar('div', 'ag__acoes');
      const bAlterar = criar('button', 'botao botao--claro botao--pequeno', 'Alterar');
      bAlterar.type = 'button';
      bAlterar.addEventListener('click', () => iniciarEdicao(ag));
      const bCancelar = criar('button', 'botao botao--perigo botao--pequeno', 'Cancelar');
      bCancelar.type = 'button';
      bCancelar.addEventListener('click', () => cancelarAgendamento(ag));
      acoes.append(bAlterar, bCancelar);

      li.append(data, info, acoes);
      el.listaAg.append(li);
    });
  }

  /* ---------- edição ---------- */
  function iniciarEdicao(ag) {
    editando = ag;
    el.id.value = ag.id;
    el.nome.value = ag.nome;
    el.telefone.value = mascaraTelefone(ag.telefone);
    el.telefone.readOnly = true;
    el.email.value = ag.email || '';
    el.servico.value = ag.servico;
    el.data.value = ag.data;
    el.obs.value = ag.observacoes || '';
    atualizarResumo();
    ['nome', 'telefone', 'email', 'servico', 'data', 'hora'].forEach(limparErro);

    el.secaoAgendar.classList.add('editando');
    el.tituloForm.textContent = 'Alterar agendamento';
    el.textoForm.textContent = 'Mude o serviço, a data ou o horário. O telefone fica bloqueado para proteger o seu agendamento.';
    el.btnSalvar.textContent = 'Salvar alterações';
    el.btnDescartar.hidden = false;
    esconderAviso(el.aviso);

    carregarHorarios(ag.hora);
    el.secaoAgendar.scrollIntoView({ behavior: 'smooth' });
  }

  function sairModoEdicao() {
    editando = null;
    el.id.value = '';
    el.telefone.readOnly = false;
    el.secaoAgendar.classList.remove('editando');
    el.tituloForm.textContent = 'Agende seu horário';
    el.textoForm.textContent = 'Preencha os dados e escolha o dia. Atendemos de segunda a sábado, em horários cheios das 9h às 18h.';
    el.btnSalvar.textContent = 'Confirmar agendamento';
    el.btnDescartar.hidden = true;
  }

  function descartarEdicao() {
    sairModoEdicao();
    el.form.reset();
    el.hora.textContent = '';
    el.hora.append(new Option('Escolha a data primeiro', ''));
    el.hora.disabled = true;
    atualizarResumo();
    esconderAviso(el.aviso);
    ['nome', 'telefone', 'email', 'servico', 'data', 'hora'].forEach(limparErro);
  }

  async function cancelarAgendamento(ag) {
    const s = servicoPorId(ag.servico);
    const ok = window.confirm(`Cancelar ${s ? s.nome : 'o serviço'} em ${dataBR(ag.data)} às ${ag.hora}?`);
    if (!ok) return;
    try {
      await api.cancelar(ag.id, ag.telefone);
      if (editando && editando.id === ag.id) descartarEdicao();
      await buscarAgendamentos(telefoneBuscado, true);
      mostrarAviso(el.avisoBusca, 'Agendamento cancelado. O horário ficou livre para outras clientes.', 'ok');
    } catch (e) {
      mostrarAviso(el.avisoBusca, e.message, 'erro');
    }
  }

  /* ---------- início ---------- */
  function iniciar() {
    $('#ano').textContent = new Date().getFullYear();
    renderizarServicos();

    el.data.min = hojeISO();
    el.telefone.addEventListener('input', () => { el.telefone.value = mascaraTelefone(el.telefone.value); });
    el.buscaTel.addEventListener('input', () => { el.buscaTel.value = mascaraTelefone(el.buscaTel.value); });
    el.servico.addEventListener('change', () => { atualizarResumo(); limparErro('servico'); });
    el.data.addEventListener('change', () => carregarHorarios(editando && el.data.value === editando.data ? editando.hora : ''));
    el.hora.addEventListener('change', () => limparErro('hora'));
    ['nome', 'telefone', 'email'].forEach((c) => el[c].addEventListener('input', () => limparErro(c)));

    el.form.addEventListener('submit', salvar);
    el.btnDescartar.addEventListener('click', descartarEdicao);
    el.formBusca.addEventListener('submit', (e) => { e.preventDefault(); buscarAgendamentos(el.buscaTel.value); });
  }

  iniciar();
})();