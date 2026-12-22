-- Versão 0.17: cancelamento com motivo obrigatório e preservação do histórico.
begin;

-- Cancelamentos antigos sem motivo continuam consultáveis. A coluna começa nula nos demais chamados.
alter table public.chamados
    add column if not exists motivo_cancelamento text;

-- Protege a regra mesmo em atualizações feitas fora da interface do sistema.
create or replace function public.validar_motivo_cancelamento()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    if tg_op = 'UPDATE' then
        -- Uma conta do aplicativo não modifica um chamado que já está encerrado,
        -- inclusive quando tinha uma tela antiga aberta antes do encerramento.
        if old.status in ('finalizado', 'cancelado') and auth.uid() is not null then
            raise exception 'O chamado já está encerrado e está disponível somente para consulta.';
        end if;

        -- Preserva a falta de motivo nos cancelamentos anteriores a esta versão.
        if old.status = 'cancelado' and new.status = 'cancelado'
           and new.motivo_cancelamento is not distinct from old.motivo_cancelamento then
            return new;
        end if;
    end if;

    if new.status = 'cancelado' then
        -- Remove espaços comuns, Unicode, tabulações e quebras de linha das extremidades antes de validar.
        new.motivo_cancelamento := btrim(new.motivo_cancelamento,
            U&'\0009\000A\000B\000C\000D\0020\0085\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF');
        if coalesce(char_length(new.motivo_cancelamento), 0) not between 1 and 3000 then
            raise exception 'Informe um motivo de cancelamento válido, com até 3000 caracteres.' using errcode = '22023';
        end if;
    else
        -- Somente chamados cancelados possuem motivo de cancelamento.
        new.motivo_cancelamento := null;
    end if;

    return new;
end;
$$;

drop trigger if exists chamados_validar_cancelamento on public.chamados;
create trigger chamados_validar_cancelamento
    before insert or update on public.chamados
    for each row execute function public.validar_motivo_cancelamento();

-- A função grava o status e o motivo na mesma operação. O trigger de encerramento existente grava a data.
create or replace function public.cancelar_chamado(p_chamado_id text, p_motivo text)
returns table (id text, status text, encerrado_em timestamptz, motivo_cancelamento text)
language plpgsql
security definer
set search_path = ''
as $$
declare
    usuario uuid := auth.uid();
begin
    if usuario is null then
        raise exception 'Entre na sua conta para cancelar um chamado.' using errcode = '42501';
    end if;

    -- Exige que o chamado ainda esteja ativo e que a conta tenha permissão de alterar seu status.
    -- A condição faz parte do UPDATE para impedir dois cancelamentos concorrentes.
    return query
    update public.chamados c
    set status = 'cancelado', motivo_cancelamento = p_motivo
    where c.id = p_chamado_id
      and c.status in ('aberto', 'em-andamento', 'aguardando-cliente')
      and exists (
          select 1 from auth.users u
          where u.id = usuario and u.raw_app_meta_data ->> 'perfil' = 'atendente'
      )
    returning c.id, c.status, c.encerrado_em, c.motivo_cancelamento;

    if not found then
        raise exception 'O chamado já foi encerrado ou não está disponível para cancelamento.';
    end if;
end;
$$;

-- A função é acessível somente para contas autenticadas; a tabela não concede UPDATE do motivo.
revoke all on function public.cancelar_chamado(text, text) from public, anon;
grant execute on function public.cancelar_chamado(text, text) to authenticated;

commit;
