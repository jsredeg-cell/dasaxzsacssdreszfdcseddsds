// Configuração do seu Firebase Web App
const firebaseConfig = {
  apiKey: "AIzaSyC2sJIP46hBweLMpQhGvN2q6al-RjECblk",
  authDomain: "vp-solicitacoes.firebaseapp.com",
  projectId: "vp-solicitacoes",
  storageBucket: "vp-solicitacoes.firebasestorage.app",
  messagingSenderId: "31446004473",
  appId: "1:31446004473:web:6d65a8440778b8617a6828"
};

// Variáveis de instância e controle do Firebase (carregadas dinamicamente)
let db;
let fb = {};

// Suas variáveis globais de dados
let bcrSolic = [];
let spSolic  = [];
let arquivado = [];
let cntSP = 0;

// Inicialização Assíncrona via Importação Dinâmica
async function conectarFirebase() {
  try {
    const appSDK = await import("https://www.gstatic.com/firebasejs/12.15.0/firebase-app.js");
    const firestoreSDK = await import("https://www.gstatic.com/firebasejs/12.15.0/firebase-firestore.js");

    const app = appSDK.initializeApp(firebaseConfig);
    db = firestoreSDK.getFirestore(app);

    // Mapeamento de métodos necessários para acesso global
    fb.collection = firestoreSDK.collection;
    fb.getDocs     = firestoreSDK.getDocs;
    fb.addDoc      = firestoreSDK.addDoc;
    fb.updateDoc   = firestoreSDK.updateDoc;
    fb.deleteDoc   = firestoreSDK.deleteDoc;
    fb.doc         = firestoreSDK.doc;

    console.log("🔥 Conectado com sucesso ao Firebase Firestore via Módulos Dinâmicos!");
    
    // Carrega dados da nuvem e inicializa a interface
    await loadData();
    document.getElementById('bcr-data').value = hoje();
    document.getElementById('sp-data').value  = hoje();
    gerarNumSP();
    renderPendente();
    showPage('form');
  } catch (error) {
    console.error("Erro na conexão com o banco Firebase:", error);
    toast("❌ Erro de conexão com o servidor na nuvem.");
  }
}

// Inicializa a conexão assim que a página estiver pronta
document.addEventListener('DOMContentLoaded', () => {
  conectarFirebase();
});

// Busca todas as coleções em tempo real da nuvem
async function loadData() {
  try {
    const bcrSnapshot = await fb.getDocs(fb.collection(db, "vp_bcr"));
    bcrSolic = bcrSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    const spSnapshot = await fb.getDocs(fb.collection(db, "vp_sp"));
    spSolic = spSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    const archSnapshot = await fb.getDocs(fb.collection(db, "vp_arch"));
    arquivado = archSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    recalcularContador();
  } catch (e) {
    console.error("Erro ao ler dados:", e);
    toast("❌ Erro ao sincronizar dados da nuvem.");
  }
}

// Recalcula de forma segura o sequencial incremental de solicitações
function recalcularContador() {
  let max = 0;
  spSolic.forEach(s => {
    const num = parseInt((s.solicitacao || '').split('-')[1]) || 0;
    if (num > max) max = num;
  });
  arquivado.forEach(a => {
    const num = parseInt((a.solicitacao || '').split('-')[1]) || 0;
    if (num > max) max = num;
  });
  cntSP = max;
}

// Esta função foi substituída pelas gravações diretas na nuvem
function saveData() { }

function R(v) {
  return 'R$ ' + (parseFloat(v)||0).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
}
function hoje() { return new Date().toISOString().split('T')[0]; }
function getMes(d) { return (d||'').substring(5,7); }
function getAno(d) { return (d||'').substring(0,4); }
function sLabel(s) {
  const m = { ativo:'s-ativo', editado:'s-editado', baixado:'s-baixado', pago:'s-pago', estornado:'s-estornado' };
  const t = { ativo:'Ativo', editado:'Editado', baixado:'Baixado', pago:'Pago', estornado:'Estornado' };
  return `<span class="status-badge ${m[s]||''}">${t[s]||s}</span>`;
}
function toast(msg) {
  const t = document.getElementById('toast');
  t.innerHTML = msg; t.style.display = 'block';
  clearTimeout(t._t);
  t._t = setTimeout(() => { t.style.display = 'none'; }, 3000);
}
function fecharModal(id) { document.getElementById(id).style.display = 'none'; }

function gerarNumSP() {
  recalcularContador();
  document.getElementById('sp-solicitacao').value = 'SOL-' + String(cntSP + 1).padStart(3,'0');
}

function showPage(p) {
  document.querySelectorAll('.page').forEach(pg => pg.style.display = 'none');
  document.getElementById('page-' + p).style.display = 'block';
  document.querySelectorAll('.nav-btn').forEach(nb => nb.classList.remove('active'));
  document.getElementById('nav-' + p).classList.add('active');
  if (p === 'dashboard') atualizarDash();
  if (p === 'arquivo')   renderArquivo();
}
function switchArchTab(t) {
  ['bcr','sp','est'].forEach(x => {
    document.getElementById('arch-' + x).style.display = 'none';
    document.getElementById('atab-' + x).classList.remove('active');
  });
  document.getElementById('arch-' + t).style.display = 'block';
  document.getElementById('atab-' + t).classList.add('active');
}

function toggleJuros() {
  const conta = document.getElementById('bcr-conta').value;
  const bloco = document.getElementById('bloco-juros');
  const inputValor = document.getElementById('bcr-valor');
  if (conta === 'Caixa Cartões de Crédito') {
    bloco.style.display = 'block';
    inputValor.readOnly = true;
    inputValor.style.opacity = '0.5';
    inputValor.style.cursor = 'not-allowed';
    document.getElementById('bcr-valor-principal').value = '';
    document.getElementById('bcr-valor-juros').value = '';
    inputValor.value = '';
    document.getElementById('cartao-total-label').textContent = 'R$ 0,00';
  } else {
    bloco.style.display = 'none';
    inputValor.readOnly = false;
    inputValor.style.opacity = '1';
    inputValor.style.cursor = 'text';
  }
}
function calcularTotalCartao() {
  const principal = parseFloat(document.getElementById('bcr-valor-principal').value) || 0;
  const juros     = parseFloat(document.getElementById('bcr-valor-juros').value)     || 0;
  const total     = principal + juros;
  document.getElementById('bcr-valor').value = total > 0 ? total.toFixed(2) : '';
  document.getElementById('cartao-total-label').textContent = R(total);
}
function limparJuros() {
  document.getElementById('bcr-valor-principal').value = '';
  document.getElementById('bcr-valor-juros').value = '';
  document.getElementById('bloco-juros').style.display = 'none';
  const inputValor = document.getElementById('bcr-valor');
  inputValor.readOnly = false;
  inputValor.style.opacity = '1';
  inputValor.style.cursor = 'text';
  document.getElementById('cartao-total-label').textContent = 'R$ 0,00';
}

async function adicionarBCR() {
  const data    = document.getElementById('bcr-data').value;
  const pedido  = document.getElementById('bcr-pedido').value.trim();
  const cliente = document.getElementById('bcr-cliente').value.trim();
  const valor   = parseFloat(document.getElementById('bcr-valor').value);
  const conta   = document.getElementById('bcr-conta').value;
  if (!data || !pedido || !cliente || isNaN(valor) || valor <= 0 || !conta) {
    toast('⚠️ Preencha todos os campos corretamente!'); return;
  }
  const isCartao  = conta === 'Caixa Cartões de Crédito';
  const principal = isCartao ? (parseFloat(document.getElementById('bcr-valor-principal').value) || 0) : null;
  const juros     = isCartao ? (parseFloat(document.getElementById('bcr-valor-juros').value)     || 0) : null;
  
  const novoRegistro = { data, pedido, cliente, valor, conta, principal, juros, status:'ativo', dtBaixa:null, obs:'', dtEstorno:null, obsEstorno:'' };

  try {
    const docRef = await fb.addDoc(fb.collection(db, "vp_bcr"), novoRegistro);
    bcrSolic.push({ id: docRef.id, ...novoRegistro });
    renderPendente();
    document.getElementById('bcr-pedido').value  = '';
    document.getElementById('bcr-cliente').value = '';
    document.getElementById('bcr-valor').value   = '';
    document.getElementById('bcr-conta').value   = '';
    document.getElementById('bcr-data').value    = hoje();
    limparJuros();
    toast('✅ Solicitação de baixa registrada.');
  } catch(e) {
    console.error(e);
    toast('❌ Erro ao salvar dados na nuvem.');
  }
}

async function adicionarSP() {
  const data       = document.getElementById('sp-data').value;
  const fornecedor = document.getElementById('sp-fornecedor').value.trim();
  const valor      = parseFloat(document.getElementById('sp-valor').value);
  const motivo     = document.getElementById('sp-motivo').value.trim();
  if (!data || !fornecedor || isNaN(valor) || valor <= 0 || !motivo) {
    toast('⚠️ Preencha todos os campos corretamente!'); return;
  }
  recalcularContador();
  cntSP++;
  const solicitacaoStr = 'SOL-' + String(cntSP).padStart(3,'0');
  const novoRegistro = { data, solicitacao: solicitacaoStr, fornecedor, valor, motivo, status:'ativo', dtPgto:null, obs:'', dtEstorno:null, obsEstorno:'' };

  try {
    const docRef = await fb.addDoc(fb.collection(db, "vp_sp"), novoRegistro);
    spSolic.push({ id: docRef.id, ...novoRegistro });
    gerarNumSP(); renderPendente();
    document.getElementById('sp-fornecedor').value = '';
    document.getElementById('sp-valor').value      = '';
    document.getElementById('sp-motivo').value     = '';
    document.getElementById('sp-data').value        = hoje();
    toast('✅ Solicitação de pagamento registrada.');
  } catch(e) {
    console.error(e);
    toast('❌ Erro ao salvar dados na nuvem.');
  }
}

function renderPendente() {
  const pendBCR = bcrSolic.filter(x => x.status === 'ativo' || x.status === 'editado');
  document.getElementById('badge-bcr').innerText = pendBCR.length;
  const tbodyBCR = document.getElementById('tbody-bcr');
  tbodyBCR.innerHTML = pendBCR.length === 0
    ? '<tr><td colspan="7"><div class="empty-state">Nenhuma solicitação pendente</div></td></tr>'
    : pendBCR.map(r => `<tr>
        <td>${r.data}</td><td>${r.pedido}</td><td>${r.cliente}</td>
        <td class="val-g">${R(r.valor)}</td><td>${r.conta}</td>
        <td>${sLabel(r.status)}</td>
        <td><div class="action-btns">
          <button class="btn-action btn-baixar"  onclick="abrirBaixar('${r.id}')">✅ Baixar</button>
          <button class="btn-action btn-estorno" onclick="abrirEstorno('bcr','${r.id}')">↩️ Estorno</button>
          <button class="btn-action btn-edit"    onclick="abrirEditBCR('${r.id}')">✏️ Editar</button>
          <button class="btn-action btn-delete"  onclick="abrirDel('bcr','${r.id}')">🗑️</button>
        </div></td>
      </tr>`).join('');

  const pendSP = spSolic.filter(x => x.status === 'ativo' || x.status === 'editado');
  document.getElementById('badge-sp').innerText = pendSP.length;
  const tbodySP = document.getElementById('tbody-sp');
  tbodySP.innerHTML = pendSP.length === 0
    ? '<tr><td colspan="7"><div class="empty-state">Nenhuma solicitação pendente</div></td></tr>'
    : pendSP.map(r => `<tr>
        <td>${r.data}</td><td>${r.solicitacao}</td><td>${r.fornecedor}</td>
        <td class="val-p">${R(r.valor)}</td>
        <td style="max-width:180px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${r.motivo}">${r.motivo}</td>
        <td>${sLabel(r.status)}</td>
        <td><div class="action-btns">
          <button class="btn-action btn-pagar"   onclick="abrirPagar('${r.id}')">💸 Pagar</button>
          <button class="btn-action btn-estorno" onclick="abrirEstorno('sp','${r.id}')">↩️ Estorno</button>
          <button class="btn-action btn-edit"    onclick="abrirEditSP('${r.id}')">✏️ Editar</button>
          <button class="btn-action btn-delete"  onclick="abrirDel('sp','${r.id}')">🗑️</button>
        </div></td>
      </tr>`).join('');
}

function abrirBaixar(id) {
  const r = bcrSolic.find(x => x.id === id);
  document.getElementById('modal-bcr-id').value          = r.id;
  document.getElementById('modal-bcr-cliente').innerText = r.cliente;
  document.getElementById('modal-bcr-pedido').innerText  = r.pedido;
  document.getElementById('modal-bcr-valor').innerText   = R(r.valor);
  document.getElementById('modal-bcr-data').value        = hoje();
  document.getElementById('modal-bcr-obs').value          = '';
  document.getElementById('modal-baixar-bcr').style.display = 'flex';
}

async function confirmaBaixa() {
  const id  = document.getElementById('modal-bcr-id').value;
  const dt  = document.getElementById('modal-bcr-data').value;
  const obs = document.getElementById('modal-bcr-obs').value.trim();
  if (!dt) { toast('⚠️ Preencha a data da baixa!'); return; }
  const r = bcrSolic.find(x => x.id === id);
  if (!r) return;
  r.status = 'baixado'; r.dtBaixa = dt; r.obs = obs;
  
  const novoArq = { tipo:'Baixa C/R', data:r.data, pedido:r.pedido, cliente:r.cliente, valor:r.valor, conta:r.conta, principal:r.principal, juros:r.juros, dataBaixa:dt, status:'baixado', obs, refId: id };

  try {
    await fb.updateDoc(fb.doc(db, "vp_bcr", id), { status: 'baixado', dtBaixa: dt, obs: obs });
    const docRefArch = await fb.addDoc(fb.collection(db, "vp_arch"), novoArq);
    arquivado.unshift({ id: docRefArch.id, ...novoArq });
    
    renderPendente(); renderArquivo();
    fecharModal('modal-baixar-bcr');
    toast('✅ Baixa arquivada com sucesso.');
  } catch(e) {
    console.error(e);
    toast('❌ Erro ao atualizar dados na nuvem.');
  }
}

function abrirPagar(id) {
  const r = spSolic.find(x => x.id === id);
  document.getElementById('modal-sp-id').value             = r.id;
  document.getElementById('modal-sp-fornecedor').innerText = r.fornecedor;
  document.getElementById('modal-sp-sol').innerText        = r.solicitacao;
  document.getElementById('modal-sp-valor').innerText      = R(r.valor);
  document.getElementById('modal-sp-data').value           = hoje();
  document.getElementById('modal-sp-obs').value            = '';
  document.getElementById('modal-pagar-sp').style.display  = 'flex';
}

async function confirmaPagamento() {
  const id  = document.getElementById('modal-sp-id').value;
  const dt  = document.getElementById('modal-sp-data').value;
  const obs = document.getElementById('modal-sp-obs').value.trim();
  if (!dt) { toast('⚠️ Preencha a data do pagamento!'); return; }
  const r = spSolic.find(x => x.id === id);
  if (!r) return;
  r.status = 'pago'; r.dtPgto = dt; r.obs = obs;
  
  const novoArq = { tipo:'Pagamento', data:r.data, solicitacao:r.solicitacao, fornecedor:r.fornecedor, valor:r.valor, dataPgto:dt, status:'pago', obs, refId: id };

  try {
    await fb.updateDoc(fb.doc(db, "vp_sp", id), { status: 'pago', dtPgto: dt, obs: obs });
    const docRefArch = await fb.addDoc(fb.collection(db, "vp_arch"), novoArq);
    arquivado.unshift({ id: docRefArch.id, ...novoArq });

    renderPendente(); renderArquivo();
    fecharModal('modal-pagar-sp');
    toast('💸 Pagamento arquivado com sucesso.');
  } catch(e) {
    console.error(e);
    toast('❌ Erro ao atualizar dados na nuvem.');
  }
}

function abrirEstorno(tipo, id) {
  document.getElementById('modal-estorno-motivo').value = '';
  document.getElementById('modal-estorno-tipo').value   = tipo;
  document.getElementById('modal-estorno-id').value     = id;
  const r = (tipo === 'bcr') ? bcrSolic.find(x => x.id === id) : spSolic.find(x => x.id === id);
  document.getElementById('modal-estorno-info').innerHTML = tipo === 'bcr'
    ? `<p>Cliente</p><strong>${r.cliente}</strong><p>Pedido</p><strong>${r.pedido}</strong><p>Valor</p><strong class="val-g">${R(r.valor)}</strong>`
    : `<p>Fornecedor</p><strong>${r.fornecedor}</strong><p>Nº Sol.</p><strong>${r.solicitacao}</strong><p>Valor</p><strong class="val-p">${R(r.valor)}</strong>`;
  document.getElementById('modal-estorno').style.display = 'flex';
}

async function confirmarEstorno() {
  const tipo = document.getElementById('modal-estorno-tipo').value;
  const id   = document.getElementById('modal-estorno-id').value;
  const mot  = document.getElementById('modal-estorno-motivo').value.trim();
  if (!mot) { toast('⚠️ Digite o motivo do estorno!'); return; }
  const dt = hoje();
  
  try {
    if (tipo === 'bcr') {
      const r = bcrSolic.find(x => x.id === id);
      if (!r) return;
      r.status = 'estornado'; r.dtEstorno = dt; r.obsEstorno = mot;
      
      await fb.updateDoc(fb.doc(db, "vp_bcr", id), { status: 'estornado', dtEstorno: dt, obsEstorno: mot });
      const novoArq = { tipo:'Estorno Baixa', data:r.data, ref:r.pedido, valor:r.valor, dataEstorno:dt, obsEstorno:mot, refId: id };
      const docRefArch = await fb.addDoc(fb.collection(db, "vp_arch"), novoArq);
      arquivado.unshift({ id: docRefArch.id, ...novoArq });
    } else {
      const r = spSolic.find(x => x.id === id);
      if (!r) return;
      r.status = 'estornado'; r.dtEstorno = dt; r.obsEstorno = mot;
      
      await fb.updateDoc(fb.doc(db, "vp_sp", id), { status: 'estornado', dtEstorno: dt, obsEstorno: mot });
      const novoArq = { tipo:'Estorno Pagamento', data:r.data, ref:r.solicitacao, valor:r.valor, dataEstorno:dt, obsEstorno:mot, refId: id };
      const docRefArch = await fb.addDoc(fb.collection(db, "vp_arch"), novoArq);
      arquivado.unshift({ id: docRefArch.id, ...novoArq });
    }
    renderPendente(); renderArquivo();
    fecharModal('modal-estorno');
    toast('↩️ Estorno registrado.');
  } catch(e) {
    console.error(e);
    toast('❌ Erro ao registrar estorno.');
  }
}

function abrirEditBCR(id) {
  const r = bcrSolic.find(x => x.id === id);
  document.getElementById('edit-bcr-id').value      = r.id;
  document.getElementById('edit-bcr-data').value    = r.data;
  document.getElementById('edit-bcr-pedido').value  = r.pedido;
  document.getElementById('edit-bcr-cliente').value = r.cliente;
  document.getElementById('edit-bcr-valor').value   = r.valor;
  document.getElementById('edit-bcr-conta').value   = r.conta;
  document.getElementById('modal-edit-bcr').style.display = 'flex';
}

async function salvarEditBCR() {
  const id = document.getElementById('edit-bcr-id').value;
  const r  = bcrSolic.find(x => x.id === id);
  if (!r) return;
  const data    = document.getElementById('edit-bcr-data').value;
  const pedido  = document.getElementById('edit-bcr-pedido').value.trim();
  const cliente = document.getElementById('edit-bcr-cliente').value.trim();
  const valor   = parseFloat(document.getElementById('edit-bcr-valor').value);
  const conta   = document.getElementById('edit-bcr-conta').value;
  
  let status = r.status;
  if (status === 'ativo') status = 'editado';

  try {
    await fb.updateDoc(fb.doc(db, "vp_bcr", id), { data, pedido, cliente, valor, conta, status });
    r.data = data; r.pedido = pedido; r.cliente = cliente; r.valor = valor; r.conta = conta; r.status = status;
    renderPendente();
    fecharModal('modal-edit-bcr');
    toast('✏️ Registro atualizado.');
  } catch(e) {
    console.error(e);
    toast('❌ Erro ao editar registro.');
  }
}

function abrirEditSP(id) {
  const r = spSolic.find(x => x.id === id);
  document.getElementById('edit-sp-id').value          = r.id;
  document.getElementById('edit-sp-data').value        = r.data;
  document.getElementById('edit-sp-solicitacao').value = r.solicitacao;
  document.getElementById('edit-sp-fornecedor').value  = r.fornecedor;
  document.getElementById('edit-sp-valor').value       = r.valor;
  document.getElementById('edit-sp-motivo').value      = r.motivo;
  document.getElementById('modal-edit-sp').style.display = 'flex';
}

async function salvarEditSP() {
  const id = document.getElementById('edit-sp-id').value;
  const r  = spSolic.find(x => x.id === id);
  if (!r) return;
  const data        = document.getElementById('edit-sp-data').value;
  const fornecedor = document.getElementById('edit-sp-fornecedor').value.trim();
  const valor      = parseFloat(document.getElementById('edit-sp-valor').value);
  const motivo     = document.getElementById('edit-sp-motivo').value.trim();
  
  let status = r.status;
  if (status === 'ativo') status = 'editado';

  try {
    await fb.updateDoc(fb.doc(db, "vp_sp", id), { data, fornecedor, valor, motivo, status });
    r.data = data; r.fornecedor = fornecedor; r.valor = valor; r.motivo = motivo; r.status = status;
    renderPendente();
    fecharModal('modal-edit-sp');
    toast('✏️ Registro atualizado.');
  } catch(e) {
    console.error(e);
    toast('❌ Erro ao editar registro.');
  }
}

function abrirDel(tipo, id) {
  document.getElementById('del-btn-ok').onclick = async () => {
    try {
      if (tipo === 'bcr') {
        await fb.deleteDoc(fb.doc(db, "vp_bcr", id));
        bcrSolic = bcrSolic.filter(x => x.id !== id);
      }
      if (tipo === 'sp') {
        await fb.deleteDoc(fb.doc(db, "vp_sp", id));
        spSolic  = spSolic.filter(x => x.id !== id);
      }
      renderPendente(); renderArquivo();
      fecharModal('modal-del');
      toast('🗑️ Registro excluído.');
    } catch(e) {
      console.error(e);
      toast('❌ Erro ao remover dados da nuvem.');
    }
  };
  document.getElementById('modal-del').style.display = 'flex';
}

function renderArquivo() {
  const baixados = bcrSolic.filter(x => x.status === 'baixado');
  document.getElementById('badge-arch-bcr').innerText = baixados.length;
  const tbBCR = document.getElementById('tbody-arc-bcr');
  tbBCR.innerHTML = baixados.length === 0
    ? '<tr><td colspan="9"><div class="empty-state">Nenhuma baixa arquivada</div></td></tr>'
    : baixados.map(r => `<tr>
        <td>${r.data}</td><td>${r.pedido}</td><td>${r.cliente}</td>
        <td class="val-g">${R(r.valor)}</td><td>${r.conta}</td>
        <td>${r.dtBaixa||'-'}</td><td>${r.obs||'-'}</td>
        <td>${sLabel(r.status)}</td>
        <td><button class="btn-action btn-estorno" onclick="abrirEstorno('bcr','${r.id}')">↩️ Estornar</button></td>
      </tr>`).join('');

  const pagos = spSolic.filter(x => x.status === 'pago');
  document.getElementById('badge-arch-sp').innerText = pagos.length;
  const tbSP = document.getElementById('tbody-arc-sp');
  tbSP.innerHTML = pagos.length === 0
    ? '<tr><td colspan="8"><div class="empty-state">Nenhum pagamento arquivado</div></td></tr>'
    : pagos.map(r => `<tr>
        <td>${r.data}</td><td>${r.solicitacao}</td><td>${r.fornecedor}</td>
        <td class="val-p">${R(r.valor)}</td>
        <td>${r.dtPgto||'-'}</td><td>${r.obs||'-'}</td>
        <td>${sLabel(r.status)}</td>
        <td><button class="btn-action btn-estorno" onclick="abrirEstorno('sp','${r.id}')">↩️ Estornar</button></td>
      </tr>`).join('');

  const ests = arquivado.filter(r => r.tipo === 'Estorno Baixa' || r.tipo === 'Estorno Pagamento');
  document.getElementById('badge-arch-est').innerText = ests.length;
  const tbEst = document.getElementById('tbody-arc-est');
  tbEst.innerHTML = ests.length === 0
    ? '<tr><td colspan="6"><div class="empty-state">Nenhum estorno arquivado</div></td></tr>'
    : ests.map(r => `<tr>
        <td>${r.tipo}</td><td>${r.data}</td><td>${r.ref}</td>
        <td class="val-g">${R(r.valor)}</td>
        <td>${r.dataEstorno||'-'}</td><td>${r.obsEstorno||'-'}</td>
      </tr>`).join('');
}

function atualizarDash() {
  const mes = document.getElementById('dash-mes').value;
  const ano = document.getElementById('dash-ano').value;
  const filtrar = arr => arr.filter(r => {
    const m = getMes(r.data), a = getAno(r.data);
    return (mes === 'todos' || m === mes) && (ano === 'todos' || a === ano);
  });
  const bcrF = filtrar(bcrSolic);
  const spF  = filtrar(spSolic);
  const totalBaixado = bcrF.filter(r => r.status === 'baixado').reduce((a,b) => a+b.valor, 0);
  const totalPago    = spF.filter(r  => r.status === 'pago').reduce((a,b)    => a+b.valor, 0);
  const totalEst     = arquivado.filter(r => r.tipo.startsWith('Estorno')).length;
  document.getElementById('dash-solic-bcr').innerText = bcrF.length;
  document.getElementById('dash-concl-bcr').innerText = R(totalBaixado);
  document.getElementById('dash-solic-sp').innerText  = spF.length;
  document.getElementById('dash-concl-sp').innerText  = R(totalPago);
  document.getElementById('dash-est').innerText       = totalEst;
  document.getElementById('dash-bcr').innerHTML = bcrF.length === 0
    ? '<tr><td colspan="5"><div class="empty-state">Nenum registro</div></td></tr>'
    : bcrF.map(r => `<tr><td>${r.data}</td><td>${r.pedido}</td><td>${r.cliente}</td><td class="val-g">${R(r.valor)}</td><td>${sLabel(r.status)}</td></tr>`).join('');
  document.getElementById('dash-sp').innerHTML = spF.length === 0
    ? '<tr><td colspan="5"><div class="empty-state">Nenhum registro</div></td></tr>'
    : spF.map(r => `<tr><td>${r.data}</td><td>${r.solicitacao}</td><td>${r.fornecedor}</td><td class="val-p">${R(r.valor)}</td><td>${sLabel(r.status)}</td></tr>`).join('');
}

// ---- BACKUP & MIGRAÇÃO LOCALSTORAGE -> FIREBASE ----
function fazerBackup() {
  const dados = {
    vp_bcr:  bcrSolic,
    vp_sp:   spSolic,
    vp_arch: arquivado,
    cnt_sp:  cntSP,
    geradoEm: new Date().toLocaleString('pt-BR')
  };
  const blob = new Blob([JSON.stringify(dados, null, 2)], { type:'application/json' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `backup_vp_${new Date().toISOString().split('T')[0]}.json`;
  a.click();
  URL.revokeObjectURL(url);
  toast('💾 Backup local gerado com sucesso!');
}

function restaurarBackup() {
  document.getElementById('input-restaurar').click();
}

async function carregarBackup(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async function(e) {
    try {
      const dados = JSON.parse(e.target.result);
      if (!dados.vp_bcr || !dados.vp_sp) {
        toast('⚠️ Arquivo inválido!'); return;
      }
      
      toast('⏳ Sincronizando backup com a Nuvem... Aguarde.');

      // Envia todos os dados importados sequencialmente para o Firebase
      for (const item of (dados.vp_bcr || [])) {
        delete item.id; 
        await fb.addDoc(fb.collection(db, "vp_bcr"), item);
      }
      for (const item of (dados.vp_sp || [])) {
        delete item.id;
        await fb.addDoc(fb.collection(db, "vp_sp"), item);
      }
      for (const item of (dados.vp_arch || [])) {
        delete item.id;
        await fb.addDoc(fb.collection(db, "vp_arch"), item);
      }

      await loadData();
      renderPendente();
      renderArquivo();
      atualizarDash();
      gerarNumSP();
      toast('✅ Backup importado e enviado para a nuvem com sucesso!');
    } catch(err) {
      console.error(err);
      toast('❌ Erro ao ler ou enviar o arquivo de backup!');
    }
    event.target.value = '';
  };
  reader.readAsText(file);
}

// ---- PDF GERADOR ----
function gerarPDF() {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  const W   = doc.internal.pageSize.getWidth();
  const mes = document.getElementById('dash-mes').value;
  const ano = document.getElementById('dash-ano').value;
  const mesLabel = document.getElementById('dash-mes').selectedOptions[0].text;
  const anoLabel = ano === 'todos' ? 'Todos os anos' : ano;
  const baixados = bcrSolic.filter(r => r.status==='baixado' && (mes==='todos'||getMes(r.data)===mes) && (ano==='todos'||getAno(r.data)===ano));
  const pagos    = spSolic.filter(r  => r.status==='pago'    && (mes==='todos'||getMes(r.data)===mes) && (ano==='todos'||getAno(r.data)===ano));
  const estornos = arquivado.filter(r => r.tipo.startsWith('Estorno'));
  const totalBaixado = baixados.reduce((a,b) => a+b.valor, 0);
  const totalPago    = pagos.reduce((a,b)    => a+b.valor, 0);

  doc.setFillColor(26,26,26); doc.rect(0,0,W,36,'F');
  doc.setFillColor(212,175,55); doc.rect(0,34,W,2,'F');
  doc.setTextColor(212,175,55); doc.setFontSize(19); doc.setFont('helvetica','bold');
  doc.text('VP CONFECÇÕES', 14, 14);
  doc.setTextColor(180,180,180); doc.setFontSize(9); doc.setFont('helvetica','normal');
  doc.text('RELATÓRIO DE SOLICITAÇÕES E BAIXAS', 14, 22);
  doc.text(`Período: ${mesLabel} / ${anoLabel}`, 14, 29);
  doc.text(`Emitido em: ${new Date().toLocaleDateString('pt-BR')}`, W-14, 29, {align:'right'});

  let y = 44;
  doc.setFillColor(36,36,36); doc.roundedRect(10, y, W-20, 28, 3, 3, 'F');
  const cols = [
    { label:'Total Recebido', val:R(totalBaixado), cor:[39,174,96] },
    { label:'Total Pago',     val:R(totalPago),    cor:[155,89,182] },
    { label:'Estornos',       val:String(estornos.length), cor:[231,76,60] },
  ];
  const cw = (W-20)/3;
  cols.forEach((c,i) => {
    const cx = 10 + cw/2 + i*cw;
    doc.setTextColor(...c.cor); doc.setFontSize(13); doc.setFont('helvetica','bold');
    doc.text(c.val, cx, y+12, {align:'center'});
    doc.setTextColor(160,160,160); doc.setFontSize(8); doc.setFont('helvetica','normal');
    doc.text(c.label, cx, y+19, {align:'center'});
  });
  y += 34;

  doc.setTextColor(212,175,55); doc.setFontSize(12); doc.setFont('helvetica','bold');
  doc.text('Baixas Confirmadas', 14, y); y += 5;
  if (baixados.length > 0) {
    doc.autoTable({
      startY: y,
      head: [['Data','Pedido','Cliente','Conta','Principal','Juros','Total']],
      body: baixados.map(r => [r.data, r.pedido, r.cliente, r.conta, r.principal!=null?R(r.principal):'-', r.juros!=null?R(r.juros):'-', R(r.valor)]),
      theme:'grid', styles:{fontSize:8,cellPadding:3},
      headStyles:{fillColor:[36,36,36],textColor:[212,175,55],fontStyle:'bold'},
      margin:{left:10,right:10}
    });
    y = doc.lastAutoTable.finalY + 10;
  } else {
    doc.setTextColor(140,140,140); doc.setFontSize(9);
    doc.text('Nenhuma baixa no período.', 14, y); y += 10;
  }

  if (y > 260) { doc.addPage(); y = 20; }
  doc.setTextColor(212,175,55); doc.setFontSize(12); doc.setFont('helvetica','bold');
  doc.text('Pagamentos Confirmados', 14, y); y += 5;
  if (pagos.length > 0) {
    doc.autoTable({
      startY: y,
      head: [['Data','Nº Sol.','Fornecedor','Valor','Data Pgto','Obs']],
      body: pagos.map(r => [r.data, r.solicitacao, r.fornecedor, R(r.valor), r.dtPgto||'-', r.obs||'-']),
      theme:'grid', styles:{fontSize:8,cellPadding:3},
      headStyles:{fillColor:[36,36,36],textColor:[212,175,55],fontStyle:'bold'},
      margin:{left:10,right:10}
    });
    y = doc.lastAutoTable.finalY + 10;
  } else {
    doc.setTextColor(140,140,140); doc.setFontSize(9);
    doc.text('Nenhum pagamento no período.', 14, y); y += 10;
  }

  if (y > 260) { doc.addPage(); y = 20; }
  doc.setTextColor(212,175,55); doc.setFontSize(12); doc.setFont('helvetica','bold');
  doc.text('Estornos Registrados', 14, y); y += 5;
  if (estornos.length > 0) {
    doc.autoTable({
      startY: y,
      head: [['Tipo','Data','Ref.','Valor','Data Estorno','Motivo']],
      body: estornos.map(r => [r.tipo, r.data, r.ref, R(r.valor), r.dataEstorno||'-', r.obsEstorno||'-']),
      theme:'grid', styles:{fontSize:8,cellPadding:3},
      headStyles:{fillColor:[36,36,36],textColor:[212,175,55],fontStyle:'bold'},
      margin:{left:10,right:10}
    });
  } else {
    doc.setTextColor(140,140,140); doc.setFontSize(9);
    doc.text('Nenhum estorno registrado.', 14, y);
  }

  const totalPages = doc.internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    const H = doc.internal.pageSize.getHeight();
    doc.setFillColor(26,26,26); doc.rect(0,H-12,W,12,'F');
    doc.setFillColor(212,175,55); doc.rect(0,H-12,W,0.8,'F');
    doc.setTextColor(140,140,140); doc.setFontSize(7);
    doc.text('VP Confecções — Sistema Financeiro', 14, H-4);
    doc.text(`Página ${i} de ${totalPages}`, W-14, H-4, {align:'right'});
  }
  doc.save('relatorio_vp_confeccoes.pdf');
  toast('📄 PDF gerado com sucesso.');
}