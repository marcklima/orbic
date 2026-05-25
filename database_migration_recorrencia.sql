-- =========================================================================
-- BANCO DE DADOS ORBIC SYSTEM - MÓDULO FINANCEIRO - RECORRÊNCIAS
-- EXECUTE ESTE SCRIPT NO PAINEL SQL DO SEU CONSOLE DO SUPABASE
-- =========================================================================

-- 1. CRIAR TABELA DE RECORRÊNCIAS (TEMPLATES DE REPETIÇÃO)
CREATE TABLE IF NOT EXISTS public.financeiro_recorrencias (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    usuario_id UUID REFERENCES public.perfis_usuarios(id) ON DELETE SET NULL,
    tipo VARCHAR(50) NOT NULL CHECK (tipo IN ('entrada', 'saida')),
    categoria VARCHAR(255) NOT NULL,
    valor NUMERIC(12,2) NOT NULL,
    descricao VARCHAR(255) NOT NULL,
    frequencia VARCHAR(50) NOT NULL CHECK (frequencia IN ('semanal', 'mensal', 'anual', 'fixa')),
    data_inicio DATE NOT NULL,
    comprovante_url TEXT,
    ativo BOOLEAN DEFAULT TRUE,
    criado_em TIMESTAMPTZ DEFAULT now()
);

-- Habilitar RLS para segurança
ALTER TABLE public.financeiro_recorrencias ENABLE ROW LEVEL SECURITY;

-- Políticas de RLS de livre acesso (ambiente corporativo simplificado, igual à tabela de categorias)
CREATE POLICY "Leitura pública de recorrencias" 
ON public.financeiro_recorrencias FOR SELECT 
USING (true);

CREATE POLICY "Inserção pública de recorrencias" 
ON public.financeiro_recorrencias FOR INSERT 
WITH CHECK (true);

CREATE POLICY "Modificação pública de recorrencias" 
ON public.financeiro_recorrencias FOR UPDATE 
USING (true);

CREATE POLICY "Exclusão pública de recorrencias" 
ON public.financeiro_recorrencias FOR DELETE 
USING (true);

-- 2. ALTERAR TABELA FINANCEIRO_ZENTS PARA VINCULAR ÀS RECORRÊNCIAS
ALTER TABLE public.financeiro_zents 
ADD COLUMN IF NOT EXISTS recorrente BOOLEAN DEFAULT FALSE;

ALTER TABLE public.financeiro_zents 
ADD COLUMN IF NOT EXISTS recorrencia_id UUID REFERENCES public.financeiro_recorrencias(id) ON DELETE SET NULL;
