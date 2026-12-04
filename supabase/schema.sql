-- HortaViva Escola • Aluno #24
-- Execute no Supabase > SQL Editor > New query

CREATE TABLE IF NOT EXISTS public.canteiros_horta (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  canteiro_nome TEXT NOT NULL,
  hortalica TEXT NOT NULL,
  fase_cultivo TEXT NOT NULL,
  foto_url TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  criado_em TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.canteiros_horta ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Usuarios autenticados visualizam canteiros_horta" ON public.canteiros_horta;
DROP POLICY IF EXISTS "Usuario insere proprio registro em canteiros_horta" ON public.canteiros_horta;
DROP POLICY IF EXISTS "Usuario atualiza proprio registro em canteiros_horta" ON public.canteiros_horta;
DROP POLICY IF EXISTS "Usuario exclui proprio registro em canteiros_horta" ON public.canteiros_horta;

CREATE POLICY "Usuarios autenticados visualizam canteiros_horta"
  ON public.canteiros_horta FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Usuario insere proprio registro em canteiros_horta"
  ON public.canteiros_horta FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Usuario atualiza proprio registro em canteiros_horta"
  ON public.canteiros_horta FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Usuario exclui proprio registro em canteiros_horta"
  ON public.canteiros_horta FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Bucket público para permitir exibição da foto via URL pública.
INSERT INTO storage.buckets (id, name, public)
VALUES ('horta-evolucao', 'horta-evolucao', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Políticas de Storage: cada usuário só pode enviar/apagar arquivos dentro da própria pasta UUID.
DROP POLICY IF EXISTS "HortaViva upload propria pasta" ON storage.objects;
DROP POLICY IF EXISTS "HortaViva excluir propria pasta" ON storage.objects;
CREATE POLICY "HortaViva upload propria pasta"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'horta-evolucao' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "HortaViva excluir propria pasta"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'horta-evolucao' AND (storage.foldername(name))[1] = auth.uid()::text);
