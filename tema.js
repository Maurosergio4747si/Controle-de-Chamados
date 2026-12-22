// A preferência de aparência tem uma chave própria, fora dos dados de chamados antigos.
const chaveTema = "controle-chamados-tema";
let temaAtual = "claro";

// Lê a escolha antes de carregar o CSS. O modo claro é o padrão para novos usuários.
try {
    if (localStorage.getItem(chaveTema) === "escuro") temaAtual = "escuro";
} catch {
    // Se o navegador impedir o armazenamento, ainda é possível usar o tema nesta página.
}
document.documentElement.dataset.tema = temaAtual;

// Aguarda o HTML para conectar o botão, independentemente da sessão do Supabase.
document.addEventListener("DOMContentLoaded", () => {
    const botaoTema = document.getElementById("alternar-tema");
    const iconeTema = document.getElementById("icone-tema");
    const textoTema = document.getElementById("texto-tema");

    // O atributo data-tema ativa as cores e a logo correspondentes no CSS.
    function atualizarTema() {
        const escuro = temaAtual === "escuro";
        document.documentElement.dataset.tema = temaAtual;
        botaoTema.setAttribute("aria-pressed", String(escuro));
        botaoTema.title = escuro ? "Ativar modo claro" : "Ativar modo escuro";
        iconeTema.textContent = escuro ? "☀" : "☾";
        // O menu móvel também apresenta o nome do tema para tornar a ação mais clara.
        textoTema.textContent = escuro ? "Modo claro" : "Modo escuro";
    }

    atualizarTema();
    botaoTema.addEventListener("click", () => {
        temaAtual = temaAtual === "escuro" ? "claro" : "escuro";
        atualizarTema();

        // Salva somente a preferência visual, para recuperar no próximo acesso neste navegador.
        try {
            localStorage.setItem(chaveTema, temaAtual);
        } catch {
            // A alternância continua funcionando mesmo sem permissão para persistir a escolha.
        }
    });
});
