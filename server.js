const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { networkInterfaces } = require("node:os");

const porta = 3000;
const arquivoChamados = path.join(__dirname, "chamados.json");
const arquivos = {
    "/": ["index.html", "text/html; charset=utf-8"],
    "/index.html": ["index.html", "text/html; charset=utf-8"],
    "/style.css": ["style.css", "text/css; charset=utf-8"],
    "/script.js": ["script.js", "text/javascript; charset=utf-8"],
    "/supabase-config.js": ["supabase-config.js", "text/javascript; charset=utf-8"]
};

function carregarChamados() {
    if (!fs.existsSync(arquivoChamados)) return [];
    return JSON.parse(fs.readFileSync(arquivoChamados, "utf8"));
}

function salvarChamados(chamados) {
    const temporario = arquivoChamados + ".tmp";
    fs.writeFileSync(temporario, JSON.stringify(chamados, null, 2), "utf8");
    fs.renameSync(temporario, arquivoChamados);
}

function responderJson(resposta, status, dados) {
    resposta.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store"
    });
    resposta.end(JSON.stringify(dados));
}

const servidor = http.createServer(async (requisicao, resposta) => {
    const rota = new URL(requisicao.url, "http://localhost").pathname;

    try {
        if (rota === "/api/chamados" && requisicao.method === "GET") {
            responderJson(resposta, 200, carregarChamados());
            return;
        }

        if (rota === "/api/chamados" && requisicao.method === "POST") {
            if (!requisicao.headers["content-type"]?.startsWith("application/json")) {
                responderJson(resposta, 415, { erro: "Formato inválido." });
                return;
            }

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

            const campos = { cliente: 120, problema: 150, descricao: 3000 };
            for (const [campo, limite] of Object.entries(campos)) {
                if (typeof dados?.[campo] !== "string" || !dados[campo].trim() || dados[campo].trim().length > limite) {
                    responderJson(resposta, 400, { erro: "Preencha corretamente todos os campos." });
                    return;
                }
            }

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

        if (requisicao.method === "GET" && Object.hasOwn(arquivos, rota)) {
            const [arquivo, tipo] = arquivos[rota];
            resposta.writeHead(200, { "Content-Type": tipo, "Cache-Control": "no-cache" });
            resposta.end(fs.readFileSync(path.join(__dirname, arquivo)));
            return;
        }

        responderJson(resposta, 404, { erro: "Página não encontrada." });
    } catch (erro) {
        console.error(erro);
        responderJson(resposta, 500, { erro: "Erro ao acessar os chamados." });
    }
});

servidor.listen(porta, "0.0.0.0", () => {
    console.log("Controle de Chamados: http://localhost:" + porta);

    for (const rede of Object.values(networkInterfaces()).flat()) {
        if (rede.family === "IPv4" && !rede.internal) {
            console.log("Acesso pela rede: http://" + rede.address + ":" + porta);
        }
    }
});
