-- auth.users.encrypted_password is the only password column. It may hold a
-- bcrypt hash or be empty (a Google login has no password). Plain text is rejected.
-- The app hashes before it calls the service-role functions. Those functions
-- still hash a plain value, and they store a value that is already bcrypt as-is,
-- so a password is never written twice.

-- Hosted Supabase gives auth.users to supabase_auth_admin, so the migration role
-- cannot add the check there; GoTrue and the functions below still only write bcrypt.
do $$
begin
  if exists (
    select 1 from pg_tables
    where schemaname = 'auth' and tablename = 'users' and tableowner = current_user
  ) then
    alter table auth.users drop constraint if exists users_password_is_bcrypt;
    alter table auth.users
      add constraint users_password_is_bcrypt
      check (
        encrypted_password is null
        or encrypted_password = ''
        or encrypted_password ~ '^\$2[aby]\$[0-9]{2}\$[./A-Za-z0-9]{53}$'
      );
  end if;
end;
$$;

create or replace function app.hash_password(p_password text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_password ~ '^\$2[aby]\$[0-9]{2}\$[./A-Za-z0-9]{53}$' then
    return p_password;
  end if;
  return extensions.crypt(p_password, extensions.gen_salt('bf'));
end;
$$;

revoke all on function app.hash_password(text) from public, anon, authenticated;

create or replace function app.provision_login(
  p_email text,
  p_password text,
  p_user_metadata jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_email text := lower(trim(coalesce(p_email, '')));
  v_hash text;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Enter a valid email' using errcode = '22023';
  end if;
  if p_password ~ '^\$2[aby]\$[0-9]{2}\$[./A-Za-z0-9]{53}$' then
    v_hash := p_password;
  elsif length(coalesce(p_password, '')) < 10
     or p_password !~ '[A-Za-z]'
     or p_password !~ '[0-9]' then
    raise exception 'Password must be at least 10 characters with a letter and a digit'
      using errcode = '22023';
  else
    v_hash := app.hash_password(p_password);
  end if;
  if p_user_metadata is null or jsonb_typeof(p_user_metadata) <> 'object'
     or coalesce(p_user_metadata ->> 'school_id', '') = '' then
    raise exception 'School is required' using errcode = '22023';
  end if;
  if exists (select 1 from auth.users u where lower(u.email) = v_email) then
    raise exception 'That email already has a login' using errcode = '23505';
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change, is_sso_user
  )
  values (
    '00000000-0000-0000-0000-000000000000',
    gen_random_uuid(),
    'authenticated',
    'authenticated',
    v_email,
    v_hash,
    now(),
    '{"provider": "email", "providers": ["email"]}'::jsonb,
    p_user_metadata,
    now(),
    now(),
    '',
    '',
    '',
    '',
    false
  )
  returning id into v_id;

  insert into auth.identities (
    id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
  )
  values (
    gen_random_uuid(),
    v_id,
    v_id::text,
    jsonb_build_object(
      'sub', v_id::text,
      'email', v_email,
      'email_verified', true,
      'phone_verified', false
    ),
    'email',
    now(),
    now(),
    now()
  );

  return v_id;
end;
$$;

create or replace function app.set_login_password(p_user uuid, p_password text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hash text;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_password ~ '^\$2[aby]\$[0-9]{2}\$[./A-Za-z0-9]{53}$' then
    v_hash := p_password;
  elsif length(coalesce(p_password, '')) < 10
     or p_password !~ '[A-Za-z]'
     or p_password !~ '[0-9]' then
    raise exception 'Password must be at least 10 characters with a letter and a digit'
      using errcode = '22023';
  else
    v_hash := app.hash_password(p_password);
  end if;
  if not exists (select 1 from auth.users u where u.id = p_user) then
    raise exception 'Login not found' using errcode = 'P0002';
  end if;
  update auth.users
     set encrypted_password = v_hash,
         updated_at = now()
   where id = p_user;
end;
$$;

notify pgrst, 'reload schema';
