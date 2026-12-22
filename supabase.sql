-- Execute no SQL Editor do projeto Supabase.
-- A transação aplica a estrutura e as permissões do banco em conjunto.
begin;

-- Tabela principal dos chamados, incluindo o responsável pela abertura e a prioridade original.
create table if not exists public.chamados (
    -- O ID em texto também permite conservar identificadores ao importar chamados antigos.
    id text primary key default gen_random_uuid()::text,
    -- Vincula cada chamado ao usuário autenticado que realizou o cadastro.
    usuario_id uuid not null default auth.uid() references auth.users(id),
    cliente text not null check (char_length(trim(cliente)) between 1 and 120),
    problema text not null check (char_length(trim(problema)) between 1 and 150),
    descricao text not null check (char_length(trim(descricao)) between 1 and 3000),
    -- A prioridade atual pode ser alterada pelo atendente e a original fica registrada separadamente.
    prioridade text check (prioridade in ('baixa', 'media', 'alta', 'urgente')),
    prioridade_cliente text check (prioridade_cliente in ('baixa', 'media', 'alta', 'urgente')),
    -- Limita os status aos valores disponíveis no sistema e define Aberto na criação.
    status text not null default 'aberto' check (status in (
        'aberto', 'em-andamento', 'aguardando-cliente', 'finalizado', 'cancelado'
    )),
    criado_em timestamptz not null default now()
);

-- Índices para agilizar a consulta por usuário e a ordenação dos chamados por data.
create index if not exists chamados_usuario_id_idx on public.chamados (usuario_id);
create index if not exists chamados_criado_em_idx on public.chamados (criado_em desc, id desc);

-- RLS aplica o controle de acesso a cada registro diretamente no banco de dados.
alter table public.chamados enable row level security;

-- Restringe as permissões de edição às colunas de prioridade e status para usuários autenticados.
revoke all on public.chamados from anon, authenticated;
grant select, insert on public.chamados to authenticated;
grant update (prioridade, status) on public.chamados to authenticated;

-- Política de consulta: o cliente visualiza seus próprios chamados e o atendente visualiza todos.
drop policy if exists chamados_consultar on public.chamados;
create policy chamados_consultar on public.chamados
    for select to authenticated
    using (
        usuario_id = (select auth.uid())
        or (select auth.jwt() -> 'app_metadata' ->> 'perfil') = 'atendente'
    );

-- Política de abertura: associa o chamado ao usuário atual.
-- Clientes começam com status Aberto e prioridade igual à informada na abertura.
-- Atendentes também podem importar registros históricos com prioridades e status anteriores.
drop policy if exists chamados_criar on public.chamados;
create policy chamados_criar on public.chamados
    for insert to authenticated
    with check (
        usuario_id = (select auth.uid())
        and (
            (select auth.jwt() -> 'app_metadata' ->> 'perfil') = 'atendente'
            or (
                status = 'aberto'
                and prioridade is not null
                and prioridade = prioridade_cliente
            )
        )
    );

-- Política de edição: usa o perfil definido no app_metadata, controlado administrativamente.
drop policy if exists chamados_editar on public.chamados;
create policy chamados_editar on public.chamados
    for update to authenticated
    using ((select auth.jwt() -> 'app_metadata' ->> 'perfil') = 'atendente')
    with check ((select auth.jwt() -> 'app_metadata' ->> 'perfil') = 'atendente');

commit;

-- Após criar a estrutura inicial, execute as migrações em supabase/migrations/.
-- A migração da versão 0.05 adiciona a data de encerramento e seu trigger.
-- A migração da versão 0.07 adiciona o responsável e as funções de atribuição.
-- A migração da versão 0.08 permite editar os detalhes de chamados ativos de forma protegida.
-- A migração da versão 0.17 acrescenta o motivo obrigatório de cancelamento e protege chamados encerrados.
-- A migração da versão 0.18 registra solicitações de cancelamento e exige aprovação de um gerente.

-- Depois de criar sua conta em Authentication > Users, execute separadamente
-- a instrução abaixo, substituindo o e-mail pelo da sua conta de atendente.
-- update auth.users
-- set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"perfil":"atendente"}'::jsonb
-- where email = 'seu-email@exemplo.com';

-- Para autorizar um atendente a transferir chamados, configure a permissão de gerente.
-- update auth.users
-- set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"gerencia_chamados":true}'::jsonb
-- where email = 'seu-email@exemplo.com' and raw_app_meta_data ->> 'perfil' = 'atendente';
