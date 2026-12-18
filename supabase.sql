-- Execute no SQL Editor do projeto Supabase.
begin;

create table if not exists public.chamados (
    id text primary key default gen_random_uuid()::text,
    usuario_id uuid not null default auth.uid() references auth.users(id),
    cliente text not null check (char_length(trim(cliente)) between 1 and 120),
    problema text not null check (char_length(trim(problema)) between 1 and 150),
    descricao text not null check (char_length(trim(descricao)) between 1 and 3000),
    prioridade text check (prioridade in ('baixa', 'media', 'alta', 'urgente')),
    prioridade_cliente text check (prioridade_cliente in ('baixa', 'media', 'alta', 'urgente')),
    status text not null default 'aberto' check (status in (
        'aberto', 'em-andamento', 'aguardando-cliente', 'finalizado', 'cancelado'
    )),
    criado_em timestamptz not null default now()
);

create index if not exists chamados_usuario_id_idx on public.chamados (usuario_id);
create index if not exists chamados_criado_em_idx on public.chamados (criado_em desc, id desc);

alter table public.chamados enable row level security;

revoke all on public.chamados from anon, authenticated;
grant select, insert on public.chamados to authenticated;
grant update (prioridade, status) on public.chamados to authenticated;

drop policy if exists chamados_consultar on public.chamados;
create policy chamados_consultar on public.chamados
    for select to authenticated
    using (
        usuario_id = (select auth.uid())
        or (select auth.jwt() -> 'app_metadata' ->> 'perfil') = 'atendente'
    );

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

drop policy if exists chamados_editar on public.chamados;
create policy chamados_editar on public.chamados
    for update to authenticated
    using ((select auth.jwt() -> 'app_metadata' ->> 'perfil') = 'atendente')
    with check ((select auth.jwt() -> 'app_metadata' ->> 'perfil') = 'atendente');

commit;

-- Depois de criar sua conta em Authentication > Users, execute separadamente
-- a instrução abaixo, substituindo o e-mail pelo da sua conta de atendente.
-- update auth.users
-- set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"perfil":"atendente"}'::jsonb
-- where email = 'seu-email@exemplo.com';
