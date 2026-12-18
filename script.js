const formulario = document.getElementById("form-chamado");
const lista = document.getElementById("lista-chamados");
const clientes = document.getElementById("clientes");
const mensagem = document.getElementById("mensagem");
const quantidade = document.getElementById("quantidade");
const avisoLista = document.getElementById("aviso-lista");
const prioridadeInicial = document.getElementById("prioridade");

const chaveLocal = "controle-chamados:";
const prioridades = {
    baixa: "Baixa",
    media: "Média",
    alta: "Alta",
    urgente: "Urgente"
};

const statusChamados = {
    aberto: "Aberto",
    "em-andamento": "Em andamento",
    "aguardando-cliente": "Aguardando cliente",
    finalizado: "Finalizado",
    cancelado: "Cancelado"
};

function adicionarOpcoes(campo, opcoes) {
    for (const [valor, texto] of Object.entries(opcoes)) {
        const opcao = criarElemento("option", "", texto);
        opcao.value = valor;
        campo.append(opcao);
    }
}

adicionarOpcoes(prioridadeInicial, prioridades);

// Busca os chamados que já foram salvos no navegador.
function carregarChamados() {
    const chamados = [];

    for (let i = 0; i < localStorage.length; i++) {
        const chave = localStorage.key(i);

        if (chave && chave.startsWith(chaveLocal)) {
            chamados.push(JSON.parse(localStorage.getItem(chave)));
        }
    }

    return chamados.sort((a, b) => new Date(b.criadoEm) - new Date(a.criadoEm));
}

function criarElemento(tag, classe, texto) {
    const elemento = document.createElement(tag);
    elemento.className = classe;
    elemento.textContent = texto;
    return elemento;
}

// Cria os campos que o atendente usa para alterar o chamado.
function criarEdicaoChamado(chamado, prioridadeAtual, statusAtual) {
    const edicao = criarElemento("form", "edicao-chamado", "");
    const rotuloPrioridade = criarElemento("label", "", "Prioridade");
    const campoPrioridade = document.createElement("select");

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
    adicionarOpcoes(campoStatus, statusChamados);
    campoStatus.value = statusAtual;
    rotuloStatus.append(campoStatus);

    const botao = criarElemento("button", "botao-editar", "Salvar alterações");
    botao.type = "submit";
    edicao.append(rotuloPrioridade, rotuloStatus, botao);

    edicao.addEventListener("submit", evento => {
        evento.preventDefault();

        try {
            const chave = chaveLocal + chamado.id;
            const registro = JSON.parse(localStorage.getItem(chave));
            if (!registro) throw new Error("Chamado não encontrado.");

            registro.prioridade = campoPrioridade.value;
            registro.status = campoStatus.value;
            localStorage.setItem(chave, JSON.stringify(registro));

            exibirChamados();
            avisoLista.textContent = "Alterações salvas com sucesso!";
            avisoLista.classList.remove("erro");
        } catch {
            avisoLista.textContent = "Não foi possível salvar as alterações.";
            avisoLista.classList.add("erro");
        }
    });

    return edicao;
}

// Mostra na tela os chamados gravados e os clientes já cadastrados.
function exibirChamados() {
    try {
        const chamados = carregarChamados();
        lista.replaceChildren();
        clientes.replaceChildren();
        avisoLista.textContent = "";
        avisoLista.classList.remove("erro");
        quantidade.textContent = chamados.length === 1
            ? "1 chamado registrado"
            : chamados.length + " chamados registrados";

        if (chamados.length === 0) {
            lista.append(criarElemento("p", "lista-vazia", "Nenhum chamado registrado."));
        }

        for (const chamado of chamados) {
            const cartao = criarElemento("article", "chamado", "");
            const topo = criarElemento("div", "chamado-topo", "");
            const horario = criarElemento("time", "", new Date(chamado.criadoEm).toLocaleString("pt-BR"));
            horario.dateTime = chamado.criadoEm;

            const prioridadeAtual = Object.hasOwn(prioridades, chamado.prioridade) ? chamado.prioridade : "";
            const statusAtual = Object.hasOwn(statusChamados, chamado.status) ? chamado.status : "aberto";
            const flags = criarElemento("div", "flags-chamado", "");
            flags.append(
                criarElemento("span", "flag prioridade-" + (prioridadeAtual || "indefinida"),
                    prioridadeAtual ? "Prioridade " + prioridades[prioridadeAtual] : "Prioridade não informada"),
                criarElemento("span", "flag status-" + statusAtual, statusChamados[statusAtual])
            );

            topo.append(criarElemento("span", "chamado-cliente", chamado.cliente), horario);
            cartao.append(
                topo,
                flags,
                criarElemento("h3", "", chamado.problema),
                criarElemento("p", "chamado-descricao", chamado.descricao)
            );

            if (Object.hasOwn(prioridades, chamado.prioridadeCliente) && chamado.prioridadeCliente !== prioridadeAtual) {
                cartao.append(criarElemento("p", "prioridade-cliente", "Prioridade informada pelo cliente: " + prioridades[chamado.prioridadeCliente]));
            }

            cartao.append(criarEdicaoChamado(chamado, prioridadeAtual, statusAtual));
            lista.append(cartao);
        }

        const nomes = [...new Set(chamados.map(chamado => chamado.cliente))];
        for (const nome of nomes.sort((a, b) => a.localeCompare(b, "pt-BR"))) {
            const opcao = document.createElement("option");
            opcao.value = nome;
            clientes.append(opcao);
        }
    } catch {
        avisoLista.textContent = "Não foi possível carregar os chamados salvos.";
        avisoLista.classList.add("erro");
        quantidade.textContent = "Chamados indisponíveis";
    }
}

// Grava o chamado no localStorage quando o usuário clica em Salvar.
formulario.addEventListener("submit", evento => {
    evento.preventDefault();

    const chamado = {
        cliente: document.getElementById("cliente").value.trim(),
        problema: document.getElementById("problema").value.trim(),
        descricao: document.getElementById("descricao").value.trim(),
        prioridade: prioridadeInicial.value,
        prioridadeCliente: prioridadeInicial.value,
        status: "aberto",
        criadoEm: new Date().toISOString()
    };

    if (!chamado.cliente || !chamado.problema || !chamado.descricao || !Object.hasOwn(prioridades, chamado.prioridade)) {
        mensagem.textContent = "Preencha todos os campos.";
        mensagem.classList.add("erro");
        return;
    }

    try {
        const id = crypto.getRandomValues(new Uint32Array(4)).join("-");
        chamado.id = id;
        localStorage.setItem(chaveLocal + id, JSON.stringify(chamado));
        formulario.reset();
        exibirChamados();
        mensagem.textContent = "Chamado salvo com sucesso!";
        mensagem.classList.remove("erro");
    } catch {
        mensagem.textContent = "Não foi possível salvar o chamado.";
        mensagem.classList.add("erro");
    }
});

window.addEventListener("storage", exibirChamados);
exibirChamados();
