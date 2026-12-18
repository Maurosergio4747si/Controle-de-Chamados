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

const chaveLocal = "controle-chamados:";
let banco;
let usuarioAtual = null;
let atendente = false;
let versaoConsulta = 0;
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

// Consulta o banco compartilhado, respeitando as permissões da conta.
async function carregarChamados() {
    const chamados = [];
    const tamanhoPagina = 500;

    for (let inicio = 0; ; inicio += tamanhoPagina) {
        const { data, error } = await banco.from("chamados")
            .select("id, cliente, problema, descricao, prioridade, prioridade_cliente, status, criado_em")
            .order("criado_em", { ascending: false })
            .order("id", { ascending: false })
            .range(inicio, inicio + tamanhoPagina - 1);
        if (error) throw error;
        chamados.push(...data);
        if (data.length < tamanhoPagina) return chamados;
    }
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

    edicao.addEventListener("change", () => {
        edicao.dataset.alterado = "true";
    });

    edicao.addEventListener("submit", async evento => {
        evento.preventDefault();
        if (!atendente) return;
        const usuario = usuarioAtual;
        botao.disabled = true;

        try {
            const { data, error } = await banco.from("chamados")
                .update({ prioridade: campoPrioridade.value || null, status: campoStatus.value })
                .eq("id", chamado.id).select("id").single();
            if (error || !data) throw error || new Error("Chamado não encontrado.");
            if (usuarioAtual !== usuario) return;
            delete edicao.dataset.alterado;
            await exibirChamados();
            if (usuarioAtual !== usuario) return;
            avisoLista.textContent = "Alterações salvas com sucesso!";
            avisoLista.classList.remove("erro");
        } catch {
            if (usuarioAtual !== usuario) return;
            avisoLista.textContent = "Não foi possível salvar as alterações.";
            avisoLista.classList.add("erro");
        } finally {
            botao.disabled = false;
        }
    });

    return edicao;
}

// Mostra na tela os chamados gravados e os clientes já cadastrados.
async function exibirChamados() {
    if (!usuarioAtual) return;
    const consulta = ++versaoConsulta;
    const usuario = usuarioAtual;
    botaoAtualizar.disabled = true;
    try {
        const chamados = await carregarChamados();
        if (consulta !== versaoConsulta || usuario !== usuarioAtual) return;

        // Preserva alterações ainda não salvas enquanto atualiza a lista.
        const edicoes = new Map();
        for (const edicao of lista.querySelectorAll("form[data-alterado]")) {
            edicoes.set(edicao.dataset.chamado, edicao);
        }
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
            const horario = criarElemento("time", "", new Date(chamado.criado_em).toLocaleString("pt-BR"));
            horario.dateTime = chamado.criado_em;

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

            if (Object.hasOwn(prioridades, chamado.prioridade_cliente) && chamado.prioridade_cliente !== prioridadeAtual) {
                cartao.append(criarElemento("p", "prioridade-cliente", "Prioridade informada pelo cliente: " + prioridades[chamado.prioridade_cliente]));
            }

            if (atendente) {
                const edicao = edicoes.get(chamado.id) || criarEdicaoChamado(chamado, prioridadeAtual, statusAtual);
                edicao.dataset.chamado = chamado.id;
                cartao.append(edicao);
            }
            lista.append(cartao);
        }

        const nomes = [...new Set(chamados.map(chamado => chamado.cliente))];
        for (const nome of nomes.sort((a, b) => a.localeCompare(b, "pt-BR"))) {
            const opcao = document.createElement("option");
            opcao.value = nome;
            clientes.append(opcao);
        }
    } catch {
        if (consulta !== versaoConsulta || usuario !== usuarioAtual) return;
        avisoLista.textContent = "Não foi possível carregar os chamados salvos.";
        avisoLista.classList.add("erro");
        quantidade.textContent = "Chamados indisponíveis";
    } finally {
        if (consulta === versaoConsulta) botaoAtualizar.disabled = false;
    }
}

// Grava o chamado no banco online quando o usuário clica em Salvar.
formulario.addEventListener("submit", async evento => {
    evento.preventDefault();
    if (!usuarioAtual) return;
    const usuario = usuarioAtual;

    const chamado = {
        cliente: document.getElementById("cliente").value.trim(),
        problema: document.getElementById("problema").value.trim(),
        descricao: document.getElementById("descricao").value.trim(),
        prioridade: prioridadeInicial.value,
        prioridade_cliente: prioridadeInicial.value,
        status: "aberto"
    };

    if (!chamado.cliente || !chamado.problema || !chamado.descricao || !Object.hasOwn(prioridades, chamado.prioridade)) {
        mensagem.textContent = "Preencha todos os campos.";
        mensagem.classList.add("erro");
        return;
    }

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

function mostrarSessao(usuario) {
    const novoUsuario = usuario?.id || null;
    const novoAtendente = usuario?.app_metadata?.perfil === "atendente";
    if (usuarioAtual === novoUsuario && atendente === novoAtendente) return;

    usuarioAtual = novoUsuario;
    atendente = novoAtendente;
    versaoConsulta++;
    lista.replaceChildren();
    clientes.replaceChildren();
    formulario.reset();
    mensagem.textContent = "";
    avisoLista.textContent = "";
    quantidade.textContent = "Carregando chamados...";
    painel.hidden = !usuarioAtual;
    sessao.hidden = !usuarioAtual;
    acesso.hidden = Boolean(usuarioAtual);
    perfil.textContent = atendente ? "Atendente" : "Cliente";
    document.getElementById("titulo-lista").textContent = atendente ? "Chamados registrados" : "Meus chamados";
    botaoImportar.hidden = true;

    if (usuarioAtual) {
        formularioLogin.reset();
        mensagemAcesso.textContent = "";
        try {
            botaoImportar.hidden = !atendente || carregarChamadosLocais().length === 0;
        } catch {
            botaoImportar.hidden = true;
        }
        exibirChamados();
    }
}

formularioLogin.addEventListener("submit", async evento => {
    evento.preventDefault();
    if (!banco) return;
    botaoEntrar.disabled = true;
    mensagemAcesso.textContent = "Entrando...";
    mensagemAcesso.classList.remove("erro");
    try {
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

document.getElementById("sair").addEventListener("click", async () => {
    try {
        const { error } = await banco.auth.signOut({ scope: "local" });
        if (error) throw error;
        mostrarSessao(null);
    } catch {
        avisoLista.textContent = "Não foi possível sair. Tente novamente.";
        avisoLista.classList.add("erro");
    }
});

botaoAtualizar.addEventListener("click", exibirChamados);

botaoImportar.addEventListener("click", async () => {
    if (!atendente) return;
    const usuario = usuarioAtual;
    botaoImportar.disabled = true;
    try {
        const registros = carregarChamadosLocais().map(chamado => ({
            id: "local-" + chamado.id,
            cliente: chamado.cliente,
            problema: chamado.problema,
            descricao: chamado.descricao,
            prioridade: prioridades[chamado.prioridade] ? chamado.prioridade : null,
            prioridade_cliente: prioridades[chamado.prioridadeCliente] ? chamado.prioridadeCliente : null,
            status: statusChamados[chamado.status] ? chamado.status : "aberto",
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
setInterval(() => {
    if (usuarioAtual && !botaoAtualizar.disabled && !lista.contains(document.activeElement)) {
        exibirChamados();
    }
}, 15000);
