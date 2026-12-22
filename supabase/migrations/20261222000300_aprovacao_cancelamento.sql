-- Versão 0.18: cancelamento de chamado ativo somente após aprovação de um gerente.
begin;

-- Mantém o chamado ativo e guarda cada solicitação e decisão em um registro separado.
create table if not exists public.solicitacoes_cancelamento (
    id uuid primary key default gen_random_uuid(),
    chamado_id text not null references public.chamados(id),
    solicitante_id uuid references auth.users(id) on delete set null,
    motivo text not null check (char_length(motivo) between 1 and 3000),
    estado text not null default 'pendente' check (estado in ('pendente', 'aprovada', 'recusada', 'sem_efeito')),
    criado_em timestamptz not null default now(),
    decidido_por uuid references auth.users(id) on delete set null,
    decidido_em timestamptz,
    check ((estado = 'pendente' and decidido_em is null and decidido_por is null)
           or (estado <> 'pendente' and decidido_em is not null))
);

create index if not exists solicitacoes_cancelamento_chamado_idx on public.solicitacoes_cancelamento(chamado_id);
-- Mesmo com dois atendentes solicitando juntos, só pode existir uma aprovação pendente por chamado.
create unique index if not exists solicitacoes_cancelamento_pendente_idx
    on public.solicitacoes_cancelamento(chamado_id) where estado = 'pendente';

alter table public.solicitacoes_cancelamento enable row level security;
revoke all on public.solicitacoes_cancelamento from anon, authenticated;
grant select on public.solicitacoes_cancelamento to authenticated;
drop policy if exists solicitacoes_cancelamento_consultar on public.solicitacoes_cancelamento;
create policy solicitacoes_cancelamento_consultar on public.solicitacoes_cancelamento
    for select to authenticated
    using ((select auth.jwt() -> 'app_metadata' ->> 'perfil') = 'atendente');

-- Invalida a função antiga, que cancelava diretamente sem passar pela aprovação.
revoke all on function public.cancelar_chamado(text, text) from public, anon, authenticated;

-- A API também exige uma aprovação registrada na mesma transação para cancelar um chamado ativo.
create or replace function public.validar_aprovacao_cancelamento()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    if old.status <> 'cancelado' and new.status = 'cancelado' and auth.uid() is not null then
        if not exists (
            select 1 from public.solicitacoes_cancelamento s
            where s.chamado_id = old.id and s.estado = 'aprovada'
              and s.decidido_por = auth.uid() and s.decidido_em = now()
              and s.motivo = new.motivo_cancelamento
        ) then
            raise exception 'O cancelamento precisa ser aprovado por um gerente.' using errcode = '42501';
        end if;
    end if;
    return new;
end;
$$;

drop trigger if exists chamados_validar_aprovacao on public.chamados;
create trigger chamados_validar_aprovacao
    before update of status on public.chamados
    for each row execute function public.validar_aprovacao_cancelamento();

-- Se o atendimento terminar antes da decisão, registra que a solicitação perdeu o efeito.
-- Assim o chamado continua podendo ser finalizado normalmente e não sobra uma aprovação pendente.
create or replace function public.encerrar_solicitacao_cancelamento()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    if old.status not in ('finalizado', 'cancelado') and new.status in ('finalizado', 'cancelado') then
        update public.solicitacoes_cancelamento
        set estado = 'sem_efeito', decidido_por = auth.uid(), decidido_em = now()
        where chamado_id = new.id and estado = 'pendente';
    end if;
    return new;
end;
$$;

drop trigger if exists chamados_encerrar_solicitacao_cancelamento on public.chamados;
create trigger chamados_encerrar_solicitacao_cancelamento
    after update of status on public.chamados
    for each row execute function public.encerrar_solicitacao_cancelamento();

-- O atendente abre uma solicitação. O status e a data de encerramento do chamado permanecem como estavam.
create or replace function public.solicitar_cancelamento(p_chamado_id text, p_motivo text)
returns table (id text, status text, encerrado_em timestamptz, motivo_cancelamento text, solicitacao jsonb)
language plpgsql
security definer
set search_path = ''
as $$
declare
    usuario uuid := auth.uid();
    motivo_limpo text := btrim(p_motivo,
        U&'\0009\000A\000B\000C\000D\0020\0085\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF');
    registro public.chamados%rowtype;
    pedido public.solicitacoes_cancelamento%rowtype;
begin
    if not exists (select 1 from auth.users u where u.id = usuario and u.raw_app_meta_data ->> 'perfil' = 'atendente') then
        raise exception 'Somente atendentes podem solicitar cancelamentos.' using errcode = '42501';
    end if;
    if coalesce(char_length(motivo_limpo), 0) not between 1 and 3000 then
        raise exception 'Informe um motivo de cancelamento válido, com até 3000 caracteres.' using errcode = '22023';
    end if;

    -- Bloqueia este registro durante a operação, sincronizando pedidos, decisões e finalizações concorrentes.
    select c.* into registro from public.chamados c
    where c.id = p_chamado_id and c.status in ('aberto', 'em-andamento', 'aguardando-cliente')
    for update;
    if not found then raise exception 'O chamado já está encerrado ou não está disponível.'; end if;
    if exists (select 1 from public.solicitacoes_cancelamento s where s.chamado_id = p_chamado_id and s.estado = 'pendente') then
        raise exception 'Este chamado já possui uma solicitação aguardando aprovação.';
    end if;

    insert into public.solicitacoes_cancelamento(chamado_id, solicitante_id, motivo)
    values (p_chamado_id, usuario, motivo_limpo) returning * into pedido;
    return query select registro.id, registro.status, registro.encerrado_em, registro.motivo_cancelamento, to_jsonb(pedido);
end;
$$;

-- A decisão usa a permissão de gerente já atribuída a admin e chefe.
create or replace function public.decidir_cancelamento(p_solicitacao_id uuid, p_aprovar boolean)
returns table (id text, status text, encerrado_em timestamptz, motivo_cancelamento text, solicitacao jsonb)
language plpgsql
security definer
set search_path = ''
as $$
declare
    usuario uuid := auth.uid();
    chamado text;
    registro public.chamados%rowtype;
    pedido public.solicitacoes_cancelamento%rowtype;
begin
    if not exists (select 1 from auth.users u where u.id = usuario
        and u.raw_app_meta_data ->> 'perfil' = 'atendente'
        and u.raw_app_meta_data ->> 'gerencia_chamados' = 'true') then
        raise exception 'Somente gerentes podem decidir solicitações de cancelamento.' using errcode = '42501';
    end if;
    if p_aprovar is null then raise exception 'Informe a decisão da solicitação.' using errcode = '22023'; end if;

    select s.chamado_id into chamado from public.solicitacoes_cancelamento s where s.id = p_solicitacao_id;
    -- Adquire o bloqueio na mesma ordem que a função de solicitação: chamado primeiro, pedido depois.
    select c.* into registro from public.chamados c
    where c.id = chamado and c.status in ('aberto', 'em-andamento', 'aguardando-cliente') for update;
    if not found then raise exception 'O chamado já está encerrado ou não está disponível.'; end if;

    update public.solicitacoes_cancelamento s
    set estado = case when p_aprovar then 'aprovada' else 'recusada' end,
        decidido_por = usuario, decidido_em = now()
    where s.id = p_solicitacao_id and s.estado = 'pendente'
    returning s.* into pedido;
    if not found then raise exception 'Esta solicitação já foi decidida ou não está disponível.'; end if;

    if p_aprovar then
        -- Guarda exatamente o motivo solicitado; o trigger existente registra a data do encerramento.
        update public.chamados c set status = 'cancelado', motivo_cancelamento = pedido.motivo
        where c.id = chamado returning c.* into registro;
    end if;
    return query select registro.id, registro.status, registro.encerrado_em, registro.motivo_cancelamento, to_jsonb(pedido);
end;
$$;

-- Apenas contas autenticadas podem chamar as funções, que verificam as permissões de cada operação.
revoke all on function public.solicitar_cancelamento(text, text) from public, anon;
revoke all on function public.decidir_cancelamento(uuid, boolean) from public, anon;
grant execute on function public.solicitar_cancelamento(text, text) to authenticated;
grant execute on function public.decidir_cancelamento(uuid, boolean) to authenticated;

commit;
