-- =========================================================================
-- BANCO DE DADOS ORBIC SYSTEM - MÓDULO FINANCEIRO (ZENTS)
-- EXECUTE ESTE SCRIPT NO PAINEL SQL DO SEU CONSOLE DO SUPABASE
-- =========================================================================

-- 1. ADICIONAR COLUNA PARA COMPROVANTES
-- Permite armazenar a URL do comprovante enviado (imagem ou PDF)
ALTER TABLE public.financeiro_zents 
ADD COLUMN IF NOT EXISTS comprovante_url TEXT;

-- 2. CRIAR TABELA DE CATEGORIAS PERSONALIZADAS
-- Permite que os usuários cadastrem, editem e excluam categorias dinâmicas
CREATE TABLE IF NOT EXISTS public.financeiro_categorias (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    nome VARCHAR(255) NOT NULL,
    tipo VARCHAR(50) NOT NULL CHECK (tipo IN ('entrada', 'saida')),
    usuario_id UUID REFERENCES public.perfis_usuarios(id) ON DELETE SET NULL,
    criado_em TIMESTAMPTZ DEFAULT now()
);

-- Habilitar leitura geral e escrita de categorias para simplificar controle em ambiente corporativo
ALTER TABLE public.financeiro_categorias ENABLE ROW LEVEL SECURITY;

-- Políticas de RLS para financeiro_categorias (caso utilize anon key com RLS ativa)
CREATE POLICY "Leitura pública de categorias" 
ON public.financeiro_categorias FOR SELECT 
USING (true);

CREATE POLICY "Inserção pública de categorias" 
ON public.financeiro_categorias FOR INSERT 
WITH CHECK (true);

CREATE POLICY "Modificação pública de categorias" 
ON public.financeiro_categorias FOR UPDATE 
USING (true);

CREATE POLICY "Exclusão pública de categorias" 
ON public.financeiro_categorias FOR DELETE 
USING (true);

-- 3. INSERIR CATEGORIAS PADRÃO DE ENTRADAS
INSERT INTO public.financeiro_categorias (nome, tipo)
VALUES 
('Vendas / Faturamento', 'entrada'),
('Aporte de Capital / Investimento de Sócio', 'entrada'),
('Outras Receitas', 'entrada')
ON CONFLICT DO NOTHING;

-- 4. INSERIR CATEGORIAS PADRÃO DE SAÍDAS
INSERT INTO public.financeiro_categorias (nome, tipo)
VALUES 
('Custos Fixos (Aluguel, Licenças, etc.)', 'saida'),
('Custos Variáveis (Insumos, Taxas, etc.)', 'saida'),
('Investimentos da Empresa (Equipamentos, R&D)', 'saida'),
('Despesas Mensais', 'saida'),
('Despesas Semanais', 'saida'),
('Serviços de Terceiros', 'saida'),
('Outros', 'saida')
ON CONFLICT DO NOTHING;
