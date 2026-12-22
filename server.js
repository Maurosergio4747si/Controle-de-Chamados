// Módulos nativos do Node.js usados para servir arquivos e manter a API local da versão inicial.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { networkInterfaces } = require("node:os");

// Porta padrão do servidor de desenvolvimento e caminho dos registros locais antigos.
const porta = 3000;
const arquivoChamados = path.join(__dirname, "chamados.json");
// Define os arquivos públicos e seus tipos de conteúdo HTTP.
const arquivos = {
    "/": ["index.html", "text/html; charset=utf-8"],
    "/index.html": ["index.html", "text/html; charset=utf-8"],
    "/style.css": ["style.css", "text/css; charset=utf-8"],
    "/script.js": ["script.js", "text/javascript; charset=utf-8"],
    "/tema.js": ["tema.js", "text/javascript; charset=utf-8"],
    "/supabase-config.js": ["supabase-config.js", "text/javascript; charset=utf-8"],
    // Permite servir as imagens da Two Simple também na execução pelo servidor local.
    "/Logo%20Two%20Simple%20clara%20oficial.png": ["Logo Two Simple clara oficial.png", "image/png"],
    "/logo-two-simple-header-2026-12-22.png": ["logo-two-simple-header-2026-12-22.png", "image/png"],
    "/logo-two-simple-escuro.png": ["logo-two-simple-escuro.png", "image/png"],
    // Disponibiliza os ícones da aba e dos atalhos do celular, além das informações do manifesto.
    "/favicon.ico": ["favicon.ico", "image/x-icon"],
    "/icons/icone-32.png": ["icons/icone-32.png", "image/png"],
    "/icons/icone-180.png": ["icons/icone-180.png", "image/png"],
    "/icons/icone-192.png": ["icons/icone-192.png", "image/png"],
    "/icons/icone-512.png": ["icons/icone-512.png", "image/png"],
    "/manifest.webmanifest": ["manifest.webmanifest", "application/manifest+json; charset=utf-8"]
};

// Consulta os chamados que eram armazenados no arquivo JSON pela API local.
function carregarChamados() {
    if (!fs.existsSync(arquivoChamados)) return [];
    return JSON.parse(fs.readFileSync(arquivoChamados, "utf8"));
}

// Grava em um arquivo temporário e o renomeia para substituir os dados de forma consistente.
function salvarChamados(chamados) {
    const temporario = arquivoChamados + ".tmp";
    fs.writeFileSync(temporario, JSON.stringify(chamados, null, 2), "utf8");
    fs.renameSync(temporario, arquivoChamados);
}

// Padroniza as respostas JSON e impede o cache das consultas da API.
function responderJson(resposta, status, dados) {
    resposta.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store"
    });
    resposta.end(JSON.stringify(dados));
}

// Recebe as requisições HTTP e encaminha cada uma para sua rota correspondente.
const servidor = http.createServer(async (requisicao, resposta) => {
    const rota = new URL(requisicao.url, "http://localhost").pathname;

    try {
        // Rotas de compatibilidade com o armazenamento JSON da versão inicial.
        // A interface atual utiliza o banco Supabase configurado no script.js.
        if (rota === "/api/chamados" && requisicao.method === "GET") {
            responderJson(resposta, 200, carregarChamados());
            return;
        }

        if (rota === "/api/chamados" && requisicao.method === "POST") {
            if (!requisicao.headers["content-type"]?.startsWith("application/json")) {
                responderJson(resposta, 415, { erro: "Formato inválido." });
                return;
            }

            // Recebe o corpo da requisição com limite de tamanho antes de interpretar o JSON.
            let corpo = "";
            requisicao.setEncoding("utf8");
            for await (const parte of requisicao) {
                corpo += parte;
                if (corpo.length > 20000) {
                    responderJson(resposta, 413, { erro: "Chamado muito grande." });
                    return;
                }
            }

            let dados;
            try {
                dados = JSON.parse(corpo);
            } catch {
                responderJson(resposta, 400, { erro: "JSON inválido." });
                return;
            }

            // Valida os tipos, o preenchimento e o tamanho dos campos obrigatórios.
            const campos = { cliente: 120, problema: 150, descricao: 3000 };
            for (const [campo, limite] of Object.entries(campos)) {
                if (typeof dados?.[campo] !== "string" || !dados[campo].trim() || dados[campo].trim().length > limite) {
                    responderJson(resposta, 400, { erro: "Preencha corretamente todos os campos." });
                    return;
                }
            }

            // Gera um identificador único e registra a data de abertura no servidor.
            const chamados = carregarChamados();
            chamados.push({
                id: randomUUID(),
                cliente: dados.cliente.trim(),
                problema: dados.problema.trim(),
                descricao: dados.descricao.trim(),
                criadoEm: new Date().toISOString()
            });
            salvarChamados(chamados);
            responderJson(resposta, 201, chamados);
            return;
        }

        // Entrega ao navegador os arquivos HTML, CSS e JavaScript mapeados acima.
        if (requisicao.method === "GET" && Object.hasOwn(arquivos, rota)) {
            const [arquivo, tipo] = arquivos[rota];
            resposta.writeHead(200, { "Content-Type": tipo, "Cache-Control": "no-cache" });
            resposta.end(fs.readFileSync(path.join(__dirname, arquivo)));
            return;
        }

        // Responde de forma padronizada quando a rota solicitada não existe.
        responderJson(resposta, 404, { erro: "Página não encontrada." });
    } catch (erro) {
        console.error(erro);
        responderJson(resposta, 500, { erro: "Erro ao acessar os chamados." });
    }
});

// Inicia o servidor local e informa os endereços de acesso disponíveis na rede.
servidor.listen(porta, "0.0.0.0", () => {
    console.log("Controle de Chamados: http://localhost:" + porta);

    for (const rede of Object.values(networkInterfaces()).flat()) {
        if (rede.family === "IPv4" && !rede.internal) {
            console.log("Acesso pela rede: http://" + rede.address + ":" + porta);
        }
    }
});
