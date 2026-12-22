# Controle de Chamados

**Versão atual: 0.19**

Sistema web para registrar, acompanhar e gerenciar chamados de suporte. Os clientes podem informar os problemas encontrados e acompanhar o atendimento, enquanto a equipe de suporte administra as prioridades e a situação de cada chamado.

O armazenamento é compartilhado pela internet por meio do Supabase, permitindo o acesso aos mesmos chamados em diferentes computadores.

## Funcionalidades

- Cadastro de chamados com cliente, problema, descrição, prioridade e data de abertura.
- Identificação automática de novos chamados com o status **Aberto**.
- Indicadores coloridos de prioridade e status.
- Alteração da prioridade e do status dos chamados ativos pelo atendente, com preservação da prioridade originalmente informada pelo cliente.
- Autenticação com usuário ou e-mail e senha.
- Controle de acesso por perfil, aplicado no banco de dados.
- Consulta e atualização automática dos chamados, com opção de atualização manual.
- Busca por cliente ou problema e filtros combinados de cliente, status, prioridade e responsável na lista carregada.
- Abas de chamados Ativos e Encerrados, com contadores por grupo e filtros combinados.
- Contadores de abertos, em andamento, aguardando cliente, urgentes ativos e encerrados.
- Ordenação dos ativos por prioridade e data de abertura (os mais antigos primeiro), e dos encerrados por data de encerramento (os mais recentes primeiro).
- Registro automático da data de encerramento no banco e remoção dessa data ao reabrir o chamado.
- Identificação do atendente responsável, fila de chamados sem responsável e ações de assumir, transferir ou liberar chamados ativos conforme as permissões da conta.
- Edição de cliente, problema e descrição dos chamados ativos pelo criador ou pelos atendentes, com validação e proteção contra alterações concorrentes.
- Cartões resumidos e tela individual com descrição completa, datas e ações de atendimento, preservando os filtros ao voltar para a lista.
- Exibição progressiva da lista em grupos de 10 chamados, com botão Exibir mais.
- Contadores clicáveis que filtram os chamados por status ou urgência, integrados aos demais critérios.
- Cabeçalho fixo compacto com logo original da Two Simple, contadores e atalho para voltar ao topo.
- Temas claro e escuro com as respectivas logos oficiais, alternância pelo cabeçalho e preferência de aparência salva no navegador.
- Tela individual dos chamados encerrados em modo de consulta, com todos os dados e a data de encerramento.
- Solicitação de cancelamento de chamados ativos pelo atendente, com motivo obrigatório e aprovação ou recusa pelos gerentes, preservando o histórico e a data de encerramento quando aprovado.
- Indicação e filtro de cancelamentos que aguardam aprovação, com manutenção do status ativo até a decisão.
- Importação de chamados de versões anteriores armazenados no navegador.
- Interface responsiva para computadores, celulares e tablets, com menu móvel, acesso direto à lista, controles de filtros recolhíveis e ações adaptadas ao toque.

### Prioridades

| Prioridade | Indicador |
| --- | --- |
| Baixa | 🟢 Verde |
| Média | 🟡 Amarelo |
| Alta | 🟠 Laranja |
| Urgente | 🔴 Vermelho |

### Status dos chamados

- Aberto
- Em andamento
- Aguardando cliente
- Finalizado
- Cancelado

### Perfis de acesso

| Funcionalidade | Cliente | Atendente |
| --- | :---: | :---: |
| Abrir chamados | Sim | Sim |
| Consultar os próprios chamados | Sim | Sim |
| Consultar todos os chamados | — | Sim |
| Alterar prioridade e status de chamados ativos | — | Sim |
| Solicitar cancelamento com motivo | — | Sim |
| Aprovar ou recusar cancelamento | — | Gerente de atribuição (admin e chefe) |
| Editar detalhes de chamados ativos | Próprios chamados | Sim |
| Assumir chamados ativos sem responsável | — | Sim |
| Transferir ou liberar responsáveis de chamados ativos | — | Gerente de atribuição |
| Importar chamados antigos do navegador | — | Sim |

## Tecnologias utilizadas

| Tecnologia | Finalidade |
| --- | --- |
| HTML5 | Estrutura das páginas |
| CSS3 | Aparência e layout responsivo |
| JavaScript | Formulários, atualização da interface e integração com o banco |
| Node.js | Servidor para execução local |
| Supabase Auth | Autenticação dos usuários |
| Supabase / PostgreSQL | Armazenamento compartilhado e controle de acesso aos dados |
| Git e GitHub | Controle de versão do projeto |

## Estrutura do projeto

```text
Controle-de-Chamados/
├── index.html           # Tela de login e gerenciamento de chamados
├── style.css            # Estilos e responsividade
├── Logo Two Simple clara oficial.png # Logo original quadrada
├── logo-two-simple-header-2026-12-22.png # Logo horizontal usada no cabeçalho
├── logo-two-simple-escuro.png # Logo oficial usada no tema escuro
├── icone-two-simple.png # Arte oficial do ícone
├── favicon.ico         # Ícone da aba em vários tamanhos
├── icons/              # Ícones PNG para navegadores e atalhos
├── manifest.webmanifest # Nome e ícones para os atalhos do site
├── script.js            # Lógica do sistema e integração com o Supabase
├── tema.js              # Alternância e armazenamento da preferência de tema
├── supabase-config.js   # URL e chave pública do projeto Supabase
├── supabase.sql         # Estrutura do banco e políticas de acesso
├── supabase/
│   └── migrations/      # Migrações incrementais e funções de atribuição do banco
├── server.js            # Servidor JavaScript para execução local
├── .gitignore           # Arquivos ignorados pelo Git
└── README.md            # Documentação e histórico de versões
```

## Como executar

### Pré-requisitos

- [Node.js](https://nodejs.org/)
- [Git](https://git-scm.com/)
- Navegador e conexão com a internet
- Conta de usuário cadastrada no Supabase do sistema

### Execução local

Clone o repositório e acesse a pasta do projeto.

```bash
git clone https://github.com/Maurosergio4747si/Controle-de-Chamados.git
cd Controle-de-Chamados
node server.js
```

Abra `http://localhost:3000` no navegador e entre com as credenciais da sua conta.

O servidor local disponibiliza a interface, que se conecta ao banco online configurado em `supabase-config.js`.

### Configuração de um novo banco Supabase

Para utilizar uma instância independente do sistema:

1. Crie um projeto no [Supabase](https://supabase.com/).
2. Abra o SQL Editor e execute o conteúdo de [`supabase.sql`](supabase.sql) para criar a tabela e as políticas de acesso.
3. Execute os arquivos SQL de [`supabase/migrations/`](supabase/migrations/) em ordem cronológica para incluir as alterações posteriores, como a data de encerramento e seu trigger.
4. Preencha `supabase-config.js` com a URL e a chave pública (*Publishable key*) do seu projeto.
5. Em **Authentication → Users**, cadastre as contas de usuários.
6. Para conceder o perfil de atendente e, quando necessário, a permissão de gerente de atribuição a uma conta existente, execute as instruções comentadas no final de `supabase.sql`, substituindo o endereço de e-mail pelo da conta.

O controle de acesso aos chamados é aplicado por meio de políticas de Row Level Security (RLS) no banco de dados. Use apenas a chave pública na configuração do navegador e mantenha as chaves administrativas fora do código e do repositório.

## Histórico de versões

### Versão 0.19 — 22/12/2026

- Cabeçalho compacto para celulares e tablets com a logo oficial e menu sanduíche.
- Contadores clicáveis, troca de tema e saída da conta reunidos no menu móvel, com fechamento automático ao selecionar um contador.
- Cartões, abas, busca, formulários e botões otimizados para toque, com ações empilhadas na tela individual.
- Preservação do layout desktop e dos fluxos de atendimento, incluindo aprovação de cancelamentos.

### Versão 0.18 — 22/12/2026

- Solicitações de cancelamento com motivo, mantendo o chamado ativo enquanto aguardam aprovação.
- Aprovação ou recusa de cancelamentos somente por gerentes (admin e chefe), com histórico de solicitante, decisão e datas no banco.
- Indicação nos cartões e filtro de cancelamentos pendentes integrado aos critérios existentes.
- Registro do status Cancelado, do motivo e da data de encerramento somente após aprovação.
- Proteção da API contra cancelamentos diretos, pedidos duplicados e decisões concorrentes.

### Versão 0.17 — 22/12/2026

- Botão Cancelar chamado na tela individual dos chamados ativos, com confirmação e motivo obrigatório.
- Validação do motivo na interface e no banco de dados, removendo a opção Cancelado do seletor de alteração de status.
- Registro conjunto do status, motivo e data de encerramento, com exibição do motivo na tela de consulta.
- Proteção contra alterações concorrentes em chamados encerrados, preservando os registros e os cancelamentos históricos.
- Formulário e motivo de cancelamento adaptados aos temas claro e escuro.

### Versão 0.16 — 22/12/2026

- Alternância entre modo claro e escuro pelo botão de lua/sol do cabeçalho, disponível desde a tela de login.
- Paleta noturna aplicada aos cartões, formulários, filtros, contadores, abas, tela individual, mensagens e rodapé, com identificação por cores dos status e prioridades.
- Troca automática entre as duas logos oficiais da Two Simple de acordo com o tema.
- Preferência de aparência salva no navegador e recuperada antes do carregamento dos estilos.

### Versão 0.15 — 22/12/2026

- Recorte do ícone oficial para que o quadrado colorido ocupe praticamente toda a área do favicon, com cantos externos transparentes.
- Regeneração dos ícones da aba e dos atalhos em celular com o novo enquadramento.

### Versão 0.14 — 22/12/2026

- Título da aba do navegador atualizado para Controle de Chamados — Two Simple.
- Ícone oficial da Two Simple em tamanhos apropriados para abas, favoritos e atalhos em dispositivos móveis.

### Versão 0.13 — 22/12/2026

- Centralização do copyright e da cidade em duas linhas no rodapé.

### Versão 0.12 — 22/12/2026

- Exibição integral da nova logo horizontal da Two Simple, com proporções preservadas e espaçamento em relação ao título.
- Fundo azul-claro mais destacado no cabeçalho fixo, com borda e sombra suaves.
- Ajuste responsivo da largura da logo e organização dos controles da sessão para manter o título em uma única linha no celular.

### Versão 0.11 — 22/12/2026

- Cabeçalho fixo com fundo azul-claro, borda inferior e sombra leve.
- Logo original enquadrada proporcionalmente, com integração visual do fundo da imagem ao cabeçalho.
- Redução da altura do cabeçalho e contadores em uma fileira compacta no celular.
- Tela de chamados finalizados e cancelados somente para consulta, com responsável e data de encerramento visíveis e ações de atendimento ocultas.

### Versão 0.10 — 22/12/2026

- Exibição inicial de 10 chamados e carregamento visual progressivo em grupos de 10, considerando a ordenação e os filtros atuais.
- Contadores clicáveis de abertos, em andamento, aguardando cliente, urgentes ativos e encerrados, com destaque e desativação por segundo clique.
- Cabeçalho fixo durante a rolagem com a logo original da Two Simple, atalho para o topo e contadores.
- Rodapé com a identificação Two Simple e Araras-SP.
- Ajustes responsivos para manter o cabeçalho compacto e a lista acessível em celulares.

### Versão 0.09 — 22/12/2026

- Redução dos cartões da lista para cliente, problema resumido, prioridade, status, responsável e data de abertura.
- Criação da tela individual com informações completas e ações de edição, atribuição, prioridade e status conforme as permissões existentes.
- Navegação pelo cartão e retorno à lista preservando a aba, a busca, os filtros e a posição de rolagem.
- Acesso móvel direto à lista, com abertura de novos chamados e filtros adicionais por botões e contadores em faixa horizontal.
- Manutenção da ordenação, dos contadores, da validação de edição e da sincronização com o Supabase nas duas telas.

### Versão 0.08 — 22/12/2026

- Botão Editar nos chamados ativos para alterar cliente, problema e descrição com formulário preenchido.
- Validação dos campos obrigatórios no navegador e no banco de dados, incluindo valores compostos apenas por espaços.
- Cancelamento da edição sem gravar mudanças e bloqueio de edição dos detalhes de chamados encerrados.
- Permissão para atendentes editarem chamados ativos e clientes editarem seus próprios chamados ativos.
- Proteção contra sobrescrita de alterações concorrentes, com atualização dos cartões e opções de cliente após salvar.
- Preservação dos responsáveis, abas, contadores, ordenação, busca e filtros existentes.

### Versão 0.07 — 21/12/2026

- Registro do responsável pelo chamado com o identificador do atendente, incluindo a possibilidade de manter o chamado sem responsável.
- Chamados novos e históricos iniciam na fila sem responsável.
- Exibição do responsável no cartão e botão Assumir chamado para os atendentes.
- Transferência e liberação de responsáveis por contas com permissão de gerenciamento.
- Proteção no banco contra atribuições sem permissão e conflitos entre atendentes que tentam assumir o mesmo chamado.
- Filtro de responsável combinado com busca, cliente, status e prioridade nas duas abas.

### Versão 0.06 — 21/12/2026

- Inclusão do seletor de cliente junto aos filtros de status e prioridade.
- Opções de clientes sem nomes repetidos, em ordem alfabética e limitadas à aba selecionada.
- Limpeza do filtro de cliente ao alternar de aba ou clicar em Limpar filtros.
- Integração do filtro de cliente com a busca, os outros filtros e a atualização local da lista.

### Versão 0.05 — 21/12/2026

- Separação dos chamados em abas Ativos e Encerrados, com total por grupo.
- Resumo dos chamados abertos, em andamento, aguardando cliente, urgentes ativos e encerrados.
- Inclusão da coluna `encerrado_em` e do trigger que registra a data de encerramento e a remove após a reabertura.
- Exibição da data de encerramento nos cartões, com identificação dos registros históricos cuja data é desconhecida.
- Ordenação dos ativos por prioridade e abertura mais antiga, e dos encerrados pela data de encerramento mais recente.
- Integração das abas com a busca, os filtros e a atualização automática da lista.

### Versão 0.04 — 21/12/2026

- Alteração do desempate por data de abertura para exibir os chamados mais antigos primeiro dentro da mesma prioridade.
- Manutenção da precedência das prioridades e da posição dos chamados finalizados ou cancelados ao fim da lista.
- Ordenação integrada à busca, aos filtros e às atualizações dos chamados.

### Versão 0.03 — 21/12/2026

- Ordenação dos chamados ativos por prioridade: Urgente, Alta, Média e Baixa.
- Desempate pela data de abertura, com os chamados mais recentes primeiro.
- Chamados finalizados e cancelados ao fim da lista, mantendo a ordenação por prioridade e data dentro desse grupo.
- Integração da ordenação local com a busca, os filtros e a atualização dos chamados carregados do Supabase.

### Versão 0.02 — 21/12/2026

- Busca por cliente ou problema, ignorando diferenças de maiúsculas, minúsculas e acentos.
- Filtros combinados de status e prioridade, com a opção Todos selecionada inicialmente.
- Botão para limpar os filtros e retornar à lista completa.
- Contador de resultados e mensagem quando nenhum chamado é encontrado.
- Filtragem no navegador, aproveitando os chamados carregados do Supabase.

### Versão 0.01 — 18/12/2026

Primeira versão documentada do projeto.

- Criação da interface de abertura e acompanhamento de chamados.
- Implementação de cliente, problema e descrição do chamado.
- Inclusão dos indicadores de prioridade, status e data de abertura.
- Edição da prioridade e do status pelo atendente.
- Preservação da prioridade original do cliente.
- Migração do armazenamento local para um banco de dados online no Supabase.
- Implementação de autenticação por usuário ou e-mail e senha.
- Separação das permissões de cliente e atendente.
- Consulta compartilhada entre computadores e atualização automática da lista.
- Importação dos chamados antigos armazenados no navegador.
- Configuração do repositório GitHub e documentação inicial do sistema.
- Validação do salvamento, da consulta compartilhada e das permissões de acesso no banco.

### Política de versionamento

Cada atualização funcional do projeto incrementará a versão de forma sequencial (`0.02`, `0.03`, `0.04` e assim por diante). A versão atual será indicada no início deste README, e cada nova versão terá uma entrada no histórico com a data e as funcionalidades, correções e melhorias implementadas.
