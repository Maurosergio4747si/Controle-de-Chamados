// Referências aos elementos do index.html utilizados para controlar a interface.
const formulario = document.getElementById("form-chamado");
const lista = document.getElementById("lista-chamados");
const clientes = document.getElementById("clientes");
const mensagem = document.getElementById("mensagem");
const quantidade = document.getElementById("quantidade");
const avisoLista = document.getElementById("aviso-lista");
const prioridadeInicial = document.getElementById("prioridade");
const formularioLogin = document.getElementById("form-login");
const mensagemAcesso = document.getElementById("mensagem-acesso");
const botaoEntrar = document.getElementById("entrar");
const botaoAtualizar = document.getElementById("atualizar");
const botaoImportar = document.getElementById("importar");
const acesso = document.getElementById("acesso");
const painel = document.getElementById("painel");
const sessao = document.getElementById("sessao");
const perfil = document.getElementById("perfil");
// Elementos dos filtros e mensagem de resultado vazio.
const filtrosChamados = document.getElementById("filtros-chamados");
const buscaChamados = document.getElementById("busca-chamados");
const filtroStatus = document.getElementById("filtro-status");
const filtroPrioridade = document.getElementById("filtro-prioridade");
const filtroCliente = document.getElementById("filtro-cliente");
const filtroResponsavel = document.getElementById("filtro-responsavel");
const botaoLimparFiltros = document.getElementById("limpar-filtros");
const semResultados = document.getElementById("sem-resultados");
const botaoExibirMais = document.getElementById("exibir-mais");
// As duas abas e todos os indicadores usam os dados da mesma lista de cartões.
const abaAtivos = document.getElementById("aba-ativos");
const abaEncerrados = document.getElementById("aba-encerrados");
const indicadoresResumo = document.querySelectorAll("[data-contador]");
const resumoChamados = document.getElementById("resumo-chamados");
const botoesContadores = document.querySelectorAll("[data-filtro-contador]");
const filtroCancelamentosPendentes = document.getElementById("filtro-cancelamentos-pendentes");
const logoTopo = document.getElementById("logo-topo");
const cabecalho = document.querySelector(".cabecalho");
const botaoMenuMovel = document.getElementById("abrir-menu-movel");
const menuCabecalho = document.getElementById("menu-cabecalho");
const iconeMenu = document.getElementById("icone-menu");
// Usa a mesma condição do CSS para reconhecer celulares, tablets e telas com toque.
const layoutMovel = window.matchMedia("(max-width: 1024px), (hover: none) and (pointer: coarse)");
const modeloEdicaoDetalhes = document.getElementById("modelo-edicao-detalhes");
const modeloCancelamento = document.getElementById("modelo-cancelamento");
// Elementos da navegação entre a lista e a tela individual.
const telaChamado = document.getElementById("tela-chamado");
const detalhesChamado = document.getElementById("detalhes-chamado");
const avisoDetalhe = document.getElementById("aviso-detalhe");
const botaoVoltarChamados = document.getElementById("voltar-chamados");
const botaoNovoMobile = document.getElementById("abrir-novo-mobile");
const botaoVoltarNovoMobile = document.getElementById("voltar-novo-mobile");
const botaoFiltrosMobile = document.getElementById("alternar-filtros-mobile");

// Identifica registros de versões antigas que ainda podem existir no localStorage.
const chaveLocal = "controle-chamados:";
// Estado da conexão, da sessão e das consultas em andamento.
let banco;
let usuarioAtual = null;
let atendente = false;
let versaoConsulta = 0;
let abaAtual = null;
// Diretório de atendentes retornado pelo banco para a sessão atual.
let atendentesDisponiveis = [];
// Os dados carregados permitem abrir um chamado sem uma consulta adicional.
let chamadosCarregados = [];
let chamadoSelecionado = null;
let posicaoLista = 0;
// Mostra os resultados em grupos de 10, mantendo todos os cartões carregados para os filtros.
const tamanhoLote = 10;
let limiteExibicao = tamanhoLote;
// O contador selecionado funciona como um critério adicional aos filtros da lista.
let contadorAtivo = null;

// Valores armazenados no banco e respectivos textos apresentados ao usuário.
const prioridades = {
    baixa: "Baixa",
    media: "Média",
    alta: "Alta",
    urgente: "Urgente"
};

// Quanto menor o peso da prioridade, mais acima o chamado aparece na lista.
const ordemPrioridades = {
    urgente: 1,
    alta: 2,
    media: 3,
    baixa: 4
};

const statusChamados = {
    aberto: "Aberto",
    "em-andamento": "Em andamento",
    "aguardando-cliente": "Aguardando cliente",
    finalizado: "Finalizado",
    cancelado: "Cancelado"
};

// Identifica os estados encerrados para reutilizar a mesma regra em toda a interface.
function chamadoEncerrado(status) {
    return status === "finalizado" || status === "cancelado";
}

// Monta as opções dos campos de seleção de acordo com os valores disponíveis.
function adicionarOpcoes(campo, opcoes) {
    for (const [valor, texto] of Object.entries(opcoes)) {
        const opcao = criarElemento("option", "", texto);
        opcao.value = valor;
        campo.append(opcao);
    }
}

adicionarOpcoes(prioridadeInicial, prioridades);
// Reutiliza as prioridades do cadastro também no filtro, mantendo a primeira opção Todos.
adicionarOpcoes(filtroPrioridade, prioridades);

// Atualiza os totais de todos os cartões carregados, independentemente da aba ou dos filtros.
function atualizarContadores() {
    const totais = {
        aberto: 0,
        "em-andamento": 0,
        "aguardando-cliente": 0,
        ativos: 0,
        urgentes: 0,
        encerrados: 0,
        "cancelamentos-pendentes": 0
    };

    for (const cartao of lista.querySelectorAll(".chamado")) {
        if (chamadoEncerrado(cartao.dataset.status)) {
            totais.encerrados++;
        } else {
            totais.ativos++;
            totais[cartao.dataset.status]++;
            // A prioridade urgente é contada somente entre os chamados ativos.
            if (cartao.dataset.prioridade === "urgente") totais.urgentes++;
            if (cartao.dataset.cancelamentoPendente === "true") totais["cancelamentos-pendentes"]++;
        }
    }

    // Elementos com o mesmo data-contador exibem o mesmo total, inclusive nas abas.
    for (const indicador of indicadoresResumo) {
        indicador.textContent = filtrosChamados.disabled ? "—" : totais[indicador.dataset.contador];
    }
    atualizarDestaqueContadores();
}

// Sincroniza o destaque visual e o estado acessível de cada contador clicável.
function atualizarDestaqueContadores() {
    // A aprovação é um filtro dos atendentes na aba Ativos, separado dos status do chamado.
    filtroCancelamentosPendentes.hidden = !atendente || abaAtual !== "ativos";
    for (const botao of botoesContadores) {
        botao.disabled = filtrosChamados.disabled;
        botao.setAttribute("aria-pressed", botao.dataset.filtroContador === contadorAtivo);
    }
}

// Verifica o grupo, status ou prioridade representado pelo contador selecionado.
function correspondeAoContador(cartao) {
    if (!contadorAtivo) return true;
    if (contadorAtivo === "urgentes") return cartao.dataset.grupo === "ativos" && cartao.dataset.prioridade === "urgente";
    if (contadorAtivo === "encerrados") return cartao.dataset.grupo === "encerrados";
    if (contadorAtivo === "cancelamentos-pendentes") return cartao.dataset.cancelamentoPendente === "true";
    return cartao.dataset.status === contadorAtivo;
}

// Um segundo clique remove o critério do contador, preservando os outros filtros.
function selecionarFiltroContador(contador) {
    if (contadorAtivo === contador) {
        contadorAtivo = null;
    } else {
        // Os contadores de atendimento pertencem a Ativos; Encerrados abre sua própria aba.
        selecionarAba(contador === "encerrados" ? "encerrados" : "ativos");
        contadorAtivo = contador;
    }

    // Os contadores permanecem no topo também na tela individual e no cadastro móvel.
    if (chamadoSelecionado) voltarTelaChamados(false);
    painel.classList.remove("novo-chamado-aberto");
    atualizarDestaqueContadores();
    reiniciarExibicao();
    window.scrollTo(0, 0);
}

// Gera as opções de cliente a partir dos cartões da aba atual, sem repetir nomes.
function atualizarFiltroClientes(redefinir = false) {
    const clienteSelecionado = redefinir ? "" : filtroCliente.value;
    const nomes = new Set();

    for (const cartao of lista.querySelectorAll(".chamado")) {
        if (cartao.dataset.grupo === abaAtual) {
            nomes.add(cartao.dataset.nomeCliente);
        }
    }

    // A primeira opção vazia representa Todos; as demais são ordenadas alfabeticamente.
    const opcaoTodos = criarElemento("option", "", "Todos");
    opcaoTodos.value = "";
    filtroCliente.replaceChildren(opcaoTodos);
    for (const nome of [...nomes].sort((a, b) => a.localeCompare(b, "pt-BR"))) {
        const opcao = criarElemento("option", "", nome);
        opcao.value = nome;
        filtroCliente.append(opcao);
    }

    // Mantém a seleção durante uma atualização da lista, se o cliente ainda estiver na aba.
    filtroCliente.value = nomes.has(clienteSelecionado) ? clienteSelecionado : "";
}

// Reutiliza as opções de responsáveis no filtro e no seletor de transferência do gerente.
function preencherResponsaveis(campo, incluirTodos = false) {
    campo.replaceChildren();
    if (incluirTodos) {
        const todos = criarElemento("option", "", "Todos");
        todos.value = "";
        campo.append(todos);
    }

    const semResponsavel = criarElemento("option", "", "Sem responsável");
    semResponsavel.value = "sem-responsavel";
    campo.append(semResponsavel);

    for (const pessoa of atendentesDisponiveis) {
        const opcao = criarElemento("option", "", pessoa.nomeExibicao);
        // A atribuição usa o ID do usuário, mesmo quando os nomes são iguais.
        opcao.value = pessoa.id;
        campo.append(opcao);
    }
}

// Preserva um filtro válido nas atualizações e remove opções de contas que saíram do diretório.
function atualizarFiltroResponsaveis(redefinir = false) {
    const selecao = redefinir ? "" : filtroResponsavel.value;
    preencherResponsaveis(filtroResponsavel, true);
    const valido = selecao === "sem-responsavel" || atendentesDisponiveis.some(pessoa => pessoa.id === selecao);
    filtroResponsavel.value = valido ? selecao : "";
}

// Alterna a aba e oferece somente os status pertencentes ao grupo selecionado.
function selecionarAba(aba) {
    if (abaAtual === aba) return;
    abaAtual = aba;
    contadorAtivo = null;
    atualizarDestaqueContadores();
    abaAtivos.setAttribute("aria-pressed", aba === "ativos");
    abaEncerrados.setAttribute("aria-pressed", aba === "encerrados");

    const opcaoTodos = criarElemento("option", "", "Todos");
    opcaoTodos.value = "";
    filtroStatus.replaceChildren(opcaoTodos);
    const opcoes = {};
    for (const [status, texto] of Object.entries(statusChamados)) {
        if (chamadoEncerrado(status) === (aba === "encerrados")) {
            opcoes[status] = texto;
        }
    }
    adicionarOpcoes(filtroStatus, opcoes);
    // Status, cliente e responsável voltam para Todos; busca e prioridade permanecem selecionadas.
    filtroStatus.value = "";
    atualizarFiltroClientes(true);
    filtroResponsavel.value = "";
    reiniciarExibicao();
}

// Padroniza os textos da busca para ignorar maiúsculas, minúsculas e acentos.
function normalizarTexto(texto) {
    return texto.trim().toLocaleLowerCase("pt-BR")
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

// Filtra os cartões já existentes na página, sem consultar novamente o Supabase.
function aplicarFiltros() {
    if (filtrosChamados.disabled) return;

    const termo = normalizarTexto(buscaChamados.value);
    const status = filtroStatus.value;
    const prioridade = filtroPrioridade.value;
    const cliente = filtroCliente.value;
    const responsavel = filtroResponsavel.value;
    // O botão móvel indica quantos seletores estão ativos quando ficam recolhidos.
    const filtrosAtivos = [status, prioridade, cliente, responsavel].filter(Boolean).length;
    botaoFiltrosMobile.textContent = filtrosAtivos ? `Filtros (${filtrosAtivos})` : "Filtros";
    const cartoes = lista.querySelectorAll(".chamado");
    let total = 0;
    let encontrados = 0;
    let visiveis = 0;

    for (const cartao of cartoes) {
        // Conta somente os cartões pertencentes à aba atual para o contador de resultados.
        const pertenceAba = cartao.dataset.grupo === abaAtual;
        if (pertenceAba) total++;
        // O texto pode corresponder ao cliente OU ao problema.
        const correspondeBusca = cartao.dataset.cliente.includes(termo)
            || cartao.dataset.problema.includes(termo);
        // Um seletor vazio representa a opção Todos e aceita qualquer valor.
        const correspondeStatus = !status || cartao.dataset.status === status;
        const correspondePrioridade = !prioridade || cartao.dataset.prioridade === prioridade;
        // O seletor de cliente compara o nome completo; Todos aceita qualquer cliente.
        const correspondeCliente = !cliente || cartao.dataset.nomeCliente === cliente;
        // A opção Sem responsável corresponde aos registros que ainda possuem o ID nulo.
        const correspondeResponsavel = !responsavel || cartao.dataset.responsavel === responsavel;

        // O cartão precisa pertencer à aba atual e atender a todos os filtros selecionados.
        const corresponde = pertenceAba && correspondeBusca && correspondeStatus
            && correspondePrioridade && correspondeCliente && correspondeResponsavel && correspondeAoContador(cartao);
        // Conta todos os resultados, mas exibe apenas os que estão dentro do limite atual.
        if (corresponde) encontrados++;
        const mostrar = corresponde && encontrados <= limiteExibicao;
        cartao.hidden = !mostrar;
        if (mostrar) visiveis++;
    }

    // Exibe o total encontrado e permite carregar o próximo grupo quando ainda houver resultados.
    botaoExibirMais.hidden = visiveis >= encontrados;
    if (termo || status || prioridade || cliente || responsavel || contadorAtivo || visiveis < encontrados) {
        quantidade.textContent = `Exibindo ${visiveis} de ${encontrados} ${encontrados === 1 ? "chamado" : "chamados"}`;
    } else {
        quantidade.textContent = total === 1 ? "1 chamado nesta aba" : `${total} chamados nesta aba`;
    }

    semResultados.hidden = visiveis > 0;
    const mensagemVazia = abaAtual === "ativos" ? "Nenhum chamado ativo." : "Nenhum chamado encerrado.";
    semResultados.textContent = total === 0
        ? mensagemVazia
        : "Nenhum chamado encontrado. Tente alterar ou limpar os filtros.";
}

// Uma nova pesquisa ou filtro começa sempre pelos primeiros 10 resultados.
function reiniciarExibicao() {
    limiteExibicao = tamanhoLote;
    aplicarFiltros();
}

// Restaura a busca, os quatro seletores e o filtro adicional dos contadores.
function limparFiltros() {
    buscaChamados.value = "";
    filtroStatus.value = "";
    filtroPrioridade.value = "";
    filtroCliente.value = "";
    filtroResponsavel.value = "";
    contadorAtivo = null;
    atualizarDestaqueContadores();
    reiniciarExibicao();
}

// O evento input reage à digitação e change reage à troca de uma opção.
buscaChamados.addEventListener("input", reiniciarExibicao);
filtroStatus.addEventListener("change", reiniciarExibicao);
filtroPrioridade.addEventListener("change", reiniciarExibicao);
filtroCliente.addEventListener("change", reiniciarExibicao);
filtroResponsavel.addEventListener("change", reiniciarExibicao);
botaoLimparFiltros.addEventListener("click", limparFiltros);

// O menu usa uma única classe para controlar a aparência e os atributos de acessibilidade.
function definirMenuMovel(aberto, devolverFoco = false) {
    const visivel = aberto && layoutMovel.matches;
    cabecalho.classList.toggle("menu-aberto", visivel);
    botaoMenuMovel.setAttribute("aria-expanded", String(visivel));
    botaoMenuMovel.setAttribute("aria-label", visivel ? "Fechar menu" : "Abrir menu");
    iconeMenu.textContent = visivel ? "✕" : "☰";
    if (devolverFoco && layoutMovel.matches) botaoMenuMovel.focus({ preventScroll: true });
}

botaoMenuMovel.addEventListener("click", () => definirMenuMovel(!cabecalho.classList.contains("menu-aberto")));
// Um toque fora do menu ou a tecla Escape fecha o painel sem mudar os filtros.
document.addEventListener("click", evento => {
    if (cabecalho.classList.contains("menu-aberto") &&
        !menuCabecalho.contains(evento.target) && !botaoMenuMovel.contains(evento.target)) {
        definirMenuMovel(false);
    }
});
document.addEventListener("keydown", evento => {
    if (evento.key === "Escape" && cabecalho.classList.contains("menu-aberto")) {
        definirMenuMovel(false, true);
    }
});
// Ao girar o tablet ou mudar para o layout desktop, o menu volta ao estado fechado.
layoutMovel.addEventListener("change", () => definirMenuMovel(false));
// Aumenta o limite atual sem mudar a ordenação ou os critérios selecionados.
botaoExibirMais.addEventListener("click", () => {
    limiteExibicao += tamanhoLote;
    aplicarFiltros();
});
for (const botao of botoesContadores) {
    botao.addEventListener("click", () => {
        selecionarFiltroContador(botao.dataset.filtroContador);
        // Os contadores móveis continuam usando os mesmos filtros e fecham o menu após o toque.
        if (layoutMovel.matches && menuCabecalho.contains(botao)) definirMenuMovel(false, true);
    });
}
// Clicar na logo volta ao início da tela atual, sem alterar a navegação ou os filtros.
logoTopo.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
// Trocar de aba só filtra os cartões existentes, sem fazer uma nova consulta.
abaAtivos.addEventListener("click", () => selecionarAba("ativos"));
abaEncerrados.addEventListener("click", () => selecionarAba("encerrados"));
selecionarAba("ativos");

// Alterna os seletores adicionais no celular, sem modificar seus valores.
botaoFiltrosMobile.addEventListener("click", () => {
    const expandido = filtrosChamados.classList.toggle("filtros-expandidos");
    botaoFiltrosMobile.setAttribute("aria-expanded", expandido);
});

// A abertura de um novo chamado no celular utiliza o mesmo formulário de cadastro.
botaoNovoMobile.addEventListener("click", () => {
    painel.classList.add("novo-chamado-aberto");
    window.scrollTo(0, 0);
    document.getElementById("cliente").focus({ preventScroll: true });
});
botaoVoltarNovoMobile.addEventListener("click", () => {
    painel.classList.remove("novo-chamado-aberto");
    window.scrollTo(0, 0);
    botaoNovoMobile.focus({ preventScroll: true });
});

// Mostra os avisos de uma operação na tela correspondente ao chamado que foi alterado.
function informarChamado(id, texto, erro = false) {
    const aviso = chamadoSelecionado === id ? avisoDetalhe : avisoLista;
    aviso.textContent = texto;
    aviso.classList.toggle("erro", erro);
}

// Abre os dados já carregados e mantém a lista e os filtros guardados na página.
function abrirTelaChamado(id) {
    if (!chamadosCarregados.some(chamado => chamado.id === id)) return;
    posicaoLista = window.scrollY;
    chamadoSelecionado = id;
    painel.classList.remove("novo-chamado-aberto");
    painel.hidden = true;
    telaChamado.hidden = false;
    avisoDetalhe.textContent = "";
    avisoDetalhe.classList.remove("erro");
    renderizarDetalhesChamado();
    window.scrollTo(0, 0);
    botaoVoltarChamados.focus({ preventScroll: true });
}

// Volta à lista sem reiniciar a aba, a busca ou os filtros.
function voltarTelaChamados(restaurarPosicao = true) {
    const id = chamadoSelecionado;
    chamadoSelecionado = null;
    detalhesChamado.replaceChildren();
    avisoDetalhe.textContent = "";
    telaChamado.hidden = true;
    painel.hidden = !usuarioAtual;
    if (!restaurarPosicao) return;

    // Restaura a posição e o foco do cartão, se ele ainda estiver visível pelos filtros.
    const cartao = [...lista.querySelectorAll(".chamado")].find(item => item.dataset.chamado === id && !item.hidden);
    window.scrollTo(0, posicaoLista);
    (cartao || (abaAtual === "ativos" ? abaAtivos : abaEncerrados)).focus({ preventScroll: true });
}

botaoVoltarChamados.addEventListener("click", () => voltarTelaChamados());

// Agrupa por status e ordena os ativos por prioridade e os encerrados pela data de encerramento.
function compararChamados(a, b) {
    const encerradoA = chamadoEncerrado(a.status);
    const encerradoB = chamadoEncerrado(b.status);

    // Chamados encerrados ficam depois dos ativos, independentemente da prioridade.
    if (encerradoA !== encerradoB) {
        return encerradoA ? 1 : -1;
    }

    // Encerrados mais recentes aparecem primeiro; registros sem data conhecida ficam no final.
    if (encerradoA) {
        const dataA = a.encerrado_em ? Date.parse(a.encerrado_em) : -Infinity;
        const dataB = b.encerrado_em ? Date.parse(b.encerrado_em) : -Infinity;
        return dataA === dataB ? 0 : dataB - dataA;
    }

    // O peso 5 mantém os chamados antigos sem prioridade depois das prioridades definidas.
    const pesoA = ordemPrioridades[a.prioridade] ?? 5;
    const pesoB = ordemPrioridades[b.prioridade] ?? 5;
    if (pesoA !== pesoB) {
        return pesoA - pesoB;
    }

    // Em caso de empate, compara as datas em milissegundos para mostrar os mais antigos primeiro.
    return Date.parse(a.criado_em) - Date.parse(b.criado_em);
}

// Consulta o banco compartilhado. As políticas RLS no Supabase limitam os registros de cada conta.
async function carregarChamados() {
    const chamados = [];
    const tamanhoPagina = 500;

    // Busca em páginas de 500 da mais recente para a mais antiga. A ordem visual é definida depois.
    for (let inicio = 0; ; inicio += tamanhoPagina) {
        const { data, error } = await banco.from("chamados")
            .select("id, usuario_id, cliente, problema, descricao, prioridade, prioridade_cliente, status, criado_em, encerrado_em, responsavel_id, motivo_cancelamento, solicitacoes_cancelamento(id, chamado_id, solicitante_id, motivo, estado, criado_em, decidido_por, decidido_em)")
            .order("criado_em", { ascending: false })
            .order("id", { ascending: false })
            .range(inicio, inicio + tamanhoPagina - 1);
        if (error) throw error;
        chamados.push(...data);
        if (data.length < tamanhoPagina) return chamados;
    }
}

// Consulta somente o diretório de atendentes autorizado pela função do Supabase.
async function carregarAtendentes() {
    const { data, error } = await banco.rpc("listar_atendentes");
    if (error) throw error;

    // Nomes iguais recebem parte do ID para permitir distinguir contas no seletor.
    const quantidadePorNome = new Map();
    for (const pessoa of data) {
        quantidadePorNome.set(pessoa.nome, (quantidadePorNome.get(pessoa.nome) || 0) + 1);
    }
    return data.map(pessoa => ({
        ...pessoa,
        nomeExibicao: quantidadePorNome.get(pessoa.nome) > 1 ? `${pessoa.nome} (${pessoa.id.slice(0, 8)})` : pessoa.nome
    })).sort((a, b) => a.nomeExibicao.localeCompare(b.nomeExibicao, "pt-BR"));
}

// Permite recuperar chamados das versões anteriores, salvos no navegador.
function carregarChamadosLocais() {
    const chamados = [];

    for (let i = 0; i < localStorage.length; i++) {
        const chave = localStorage.key(i);

        if (chave && chave.startsWith(chaveLocal)) {
            chamados.push(JSON.parse(localStorage.getItem(chave)));
        }
    }

    return chamados;
}

// Cria elementos do DOM com texto simples para exibir descrições dos usuários com segurança.
function criarElemento(tag, classe, texto) {
    const elemento = document.createElement(tag);
    elemento.className = classe;
    elemento.textContent = texto;
    return elemento;
}

// Fecha o formulário e restaura o botão Editar na tela individual.
function fecharEdicaoDetalhes(edicao) {
    const controle = edicao.parentElement;
    if (!controle) return;
    const botaoEditar = controle.querySelector(".botao-abrir-edicao");
    edicao.remove();
    botaoEditar.hidden = false;
}

// Copia o modelo HTML e preenche o formulário com os valores atuais do chamado.
function criarFormularioEdicaoDetalhes(chamado) {
    const edicao = modeloEdicaoDetalhes.content.firstElementChild.cloneNode(true);
    edicao.dataset.chamado = chamado.id;
    const campoCliente = edicao.elements.namedItem("cliente");
    const campoProblema = edicao.elements.namedItem("problema");
    const campoDescricao = edicao.elements.namedItem("descricao");
    const botaoSalvar = edicao.querySelector("button[type=submit]");
    const botaoCancelar = edicao.querySelector("[data-acao=cancelar]");
    const mensagemEdicao = edicao.querySelector(".mensagem");

    campoCliente.value = chamado.cliente;
    campoProblema.value = chamado.problema;
    campoDescricao.value = chamado.descricao;

    // Cancelar descarta apenas os valores do formulário, sem chamar o banco.
    botaoCancelar.addEventListener("click", () => fecharEdicaoDetalhes(edicao));

    edicao.addEventListener("submit", async evento => {
        evento.preventDefault();
        if (!usuarioAtual) return;
        const usuario = usuarioAtual;
        const cliente = campoCliente.value.trim();
        const problema = campoProblema.value.trim();
        const descricao = campoDescricao.value.trim();

        // A validação também rejeita campos que contêm somente espaços.
        if (!cliente || !problema || !descricao) {
            mensagemEdicao.textContent = "Preencha cliente, problema e descrição. Os campos são obrigatórios.";
            mensagemEdicao.classList.add("erro");
            return;
        }

        const controles = [campoCliente, campoProblema, campoDescricao, botaoSalvar, botaoCancelar];
        for (const controle of controles) controle.disabled = true;
        mensagemEdicao.textContent = "Salvando...";
        mensagemEdicao.classList.remove("erro");

        try {
            // O banco verifica a permissão, o status ativo e se os valores originais ainda são atuais.
            const { error } = await banco.rpc("editar_detalhes_chamado", {
                p_chamado_id: chamado.id,
                p_cliente: cliente,
                p_problema: problema,
                p_descricao: descricao,
                p_cliente_anterior: chamado.cliente,
                p_problema_anterior: chamado.problema,
                p_descricao_anterior: chamado.descricao
            });
            if (error) throw error;
            if (usuarioAtual !== usuario) return;

            // Fecha a edição concluída e reconstrói os cartões e as opções de cliente com os dados salvos.
            fecharEdicaoDetalhes(edicao);
            const listaAtualizada = await exibirChamados();
            if (usuarioAtual !== usuario) return;
            if (listaAtualizada === false) {
                informarChamado(chamado.id, "Detalhes salvos. Volte à lista e clique em Atualizar para consultá-los novamente.", true);
            } else {
                informarChamado(chamado.id, "Detalhes do chamado salvos com sucesso!");
            }
        } catch (erro) {
            if (usuarioAtual !== usuario) return;
            if (erro.code === "P0001") {
                // Uma edição concorrente ou encerramento pode ter tornado o formulário desatualizado.
                await exibirChamados();
                if (usuarioAtual !== usuario) return;
                mensagemEdicao.textContent = "O chamado foi encerrado ou alterado. Cancele e abra a edição novamente.";
                informarChamado(chamado.id, mensagemEdicao.textContent, true);
            } else {
                mensagemEdicao.textContent = erro.code === "22023"
                    ? erro.message
                    : "Não foi possível salvar os detalhes. Tente novamente.";
            }
            mensagemEdicao.classList.add("erro");
        } finally {
            for (const controle of controles) controle.disabled = false;
        }
    });

    return edicao;
}

// Monta o botão Editar e reaproveita um formulário aberto durante atualizações da lista.
function criarControleEdicaoDetalhes(chamado, edicaoAberta) {
    const controle = criarElemento("div", "controle-edicao-detalhes", "");
    const botaoEditar = criarElemento("button", "botao-editar botao-abrir-edicao", "Editar");
    botaoEditar.type = "button";
    controle.append(botaoEditar);

    if (edicaoAberta) {
        botaoEditar.hidden = true;
        controle.append(edicaoAberta);
    }

    botaoEditar.addEventListener("click", () => {
        const edicao = criarFormularioEdicaoDetalhes(chamado);
        botaoEditar.hidden = true;
        controle.append(edicao);
        edicao.elements.namedItem("cliente").focus();
    });
    return controle;
}

// Fecha apenas o formulário de cancelamento e volta a mostrar o botão de abertura.
function fecharFormularioCancelamento(formulario) {
    const controle = formulario.parentElement;
    if (!controle) return;
    const botao = controle.querySelector(".botao-cancelar-chamado");
    formulario.remove();
    botao.hidden = false;
    botao.focus({ preventScroll: true });
}

// Identifica o pedido ainda em aberto sem alterar o status do chamado.
function obterSolicitacaoPendente(chamado) {
    return chamado.solicitacoes_cancelamento?.find(solicitacao => solicitacao.estado === "pendente");
}

function obterUltimaSolicitacao(chamado) {
    return chamado.solicitacoes_cancelamento?.reduce((ultima, atual) =>
        !ultima || atual.criado_em > ultima.criado_em ? atual : ultima, null);
}

// Aplica o resultado confirmado da solicitação/decisão sem perder os filtros da lista.
async function atualizarResultadoCancelamento(resultado, usuario, texto) {
    if (usuarioAtual !== usuario) return;
    const { solicitacao, ...camposChamado } = resultado;
    renderizarListaChamados(chamadosCarregados.map(item => {
        if (item.id !== resultado.id) return item;
        // Substitui somente a solicitação retornada, preservando o histórico anterior.
        const historico = (item.solicitacoes_cancelamento || []).filter(pedido => pedido.id !== solicitacao.id);
        return { ...item, ...camposChamado, solicitacoes_cancelamento: [...historico, solicitacao] };
    }));
    const listaAtualizada = await exibirChamados();
    if (usuarioAtual !== usuario) return;
    informarChamado(resultado.id, listaAtualizada === false
        ? texto + " Não foi possível consultar outras atualizações."
        : texto, listaAtualizada === false);
}

// Cria a solicitação com motivo obrigatório. Somente a decisão do gerente pode encerrar o chamado.
function criarFormularioCancelamento(chamado) {
    const formulario = modeloCancelamento.content.firstElementChild.cloneNode(true);
    formulario.dataset.chamado = chamado.id;
    const campoMotivo = formulario.elements.namedItem("motivo");
    const botaoConfirmar = formulario.querySelector("button[type=submit]");
    const botaoDesistir = formulario.querySelector("[data-acao=desistir]");
    const mensagemCancelamento = formulario.querySelector(".mensagem");

    // Desistir descarta o texto sem enviar qualquer operação ao Supabase.
    botaoDesistir.addEventListener("click", () => fecharFormularioCancelamento(formulario));
    formulario.addEventListener("submit", async evento => {
        evento.preventDefault();
        if (!usuarioAtual || !atendente || botaoConfirmar.disabled) return;
        const motivo = campoMotivo.value.trim();
        if (!motivo || motivo.length > 3000) {
            mensagemCancelamento.textContent = "Informe o motivo do cancelamento, com até 3000 caracteres.";
            mensagemCancelamento.classList.add("erro");
            campoMotivo.setAttribute("aria-invalid", "true");
            campoMotivo.focus();
            return;
        }

        const usuario = usuarioAtual;
        const controles = [campoMotivo, botaoConfirmar, botaoDesistir];
        for (const controle of controles) controle.disabled = true;
        campoMotivo.removeAttribute("aria-invalid");
        mensagemCancelamento.textContent = "Enviando solicitação...";
        mensagemCancelamento.classList.remove("erro");

        try {
            // O banco registra o pedido pendente; o chamado permanece ativo até a decisão de um gerente.
            const { data, error } = await banco.rpc("solicitar_cancelamento", {
                p_chamado_id: chamado.id,
                p_motivo: motivo
            });
            if (error) throw error;
            const resultado = data?.[0];
            if (!resultado) throw new Error("Solicitação não encontrada.");
            await atualizarResultadoCancelamento(resultado, usuario, "Solicitação enviada. Aguardando aprovação de admin ou chefe.");
        } catch (erro) {
            if (usuarioAtual !== usuario) return;
            if (erro.code === "P0001") {
                // Outro usuário pode ter solicitado ou encerrado o chamado enquanto o formulário estava aberto.
                await exibirChamados();
                if (usuarioAtual !== usuario) return;
                informarChamado(chamado.id, erro.message || "O chamado já possui uma solicitação ou foi encerrado.", true);
            } else {
                mensagemCancelamento.textContent = erro.code === "22023"
                    ? erro.message : "Não foi possível enviar a solicitação. Tente novamente.";
                mensagemCancelamento.classList.add("erro");
            }
        } finally {
            for (const controle of controles) controle.disabled = false;
        }
    });
    return formulario;
}

// Resolve o nome de quem enviou ou decidiu a solicitação utilizando o diretório já carregado.
function nomeAtendenteSolicitacao(id) {
    return atendentesDisponiveis.find(pessoa => pessoa.id === id)?.nomeExibicao || "Atendente indisponível";
}

// Exibe os dados do pedido pendente e permite a decisão somente para quem tem permissão de gerente.
function criarControleAprovacao(chamado, solicitacao, podeGerenciar) {
    const bloco = criarElemento("div", "solicitacao-cancelamento", "");
    bloco.append(
        criarElemento("h3", "", "Aguardando aprovação de cancelamento"),
        criarElemento("p", "chamado-descricao", solicitacao.motivo),
        criarElemento("p", "prioridade-cliente", "Solicitado por: " + nomeAtendenteSolicitacao(solicitacao.solicitante_id) + " · " + new Date(solicitacao.criado_em).toLocaleString("pt-BR"))
    );
    if (!podeGerenciar) return bloco;

    const acoes = criarElemento("div", "acoes-edicao-detalhes acoes-aprovacao", "");
    const aprovar = criarElemento("button", "botao-cancelamento-confirmar", "Aprovar cancelamento");
    const recusar = criarElemento("button", "botao-editar", "Recusar solicitação");
    aprovar.type = recusar.type = "button";
    acoes.append(aprovar, recusar);
    bloco.append(acoes);

    async function decidir(aprovado) {
        if (!usuarioAtual || !podeGerenciar || aprovar.disabled) return;
        const usuario = usuarioAtual;
        aprovar.disabled = recusar.disabled = true;
        try {
            // A decisão utiliza o ID do pedido, impedindo que uma tela antiga decida uma nova solicitação.
            const { data, error } = await banco.rpc("decidir_cancelamento", {
                p_solicitacao_id: solicitacao.id,
                p_aprovar: aprovado
            });
            if (error) throw error;
            const resultado = data?.[0];
            if (!resultado) throw new Error("Solicitação não encontrada.");
            await atualizarResultadoCancelamento(resultado, usuario, aprovado
                ? "Cancelamento aprovado. Chamado encerrado com sucesso!"
                : "Solicitação recusada. O chamado continua ativo.");
        } catch (erro) {
            if (usuarioAtual !== usuario) return;
            await exibirChamados();
            if (usuarioAtual !== usuario) return;
            informarChamado(chamado.id, erro.code === "42501" || erro.code === "P0001"
                ? erro.message : "Não foi possível registrar a decisão. Tente novamente.", true);
        } finally {
            aprovar.disabled = recusar.disabled = false;
        }
    }
    aprovar.addEventListener("click", () => decidir(true));
    recusar.addEventListener("click", () => decidir(false));
    return bloco;
}

// Reaproveita o formulário em edição e troca o botão pela solicitação depois do envio.
function criarControleCancelamento(chamado, formularioAberto, podeGerenciar) {
    const controle = criarElemento("div", "controle-cancelamento", "");
    const pendente = obterSolicitacaoPendente(chamado);
    if (pendente) {
        controle.append(criarControleAprovacao(chamado, pendente, podeGerenciar));
        return controle;
    }

    const ultima = obterUltimaSolicitacao(chamado);
    if (ultima?.estado === "recusada") {
        controle.append(criarElemento("p", "subtitulo ultimo-cancelamento", "Última solicitação recusada por " + nomeAtendenteSolicitacao(ultima.decidido_por) + "."));
    }
    const botao = criarElemento("button", "botao-cancelar-chamado", "Solicitar cancelamento");
    botao.type = "button";
    controle.append(botao);
    if (formularioAberto) {
        botao.hidden = true;
        controle.append(formularioAberto);
    }

    botao.addEventListener("click", () => {
        const formulario = criarFormularioCancelamento(chamado);
        botao.hidden = true;
        controle.append(formulario);
        formulario.elements.namedItem("motivo").focus();
    });
    return controle;
}

// Resolve o nome exibido tanto no cartão resumido quanto na tela individual.
function obterNomeResponsavel(chamado) {
    const pessoa = atendentesDisponiveis.find(item => item.id === chamado.responsavel_id);
    return chamado.responsavel_id ? pessoa?.nomeExibicao || "Responsável indisponível" : "Sem responsável";
}

// Mostra o responsável e permite executar apenas as ações oferecidas à conta autenticada.
function criarControleResponsavel(chamado, podeGerenciar) {
    const bloco = criarElemento("div", "responsavel-chamado", "");
    const pessoa = atendentesDisponiveis.find(item => item.id === chamado.responsavel_id);
    bloco.append(criarElemento("p", "", "Responsável: " + obterNomeResponsavel(chamado)));

    // Encerrados mostram apenas o nome do responsável, mesmo para admin e chefe.
    if (chamadoEncerrado(chamado.status) || !atendente || (chamado.responsavel_id && !podeGerenciar)) return bloco;

    const acoes = criarElemento("div", "acoes-responsavel", "");
    const controles = [];
    let campoResponsavel;

    // As funções do banco verificam a permissão novamente e gravam a atribuição de forma atômica.
    async function registrarAtribuicao(assumir) {
        if (!usuarioAtual || !atendente) return;
        const usuario = usuarioAtual;
        for (const controle of controles) controle.disabled = true;

        try {
            const funcao = assumir ? "assumir_chamado" : "atribuir_responsavel";
            const parametros = { p_chamado_id: chamado.id };
            if (!assumir) {
                parametros.p_responsavel_id = campoResponsavel.value === "sem-responsavel" ? null : campoResponsavel.value;
            }
            const { error } = await banco.rpc(funcao, parametros);
            if (error) throw error;
            if (usuarioAtual !== usuario) return;

            // Atualiza os cartões e os filtros para refletir o responsável salvo no banco.
            await exibirChamados();
            if (usuarioAtual !== usuario) return;
            informarChamado(chamado.id, assumir ? "Chamado assumido com sucesso!" : "Responsável atualizado com sucesso!");
        } catch {
            if (usuarioAtual !== usuario) return;
            if (campoResponsavel) campoResponsavel.value = chamado.responsavel_id || "sem-responsavel";
            // Em caso de conflito, consulta novamente para mostrar quem assumiu o chamado.
            await exibirChamados();
            if (usuarioAtual !== usuario) return;
            const texto = assumir
                ? "Não foi possível assumir o chamado. Ele pode já ter um responsável."
                : "Não foi possível alterar o responsável. Confira as permissões e tente novamente.";
            informarChamado(chamado.id, texto, true);
        } finally {
            for (const controle of controles) controle.disabled = false;
        }
    }

    // Qualquer atendente pode assumir um chamado que esteja na fila sem responsável.
    if (!chamado.responsavel_id) {
        const botaoAssumir = criarElemento("button", "botao-assumir", "Assumir chamado");
        botaoAssumir.type = "button";
        botaoAssumir.addEventListener("click", () => registrarAtribuicao(true));
        controles.push(botaoAssumir);
        acoes.append(botaoAssumir);
    }

    // A transferência é salva ao selecionar uma opção e fica disponível apenas para gerentes.
    if (podeGerenciar) {
        const rotulo = criarElemento("label", "", "Alterar responsável (salva ao selecionar)");
        campoResponsavel = document.createElement("select");
        preencherResponsaveis(campoResponsavel);
        if (chamado.responsavel_id && !pessoa) {
            const indisponivel = criarElemento("option", "", "Responsável indisponível");
            indisponivel.value = chamado.responsavel_id;
            indisponivel.disabled = true;
            campoResponsavel.append(indisponivel);
        }
        campoResponsavel.value = chamado.responsavel_id || "sem-responsavel";
        campoResponsavel.addEventListener("change", () => registrarAtribuicao(false));
        controles.push(campoResponsavel);
        rotulo.append(campoResponsavel);
        acoes.append(rotulo);
    }

    bloco.append(acoes);
    return bloco;
}

// Cria os campos que o atendente usa para alterar o chamado.
function criarEdicaoChamado(chamado, prioridadeAtual, statusAtual) {
    const edicao = criarElemento("form", "edicao-chamado", "");
    const rotuloPrioridade = criarElemento("label", "", "Prioridade");
    const campoPrioridade = document.createElement("select");

    // Chamados antigos podem ter sido importados sem uma prioridade definida.
    if (!prioridadeAtual) {
        const opcao = criarElemento("option", "", "Não informada");
        opcao.value = "";
        campoPrioridade.append(opcao);
    }

    adicionarOpcoes(campoPrioridade, prioridades);
    campoPrioridade.value = prioridadeAtual;
    rotuloPrioridade.append(campoPrioridade);

    const rotuloStatus = criarElemento("label", "", "Status");
    const campoStatus = document.createElement("select");
    // Cancelado é registrado exclusivamente pelo formulário que exige o motivo.
    const statusEditaveis = Object.fromEntries(Object.entries(statusChamados).filter(([status]) => status !== "cancelado"));
    adicionarOpcoes(campoStatus, statusEditaveis);
    campoStatus.value = statusAtual;
    rotuloStatus.append(campoStatus);

    const botao = criarElemento("button", "botao-editar", "Salvar alterações");
    botao.type = "submit";
    edicao.append(rotuloPrioridade, rotuloStatus, botao);

    // Marca os formulários editados para preservar as escolhas durante novas consultas.
    edicao.addEventListener("change", () => {
        edicao.dataset.alterado = "true";
    });

    edicao.addEventListener("submit", async evento => {
        evento.preventDefault();
        if (!atendente) return;
        const usuario = usuarioAtual;
        botao.disabled = true;

        try {
            // Atualiza prioridade e status; o trigger do Supabase controla a data de encerramento.
            const { data, error } = await banco.from("chamados")
                .update({ prioridade: campoPrioridade.value || null, status: campoStatus.value })
                .eq("id", chamado.id).select("id").single();
            if (error || !data) throw error || new Error("Chamado não encontrado.");
            // Se a sessão mudou durante a solicitação, evita exibir seu resultado na nova conta.
            if (usuarioAtual !== usuario) return;
            delete edicao.dataset.alterado;
            await exibirChamados();
            if (usuarioAtual !== usuario) return;
            informarChamado(chamado.id, "Alterações salvas com sucesso!");
        } catch {
            if (usuarioAtual !== usuario) return;
            informarChamado(chamado.id, "Não foi possível salvar as alterações.", true);
        } finally {
            botao.disabled = false;
        }
    });

    return edicao;
}

// Reutiliza as mesmas cores e textos de prioridade e status nas duas telas.
function criarIndicadoresChamado(prioridadeAtual, statusAtual, cancelamentoPendente = false) {
    const flags = criarElemento("span", "flags-chamado", "");
    flags.append(
        criarElemento("span", "flag prioridade-" + (prioridadeAtual || "indefinida"),
            prioridadeAtual ? "Prioridade " + prioridades[prioridadeAtual] : "Prioridade não informada"),
        criarElemento("span", "flag status-" + statusAtual, statusChamados[statusAtual])
    );
    if (cancelamentoPendente) flags.append(criarElemento("span", "flag flag-cancelamento-pendente", "Aguardando aprovação"));
    return flags;
}

// Formata as datas gravadas no Supabase e mantém seu valor original no elemento time.
function criarHorarioChamado(data) {
    const horario = criarElemento("time", "", new Date(data).toLocaleString("pt-BR"));
    horario.dateTime = data;
    return horario;
}

// Monta um cartão clicável com somente as informações necessárias para localizar o chamado.
function criarCartaoResumo(chamado) {
    const cartao = criarElemento("button", "chamado", "");
    cartao.type = "button";
    cartao.dataset.chamado = chamado.id;
    const prioridadeAtual = Object.hasOwn(prioridades, chamado.prioridade) ? chamado.prioridade : "";
    const statusAtual = Object.hasOwn(statusChamados, chamado.status) ? chamado.status : "aberto";

    // Mantém os dados completos utilizados pela busca, filtros, abas e contadores.
    cartao.dataset.cliente = normalizarTexto(chamado.cliente);
    cartao.dataset.nomeCliente = chamado.cliente.trim();
    cartao.dataset.problema = normalizarTexto(chamado.problema);
    cartao.dataset.status = statusAtual;
    cartao.dataset.prioridade = prioridadeAtual;
    cartao.dataset.responsavel = chamado.responsavel_id || "sem-responsavel";
    cartao.dataset.grupo = chamadoEncerrado(statusAtual) ? "encerrados" : "ativos";
    const cancelamentoPendente = !chamadoEncerrado(statusAtual) && Boolean(obterSolicitacaoPendente(chamado));
    cartao.dataset.cancelamentoPendente = String(cancelamentoPendente);

    const topo = criarElemento("span", "chamado-topo", "");
    topo.append(criarElemento("span", "chamado-cliente", chamado.cliente), criarHorarioChamado(chamado.criado_em));
    cartao.append(
        topo,
        criarElemento("span", "chamado-problema", chamado.problema),
        criarIndicadoresChamado(prioridadeAtual, statusAtual, cancelamentoPendente),
        criarElemento("span", "chamado-responsavel", "Responsável: " + obterNomeResponsavel(chamado))
    );

    // Abrir o cartão mostra a tela individual com os dados já carregados.
    cartao.addEventListener("click", () => abrirTelaChamado(chamado.id));
    return cartao;
}

// Exibe os detalhes e as ações do chamado selecionado, preservando formulários abertos.
function renderizarDetalhesChamado() {
    if (!chamadoSelecionado) return;
    const chamado = chamadosCarregados.find(item => item.id === chamadoSelecionado);
    const edicaoStatus = detalhesChamado.querySelector("form[data-alterado]");
    const edicaoAberta = detalhesChamado.querySelector("form.edicao-detalhes");
    const cancelamentoAberto = detalhesChamado.querySelector("form.form-cancelamento");
    detalhesChamado.replaceChildren();

    if (!chamado) {
        detalhesChamado.append(criarElemento("p", "lista-vazia", "Este chamado não está mais disponível."));
        return;
    }

    const prioridadeAtual = Object.hasOwn(prioridades, chamado.prioridade) ? chamado.prioridade : "";
    const statusAtual = Object.hasOwn(statusChamados, chamado.status) ? chamado.status : "aberto";
    const encerrado = chamadoEncerrado(statusAtual);
    const podeGerenciar = atendente && atendentesDisponiveis.some(pessoa => pessoa.id === usuarioAtual && pessoa.pode_gerenciar);

    detalhesChamado.append(
        criarElemento("p", "chamado-cliente", chamado.cliente),
        criarElemento("h2", "", chamado.problema),
        criarIndicadoresChamado(prioridadeAtual, statusAtual, !encerrado && Boolean(obterSolicitacaoPendente(chamado)))
    );

    // A abertura e o encerramento são exibidos separadamente na tela completa.
    const datas = criarElemento("dl", "detalhes-datas", "");
    const abertura = criarElemento("div", "", "");
    const dataAbertura = criarElemento("dd", "", "");
    dataAbertura.append(criarHorarioChamado(chamado.criado_em));
    abertura.append(criarElemento("dt", "", "Data de abertura"), dataAbertura);
    datas.append(abertura);
    if (encerrado) {
        const fechamento = criarElemento("div", "", "");
        const dataFechamento = criarElemento("dd", "", "Data de encerramento não registrada.");
        if (chamado.encerrado_em) {
            dataFechamento.textContent = "";
            dataFechamento.append(criarHorarioChamado(chamado.encerrado_em));
        }
        fechamento.append(criarElemento("dt", "", "Data de encerramento"), dataFechamento);
        datas.append(fechamento);
    }
    detalhesChamado.append(datas);

    // A descrição integral fica somente na tela individual, com as quebras de linha originais.
    detalhesChamado.append(
        criarElemento("h3", "", "Descrição do problema"),
        criarElemento("p", "chamado-descricao", chamado.descricao)
    );

    if (Object.hasOwn(prioridades, chamado.prioridade_cliente) && chamado.prioridade_cliente !== prioridadeAtual) {
        detalhesChamado.append(criarElemento("p", "prioridade-cliente", "Prioridade informada pelo cliente: " + prioridades[chamado.prioridade_cliente]));
    }

    // Chamados cancelados mostram o motivo gravado com quebras de linha. Registros antigos podem não ter motivo.
    if (statusAtual === "cancelado") {
        const motivo = criarElemento("div", "motivo-cancelamento", "");
        motivo.append(
            criarElemento("h3", "", "Motivo do cancelamento"),
            criarElemento("p", "chamado-descricao", chamado.motivo_cancelamento || "Motivo não registrado para este chamado antigo.")
        );
        // Os atendentes também veem quem solicitou e quem aprovou o cancelamento.
        const aprovada = obterUltimaSolicitacao(chamado);
        if (aprovada?.estado === "aprovada") {
            motivo.append(
                criarElemento("p", "prioridade-cliente", "Solicitado por: " + nomeAtendenteSolicitacao(aprovada.solicitante_id)),
                criarElemento("p", "prioridade-cliente", "Aprovado por: " + nomeAtendenteSolicitacao(aprovada.decidido_por))
            );
        }
        detalhesChamado.append(motivo);
    }

    // O responsável continua visível nos dois grupos; as ações ficam restritas aos ativos.
    detalhesChamado.append(criarControleResponsavel(chamado, podeGerenciar));
    // Finalizado e Cancelado exibem todos os dados acima sem montar formulários de edição.
    // Isso também descarta formulários antigos se o chamado for encerrado durante uma atualização.
    if (encerrado) return;

    if (atendente || chamado.usuario_id === usuarioAtual) {
        detalhesChamado.append(criarControleEdicaoDetalhes(chamado,
            edicaoAberta?.dataset.chamado === chamado.id ? edicaoAberta : null));
    }
    if (atendente) {
        const edicao = edicaoStatus?.dataset.chamado === chamado.id
            ? edicaoStatus : criarEdicaoChamado(chamado, prioridadeAtual, statusAtual);
        edicao.dataset.chamado = chamado.id;
        detalhesChamado.append(edicao);
        detalhesChamado.append(criarControleCancelamento(chamado,
            cancelamentoAberto?.dataset.chamado === chamado.id ? cancelamentoAberto : null, podeGerenciar));
    }
}

// Reconstrói a lista a partir dos registros carregados ou de uma alteração confirmada pelo banco.
function renderizarListaChamados(chamados) {
    // Ordena os registros já carregados no navegador antes de montar os cartões.
    chamados.sort(compararChamados);
    chamadosCarregados = chamados;
    const focoAnterior = lista.contains(document.activeElement) ? document.activeElement.dataset.chamado : null;
    lista.replaceChildren();
    clientes.replaceChildren();
    avisoLista.textContent = "";
    avisoLista.classList.remove("erro");

    // A lista contém apenas os cartões resumidos, em sua ordem original de atendimento.
    for (const chamado of chamados) {
        lista.append(criarCartaoResumo(chamado));
    }

    // Remove nomes duplicados e organiza as sugestões de clientes em ordem alfabética.
    const nomes = [...new Set(chamados.map(chamado => chamado.cliente))];
    for (const nome of nomes.sort((a, b) => a.localeCompare(b, "pt-BR"))) {
        const opcao = document.createElement("option");
        opcao.value = nome;
        clientes.append(opcao);
    }

    // Atualiza as opções, os totais e os resultados após carregar dados novos.
    filtrosChamados.disabled = false;
    abaAtivos.disabled = false;
    abaEncerrados.disabled = false;
    atualizarFiltroClientes();
    atualizarFiltroResponsaveis();
    atualizarContadores();
    aplicarFiltros();
    if (chamadoSelecionado) {
        avisoDetalhe.textContent = "";
        avisoDetalhe.classList.remove("erro");
        renderizarDetalhesChamado();
    } else if (focoAnterior) {
        const cartaoFocado = [...lista.querySelectorAll(".chamado")].find(item => item.dataset.chamado === focoAnterior && !item.hidden);
        cartaoFocado?.focus({ preventScroll: true });
    }
}

// Atualiza a lista resumida e, quando aberta, a tela individual do chamado.
async function exibirChamados() {
    if (!usuarioAtual) return;
    // Numera cada consulta para descartar respostas antigas que cheguem fora de ordem.
    const consulta = ++versaoConsulta;
    const usuario = usuarioAtual;
    botaoAtualizar.disabled = true;
    try {
        const [chamados, equipe] = await Promise.all([carregarChamados(), carregarAtendentes()]);
        if (consulta !== versaoConsulta || usuario !== usuarioAtual) return;
        atendentesDisponiveis = equipe;
        renderizarListaChamados(chamados);
        return true;
    } catch {
        if (consulta !== versaoConsulta || usuario !== usuarioAtual) return;
        const aviso = chamadoSelecionado ? avisoDetalhe : avisoLista;
        aviso.textContent = "Não foi possível carregar os chamados salvos.";
        aviso.classList.add("erro");
        // Se a primeira consulta falhar, mantém os filtros desativados até uma atualização bem-sucedida.
        if (filtrosChamados.disabled) quantidade.textContent = "Chamados indisponíveis";
        return false;
    } finally {
        if (consulta === versaoConsulta) botaoAtualizar.disabled = false;
    }
}

// Grava o chamado no banco online quando o usuário clica em Salvar.
formulario.addEventListener("submit", async evento => {
    evento.preventDefault();
    if (!usuarioAtual) return;
    const usuario = usuarioAtual;

    // A prioridade original é registrada junto à prioridade atual e o status inicial é Aberto.
    const chamado = {
        cliente: document.getElementById("cliente").value.trim(),
        problema: document.getElementById("problema").value.trim(),
        descricao: document.getElementById("descricao").value.trim(),
        prioridade: prioridadeInicial.value,
        prioridade_cliente: prioridadeInicial.value,
        status: "aberto"
    };

    // Validação dos campos obrigatórios antes da gravação no Supabase.
    if (!chamado.cliente || !chamado.problema || !chamado.descricao || !Object.hasOwn(prioridades, chamado.prioridade)) {
        mensagem.textContent = "Preencha todos os campos.";
        mensagem.classList.add("erro");
        return;
    }

    // Bloqueia o envio enquanto a solicitação está sendo processada.
    const botao = formulario.querySelector("button[type=submit]");
    botao.disabled = true;
    try {
        const { error } = await banco.from("chamados").insert(chamado);
        if (error) throw error;
        if (usuarioAtual !== usuario) return;
        formulario.reset();
        await exibirChamados();
        if (usuarioAtual !== usuario) return;
        mensagem.textContent = "Chamado salvo com sucesso!";
        mensagem.classList.remove("erro");
    } catch {
        if (usuarioAtual !== usuario) return;
        mensagem.textContent = "Não foi possível salvar o chamado no banco online. Tente novamente.";
        mensagem.classList.add("erro");
    } finally {
        botao.disabled = false;
    }
});

// Alterna entre a tela de login e o painel conforme a sessão autenticada no Supabase.
function mostrarSessao(usuario) {
    const novoUsuario = usuario?.id || null;
    // O perfil vem do app_metadata, definido administrativamente no Supabase.
    const novoAtendente = usuario?.app_metadata?.perfil === "atendente";
    if (usuarioAtual === novoUsuario && atendente === novoAtendente) return;

    usuarioAtual = novoUsuario;
    atendente = novoAtendente;
    definirMenuMovel(false);
    // Limpa os dados anteriores e invalida consultas pendentes ao trocar de conta ou sair.
    versaoConsulta++;
    chamadosCarregados = [];
    chamadoSelecionado = null;
    posicaoLista = 0;
    detalhesChamado.replaceChildren();
    telaChamado.hidden = true;
    avisoDetalhe.textContent = "";
    painel.classList.remove("novo-chamado-aberto");
    filtrosChamados.classList.remove("filtros-expandidos");
    botaoFiltrosMobile.setAttribute("aria-expanded", "false");
    botaoFiltrosMobile.textContent = "Filtros";
    lista.replaceChildren();
    clientes.replaceChildren();
    // Remove o diretório e as opções da sessão anterior antes de carregar outra conta.
    atendentesDisponiveis = [];
    atualizarFiltroResponsaveis(true);
    // Cada sessão começa com a lista vazia e sem filtros aplicados.
    filtrosChamados.disabled = true;
    abaAtivos.disabled = true;
    abaEncerrados.disabled = true;
    selecionarAba("ativos");
    // A nova sessão não deve manter as opções de clientes da conta anterior.
    atualizarFiltroClientes(true);
    limparFiltros();
    semResultados.hidden = true;
    botaoExibirMais.hidden = true;
    atualizarContadores();
    formulario.reset();
    mensagem.textContent = "";
    avisoLista.textContent = "";
    quantidade.textContent = "Carregando chamados...";
    painel.hidden = !usuarioAtual;
    sessao.hidden = !usuarioAtual;
    resumoChamados.hidden = !usuarioAtual;
    acesso.hidden = Boolean(usuarioAtual);
    perfil.textContent = atendente ? "Atendente" : "Cliente";
    document.getElementById("titulo-lista").textContent = atendente ? "Chamados registrados" : "Meus chamados";
    botaoImportar.hidden = true;

    if (usuarioAtual) {
        formularioLogin.reset();
        mensagemAcesso.textContent = "";
        // Verifica se há chamados locais que podem ser importados pelo atendente.
        try {
            botaoImportar.hidden = !atendente || carregarChamadosLocais().length === 0;
        } catch {
            botaoImportar.hidden = true;
        }
        exibirChamados();
    }
}

// Autentica o usuário com e-mail e senha por meio do Supabase Auth.
formularioLogin.addEventListener("submit", async evento => {
    evento.preventDefault();
    if (!banco) return;
    botaoEntrar.disabled = true;
    mensagemAcesso.textContent = "Entrando...";
    mensagemAcesso.classList.remove("erro");
    try {
        // Converte nomes de usuário em e-mails internos, mantendo o acesso por e-mail completo.
        const identificador = document.getElementById("email").value.trim().toLowerCase();
        const email = identificador.includes("@") ? identificador : identificador + "@controle-chamados.example.com";
        const { data, error } = await banco.auth.signInWithPassword({
            email,
            password: document.getElementById("senha").value
        });
        if (error) throw error;
        mostrarSessao(data.user);
    } catch {
        mensagemAcesso.textContent = "Não foi possível entrar. Confira seu usuário e senha.";
        mensagemAcesso.classList.add("erro");
    } finally {
        botaoEntrar.disabled = false;
    }
});

// Encerra a sessão deste navegador e retorna à tela de login.
document.getElementById("sair").addEventListener("click", async () => {
    definirMenuMovel(false);
    try {
        const { error } = await banco.auth.signOut({ scope: "local" });
        if (error) throw error;
        mostrarSessao(null);
    } catch {
        const aviso = chamadoSelecionado ? avisoDetalhe : avisoLista;
        aviso.textContent = "Não foi possível sair. Tente novamente.";
        aviso.classList.add("erro");
    }
});

// Permite consultar imediatamente os dados compartilhados pelo botão Atualizar.
botaoAtualizar.addEventListener("click", exibirChamados);

// Migração dos chamados salvos no navegador pelas versões anteriores ao Supabase.
botaoImportar.addEventListener("click", async () => {
    if (!atendente) return;
    const usuario = usuarioAtual;
    botaoImportar.disabled = true;
    try {
        // Converte os campos antigos para o formato atual da tabela e mantém seus identificadores.
        const registros = carregarChamadosLocais().map(chamado => ({
            id: "local-" + chamado.id,
            cliente: chamado.cliente,
            problema: chamado.problema,
            descricao: chamado.descricao,
            prioridade: prioridades[chamado.prioridade] ? chamado.prioridade : null,
            prioridade_cliente: prioridades[chamado.prioridadeCliente] ? chamado.prioridadeCliente : null,
            status: statusChamados[chamado.status] ? chamado.status : "aberto",
            // Importações de registros históricos preservam o estado cancelado, identificando motivos desconhecidos.
            motivo_cancelamento: chamado.status === "cancelado"
                ? String(chamado.motivoCancelamento || "").trim().slice(0, 3000) || "Motivo não registrado no sistema anterior."
                : null,
            criado_em: chamado.criadoEm
        }));
        // Ignora chamados já importados, preservando as alterações feitas no banco.
        const { error } = await banco.from("chamados").upsert(registros, {
            onConflict: "id", ignoreDuplicates: true
        });
        if (error) throw error;
        if (usuario !== usuarioAtual) return;
        await exibirChamados();
        if (usuario !== usuarioAtual) return;
        avisoLista.textContent = "Chamados locais importados com sucesso.";
        avisoLista.classList.remove("erro");
        botaoImportar.hidden = true;
    } catch {
        if (usuario !== usuarioAtual) return;
        avisoLista.textContent = "Não foi possível importar os chamados locais.";
        avisoLista.classList.add("erro");
    } finally {
        botaoImportar.disabled = false;
    }
});

// Inicializa o cliente do Supabase com as configurações públicas carregadas no HTML.
function iniciarConexao() {
    const config = window.SUPABASE_CONFIG;
    if (!config?.url || !config.publicKey?.startsWith("sb_publishable_")) {
        mensagemAcesso.textContent = "O banco online ainda precisa ser configurado.";
        return;
    }

    try {
        banco = window.supabase.createClient(config.url, config.publicKey);
        botaoEntrar.disabled = false;
        mensagemAcesso.textContent = "";

        // Acompanha a recuperação da sessão, entrada, saída e renovação da autenticação.
        banco.auth.onAuthStateChange((evento, sessaoAtual) => {
            // Evita chamar a API de dentro do callback de autenticação.
            setTimeout(() => mostrarSessao(sessaoAtual?.user || null), 0);
        });
    } catch {
        mensagemAcesso.textContent = "Não foi possível conectar ao banco online.";
        mensagemAcesso.classList.add("erro");
    }
}

iniciarConexao();
// Atualiza a lista e a tela individual a cada 15 segundos, sem interromper a edição ativa.
setInterval(() => {
    if (usuarioAtual && !botaoAtualizar.disabled && !detalhesChamado.contains(document.activeElement)) {
        exibirChamados();
    }
}, 15000);
