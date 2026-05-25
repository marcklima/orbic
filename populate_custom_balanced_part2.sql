-- =========================================================================
-- BANCO DE DADOS ORBIC SYSTEM - LANÇAMENTOS ADICIONAIS BALANCEADOS (PARTE II)
-- SÓCIO RESPONSÁVEL: Projeto Adorar (UUID: ed8a42ee-ccf4-4f56-af9c-75562049d83b)
-- INSTRUÇÃO: Copie e cole este código diretamente no SQL Editor do seu Supabase.
-- =========================================================================

INSERT INTO public.financeiro_zents (usuario_id, tipo, categoria, valor, descricao, data_evento)
VALUES
-- ==========================================
-- 1. CRACHAS (Outubro/2026)
-- ==========================================
('ed8a42ee-ccf4-4f56-af9c-75562049d83b', 'saida', 'Outros', 110.00, 'CRACHAS', '2026-10-01'),
('ed8a42ee-ccf4-4f56-af9c-75562049d83b', 'entrada', 'Aporte de Capital / Investimento de Sócio', 110.00, 'CRACHAS', '2026-10-01'),

-- ==========================================
-- 2. CUSTOS DO EVENTO STS (Março/2025)
-- ==========================================
('ed8a42ee-ccf4-4f56-af9c-75562049d83b', 'saida', 'Outros', 180.00, 'CUSTOS DO EVENTO STS (60,00 PRA CADA / ANDERSON, ROSY E AKILA)', '2025-03-01'),
('ed8a42ee-ccf4-4f56-af9c-75562049d83b', 'entrada', 'Aporte de Capital / Investimento de Sócio', 180.00, 'CUSTOS DO EVENTO STS (60,00 PRA CADA / ANDERSON, ROSY E AKILA)', '2025-03-01'),

-- ==========================================
-- 3. CONTRATO SOCIAL RETIRADA (Março/2025)
-- ==========================================
('ed8a42ee-ccf4-4f56-af9c-75562049d83b', 'saida', 'Outros', 250.00, 'CONTRATO SOCIAL RETIRADA (NAT, PEDRO E TAMIRES', '2025-03-01'),
('ed8a42ee-ccf4-4f56-af9c-75562049d83b', 'entrada', 'Aporte de Capital / Investimento de Sócio', 250.00, 'CONTRATO SOCIAL RETIRADA (NAT, PEDRO E TAMIRES', '2025-03-01'),

-- ==========================================
-- 4. DOMINIO www.zents.com.br (Março/2025 e Março/2026)
-- ==========================================
-- Março / 2025
('ed8a42ee-ccf4-4f56-af9c-75562049d83b', 'saida', 'Custos Fixos (Aluguel, Licenças, etc.)', 40.00, 'DOMINIO www.zents.com.br', '2025-03-01'),
('ed8a42ee-ccf4-4f56-af9c-75562049d83b', 'entrada', 'Aporte de Capital / Investimento de Sócio', 40.00, 'DOMINIO www.zents.com.br', '2025-03-01'),

-- Março / 2026
('ed8a42ee-ccf4-4f56-af9c-75562049d83b', 'saida', 'Custos Fixos (Aluguel, Licenças, etc.)', 40.00, 'DOMINIO www.zents.com.br', '2026-03-01'),
('ed8a42ee-ccf4-4f56-af9c-75562049d83b', 'entrada', 'Aporte de Capital / Investimento de Sócio', 40.00, 'DOMINIO www.zents.com.br', '2026-03-01'),

-- ==========================================
-- 5. ADVOGADO (Junho/2025 e Julho/2025)
-- ==========================================
-- Junho / 2025
('ed8a42ee-ccf4-4f56-af9c-75562049d83b', 'saida', 'Serviços de Terceiros', 200.00, 'ADVOGADO', '2025-06-01'),
('ed8a42ee-ccf4-4f56-af9c-75562049d83b', 'entrada', 'Aporte de Capital / Investimento de Sócio', 200.00, 'ADVOGADO', '2025-06-01'),

-- Julho / 2025
('ed8a42ee-ccf4-4f56-af9c-75562049d83b', 'saida', 'Serviços de Terceiros', 200.00, 'ADVOGADO', '2025-07-01'),
('ed8a42ee-ccf4-4f56-af9c-75562049d83b', 'entrada', 'Aporte de Capital / Investimento de Sócio', 200.00, 'ADVOGADO', '2025-07-01'),

-- ==========================================
-- 6. TROCA CNPJ (CNAE) (Julho/2026)
-- ==========================================
('ed8a42ee-ccf4-4f56-af9c-75562049d83b', 'saida', 'Outros', 250.00, 'TROCA CNPJ (CNAE)', '2026-07-01'),
('ed8a42ee-ccf4-4f56-af9c-75562049d83b', 'entrada', 'Aporte de Capital / Investimento de Sócio', 250.00, 'TROCA CNPJ (CNAE)', '2026-07-01'),

-- ==========================================
-- 7. CELULAR ZENTS (Outubro/2025)
-- ==========================================
('ed8a42ee-ccf4-4f56-af9c-75562049d83b', 'saida', 'Custos Fixos (Aluguel, Licenças, etc.)', 89.99, 'CELULAR ZENTS', '2025-10-01'),
('ed8a42ee-ccf4-4f56-af9c-75562049d83b', 'entrada', 'Aporte de Capital / Investimento de Sócio', 89.99, 'CELULAR ZENTS', '2025-10-01')
ON CONFLICT DO NOTHING;
