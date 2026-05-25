const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://ukpkzjidelestigniyni.supabase.co').trim();
const supabaseKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '').trim();

if (!supabaseUrl || !supabaseKey) {
    console.error("❌ Erro: Configurações de conexão com o Supabase ausentes no arquivo .env");
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// UUID do Sócio Responsável: Projeto Adorar
const USUARIO_ID = "ed8a42ee-ccf4-4f56-af9c-75562049d83b";

// Mapeamento Inteligente de Categorias para as Saídas
function getCategoriaSaida(descricao) {
    const desc = descricao.toLowerCase();
    if (desc.includes('contador') || desc.includes('advogado') || desc.includes('rodrigo') || desc.includes('professor') || desc.includes('demege') || desc.includes('ajuda') || desc.includes('desenvolvedor') || desc.includes('dev') || desc.includes('software') || desc.includes('sergio')) {
        return 'Serviços de Terceiros';
    }
    if (desc.includes('coworking') || desc.includes('openai') || desc.includes('z api') || desc.includes('n8n') || desc.includes('banco de dados') || desc.includes('chip') || desc.includes('celular')) {
        return 'Custos Fixos (Aluguel, Licenças, etc.)';
    }
    if (desc.includes('abertura me') || desc.includes('contrato') || desc.includes('registro') || desc.includes('marca') || desc.includes('cnpj')) {
        return 'Investimentos da Empresa (Equipamentos, R&D)';
    }
    return 'Outros';
}

// Lista Bruta de Lançamentos do Usuário (2025 - 2026)
const rawTransactions = [
  // Março 2025
  { tipo: 'saida', descricao: 'Contador', valor: 200.00, data_evento: '2025-03-01' },
  { tipo: 'saida', descricao: 'Coworking', valor: 99.00, data_evento: '2025-03-01' },
  { tipo: 'saida', descricao: 'Abertura ME', valor: 125.00, data_evento: '2025-03-01' },
  { tipo: 'saida', descricao: 'Contrato (Abertura Empresa)', valor: 100.00, data_evento: '2025-03-01' },
  { tipo: 'saida', descricao: 'Registro de Marca', valor: 200.00, data_evento: '2025-03-01' },
  { tipo: 'saida', descricao: 'SEFAZ', valor: 260.00, data_evento: '2025-03-01' },
  { tipo: 'saida', descricao: 'OpenAI', valor: 30.38, data_evento: '2025-03-01' },
  { tipo: 'saida', descricao: 'Chip 85 999248361', valor: 18.89, data_evento: '2025-03-01' },
  { tipo: 'saida', descricao: 'Z API', valor: 99.99, data_evento: '2025-03-01' },
  { tipo: 'saida', descricao: 'N8N', valor: 161.21, data_evento: '2025-03-01' },
  { tipo: 'saida', descricao: 'Ajuda Banco de Dados', valor: 70.00, data_evento: '2025-03-01' },
  { tipo: 'saida', descricao: 'Ajuste Integração N8N Banco - Rodrigo', valor: 1000.00, data_evento: '2025-03-01' },
  { tipo: 'saida', descricao: 'Ajuste Integração N8N Banco - Rodrigo (Lançamento II)', valor: 600.00, data_evento: '2025-03-01' },
  { tipo: 'saida', descricao: 'v0 Integração', valor: 121.56, data_evento: '2025-03-01' },
  { tipo: 'saida', descricao: 'Token', valor: 148.50, data_evento: '2025-03-01' },
  { tipo: 'saida', descricao: 'Custos do Evento STS', valor: 180.00, data_evento: '2025-03-01' },
  { tipo: 'entrada', descricao: 'Receita Akila', valor: 413.15, data_evento: '2025-03-01' },
  { tipo: 'entrada', descricao: 'Receita Anderson', valor: 413.15, data_evento: '2025-03-01' },
  { tipo: 'entrada', descricao: 'Receita Fábio', valor: 413.15, data_evento: '2025-03-01' },
  { tipo: 'entrada', descricao: 'Receita Marcelo', valor: 413.15, data_evento: '2025-03-01' },
  { tipo: 'entrada', descricao: 'Receita Natalia', valor: 413.15, data_evento: '2025-03-01' },
  { tipo: 'entrada', descricao: 'Receita Pedro', valor: 413.15, data_evento: '2025-03-01' },
  { tipo: 'entrada', descricao: 'Receita Rosy', valor: 413.16, data_evento: '2025-03-01' },
  { tipo: 'entrada', descricao: 'Receita Tamires', valor: 413.15, data_evento: '2025-03-01' },

  // Abril 2025
  { tipo: 'saida', descricao: 'Contador', valor: 200.00, data_evento: '2025-04-01' },
  { tipo: 'saida', descricao: 'Coworking', valor: 99.00, data_evento: '2025-04-01' },
  { tipo: 'saida', descricao: 'Abertura ME', valor: 125.00, data_evento: '2025-04-01' },
  { tipo: 'saida', descricao: 'Contrato (Abertura Empresa)', valor: 100.00, data_evento: '2025-04-01' },
  { tipo: 'saida', descricao: 'Registro de Marca', valor: 200.00, data_evento: '2025-04-01' },
  { tipo: 'saida', descricao: 'Elder - Sergipe Desenvolvedor', valor: 2250.00, data_evento: '2025-04-01' },
  { tipo: 'entrada', descricao: 'Receita Akila', valor: 487.42, data_evento: '2025-04-01' },
  { tipo: 'entrada', descricao: 'Receita Anderson', valor: 487.42, data_evento: '2025-04-01' },
  { tipo: 'entrada', descricao: 'Receita Fábio', valor: 487.42, data_evento: '2025-04-01' },
  { tipo: 'entrada', descricao: 'Receita Marcelo', valor: 487.42, data_evento: '2025-04-01' },
  { tipo: 'entrada', descricao: 'Receita Natalia', valor: 487.42, data_evento: '2025-04-01' },
  { tipo: 'entrada', descricao: 'Receita Rosy', valor: 487.42, data_evento: '2025-04-01' },

  // Maio 2025
  { tipo: 'saida', descricao: 'Contador', valor: 200.00, data_evento: '2025-05-01' },
  { tipo: 'saida', descricao: 'Coworking', valor: 99.00, data_evento: '2025-05-01' },
  { tipo: 'saida', descricao: 'Elder - Sergipe Desenvolvedor', valor: 2250.00, data_evento: '2025-05-01' },
  { tipo: 'entrada', descricao: 'Receita Akila', valor: 416.58, data_evento: '2025-05-01' },
  { tipo: 'entrada', descricao: 'Receita Anderson', valor: 416.58, data_evento: '2025-05-01' },
  { tipo: 'entrada', descricao: 'Receita Fábio', valor: 416.58, data_evento: '2025-05-01' },
  { tipo: 'entrada', descricao: 'Receita Marcelo', valor: 416.58, data_evento: '2025-05-01' },
  { tipo: 'entrada', descricao: 'Receita Natalia', valor: 416.58, data_evento: '2025-05-01' },
  { tipo: 'entrada', descricao: 'Receita Rosy', valor: 416.58, data_evento: '2025-05-01' },

  // Junho 2025
  { tipo: 'saida', descricao: 'Contador', valor: 200.00, data_evento: '2025-06-01' },
  { tipo: 'saida', descricao: 'Coworking', valor: 99.00, data_evento: '2025-06-01' },
  { tipo: 'saida', descricao: 'Contrato Social Retirada (Nat, Pedro e Tamires)', valor: 250.00, data_evento: '2025-06-01' },
  { tipo: 'saida', descricao: 'Advogado', valor: 200.00, data_evento: '2025-06-01' },
  { tipo: 'entrada', descricao: 'Receita Akila', valor: 149.80, data_evento: '2025-06-01' },
  { tipo: 'entrada', descricao: 'Receita Anderson', valor: 149.80, data_evento: '2025-06-01' },
  { tipo: 'entrada', descricao: 'Receita Fábio', valor: 149.80, data_evento: '2025-06-01' },
  { tipo: 'entrada', descricao: 'Receita Marcelo', valor: 149.80, data_evento: '2025-06-01' },
  { tipo: 'entrada', descricao: 'Receita Rosy', valor: 149.80, data_evento: '2025-06-01' },

  // Julho 2025
  { tipo: 'saida', descricao: 'Contador', valor: 200.00, data_evento: '2025-07-01' },
  { tipo: 'saida', descricao: 'Coworking', valor: 99.00, data_evento: '2025-07-01' },
  { tipo: 'saida', descricao: 'Banco de Dados', valor: 64.99, data_evento: '2025-07-01' },
  { tipo: 'entrada', descricao: 'Receita Akila', valor: 80.80, data_evento: '2025-07-01' },
  { tipo: 'entrada', descricao: 'Receita Anderson', valor: 80.80, data_evento: '2025-07-01' },
  { tipo: 'entrada', descricao: 'Receita Fábio', valor: 80.80, data_evento: '2025-07-01' },
  { tipo: 'entrada', descricao: 'Receita Marcelo', valor: 398.67, data_evento: '2025-07-01' },
  { tipo: 'entrada', descricao: 'Receita Rosy', valor: 80.80, data_evento: '2025-07-01' },

  // Agosto 2025
  { tipo: 'saida', descricao: 'Contador', valor: 200.00, data_evento: '2025-08-01' },
  { tipo: 'saida', descricao: 'Coworking', valor: 99.00, data_evento: '2025-08-01' },
  { tipo: 'saida', descricao: 'Sergio - Software', valor: 750.00, data_evento: '2025-08-01' },
  { tipo: 'saida', descricao: 'Troca CNPJ (CNAE)', valor: 250.00, data_evento: '2025-08-01' },
  { tipo: 'entrada', descricao: 'Receita Akila', valor: 299.80, data_evento: '2025-08-01' },
  { tipo: 'entrada', descricao: 'Receita Anderson', valor: 299.80, data_evento: '2025-08-01' },
  { tipo: 'entrada', descricao: 'Receita Fábio', valor: 299.80, data_evento: '2025-08-01' },
  { tipo: 'entrada', descricao: 'Receita Marcelo', valor: 388.78, data_evento: '2025-08-01' },
  { tipo: 'entrada', descricao: 'Receita Rosy', valor: 299.80, data_evento: '2025-08-01' },

  // Setembro 2025
  { tipo: 'saida', descricao: 'Contador', valor: 200.00, data_evento: '2025-09-01' },
  { tipo: 'saida', descricao: 'Coworking', valor: 99.00, data_evento: '2025-09-01' },
  { tipo: 'saida', descricao: 'Sergio - Software', valor: 750.00, data_evento: '2025-09-01' },
  { tipo: 'saida', descricao: 'Professor João Pedro', valor: 900.00, data_evento: '2025-09-01' },
  { tipo: 'entrada', descricao: 'Receita Akila', valor: 389.80, data_evento: '2025-09-01' },
  { tipo: 'entrada', descricao: 'Receita Anderson', valor: 389.80, data_evento: '2025-09-01' },
  { tipo: 'entrada', descricao: 'Receita Fábio', valor: 389.80, data_evento: '2025-09-01' },
  { tipo: 'entrada', descricao: 'Receita Marcelo', valor: 445.78, data_evento: '2025-09-01' },
  { tipo: 'entrada', descricao: 'Receita Rosy', valor: 389.80, data_evento: '2025-09-01' },

  // Outubro 2025
  { tipo: 'saida', descricao: 'Contador', valor: 200.00, data_evento: '2025-10-01' },
  { tipo: 'saida', descricao: 'Coworking', valor: 99.00, data_evento: '2025-10-01' },
  { tipo: 'saida', descricao: 'Sergio - Software', valor: 750.00, data_evento: '2025-10-01' },
  { tipo: 'saida', descricao: 'Professor João Pedro', valor: 900.00, data_evento: '2025-10-01' },
  { tipo: 'saida', descricao: 'Crachás', valor: 110.00, data_evento: '2025-10-01' },
  { tipo: 'entrada', descricao: 'Receita Akila', valor: 411.80, data_evento: '2025-10-01' },
  { tipo: 'entrada', descricao: 'Receita Anderson', valor: 411.80, data_evento: '2025-10-01' },
  { tipo: 'entrada', descricao: 'Receita Fábio', valor: 411.80, data_evento: '2025-10-01' },
  { tipo: 'entrada', descricao: 'Receita Marcelo', valor: 501.79, data_evento: '2025-10-01' },
  { tipo: 'entrada', descricao: 'Receita Rosy', valor: 411.80, data_evento: '2025-10-01' },

  // Novembro 2025
  { tipo: 'saida', descricao: 'Contador', valor: 200.00, data_evento: '2025-11-01' },
  { tipo: 'saida', descricao: 'Coworking', valor: 99.00, data_evento: '2025-11-01' },
  { tipo: 'saida', descricao: 'Sergio - Software', valor: 750.00, data_evento: '2025-11-01' },
  { tipo: 'saida', descricao: 'Professor João Pedro', valor: 900.00, data_evento: '2025-11-01' },
  { tipo: 'entrada', descricao: 'Receita Akila', valor: 407.80, data_evento: '2025-11-01' },
  { tipo: 'entrada', descricao: 'Receita Anderson', valor: 407.80, data_evento: '2025-11-01' },
  { tipo: 'entrada', descricao: 'Receita Fábio', valor: 407.80, data_evento: '2025-11-01' },
  { tipo: 'entrada', descricao: 'Receita Marcelo', valor: 407.80, data_evento: '2025-11-01' },
  { tipo: 'entrada', descricao: 'Receita Rosy', valor: 407.80, data_evento: '2025-11-01' },

  // Dezembro 2025
  { tipo: 'saida', descricao: 'Contador', valor: 200.00, data_evento: '2025-12-01' },
  { tipo: 'saida', descricao: 'Coworking', valor: 99.00, data_evento: '2025-12-01' },
  { tipo: 'saida', descricao: 'Sergio - Software', valor: 750.00, data_evento: '2025-12-01' },
  { tipo: 'saida', descricao: 'Professor João Pedro', valor: 900.00, data_evento: '2025-12-01' },
  { tipo: 'saida', descricao: 'Celular Zents', valor: 30.00, data_evento: '2025-12-01' },
  { tipo: 'entrada', descricao: 'Receita Akila', valor: 395.80, data_evento: '2025-12-01' },
  { tipo: 'entrada', descricao: 'Receita Anderson', valor: 395.80, data_evento: '2025-12-01' },
  { tipo: 'entrada', descricao: 'Receita Fábio', valor: 395.80, data_evento: '2025-12-01' },
  { tipo: 'entrada', descricao: 'Receita Marcelo', valor: 395.80, data_evento: '2025-12-01' },
  { tipo: 'entrada', descricao: 'Receita Natalia', valor: 1317.15, data_evento: '2025-12-01' },
  { tipo: 'entrada', descricao: 'Receita Pedro', valor: 413.15, data_evento: '2025-12-01' },
  { tipo: 'entrada', descricao: 'Receita Rosy', valor: 395.80, data_evento: '2025-12-01' },
  { tipo: 'entrada', descricao: 'Receita Tamires', valor: 413.15, data_evento: '2025-12-01' },

  // Janeiro 2026
  { tipo: 'saida', descricao: 'Contador', valor: 200.00, data_evento: '2026-01-01' },
  { tipo: 'saida', descricao: 'Coworking', valor: 99.00, data_evento: '2026-01-01' },
  { tipo: 'saida', descricao: 'Demege Brasil Facilitadora', valor: 64.99, data_evento: '2026-01-01' },
  { tipo: 'saida', descricao: 'Sergio - Software', valor: 750.00, data_evento: '2026-01-01' },
  { tipo: 'saida', descricao: 'Professor João Pedro', valor: 900.00, data_evento: '2026-01-01' },
  { tipo: 'saida', descricao: 'Custos do Evento STS', valor: 180.00, data_evento: '2026-01-01' },
  { tipo: 'entrada', descricao: 'Receita Akila', valor: 438.80, data_evento: '2026-01-01' },
  { tipo: 'entrada', descricao: 'Receita Anderson', valor: 438.80, data_evento: '2026-01-01' },
  { tipo: 'entrada', descricao: 'Receita Fábio', valor: 438.80, data_evento: '2026-01-01' },
  { tipo: 'entrada', descricao: 'Receita Marcelo', valor: 438.80, data_evento: '2026-01-01' },
  { tipo: 'entrada', descricao: 'Receita Rosy', valor: 438.80, data_evento: '2026-01-01' },

  // Fevereiro 2026
  { tipo: 'saida', descricao: 'Contador', valor: 200.00, data_evento: '2026-02-01' },
  { tipo: 'saida', descricao: 'Coworking', valor: 99.00, data_evento: '2026-02-01' },
  { tipo: 'saida', descricao: 'Sergio - Software', valor: 750.00, data_evento: '2026-02-01' },
  { tipo: 'entrada', descricao: 'Receita Akila', valor: 209.80, data_evento: '2026-02-01' },
  { tipo: 'entrada', descricao: 'Receita Anderson', valor: 209.80, data_evento: '2026-02-01' },
  { tipo: 'entrada', descricao: 'Receita Fábio', valor: 209.80, data_evento: '2026-02-01' },
  { tipo: 'entrada', descricao: 'Receita Marcelo', valor: 299.79, data_evento: '2026-02-01' },
  { tipo: 'entrada', descricao: 'Receita Rosy', valor: 209.80, data_evento: '2026-02-01' },

  // Março 2026
  { tipo: 'saida', descricao: 'Contador', valor: 200.00, data_evento: '2026-03-01' },
  { tipo: 'saida', descricao: 'Coworking', valor: 99.00, data_evento: '2026-03-01' },
  { tipo: 'saida', descricao: 'Gráfica - Panfletos', valor: 155.00, data_evento: '2026-03-01' },
  { tipo: 'saida', descricao: 'Sergio - Software', valor: 750.00, data_evento: '2026-03-01' },
  { tipo: 'entrada', descricao: 'Receita Akila', valor: 240.80, data_evento: '2026-03-01' },
  { tipo: 'entrada', descricao: 'Receita Anderson', valor: 240.80, data_evento: '2026-03-01' },
  { tipo: 'entrada', descricao: 'Receita Fábio', valor: 240.80, data_evento: '2026-03-01' },
  { tipo: 'entrada', descricao: 'Receita Marcelo', valor: 240.80, data_evento: '2026-03-01' },
  { tipo: 'entrada', descricao: 'Receita Rosy', valor: 240.80, data_evento: '2026-03-01' },

  // Abril 2026
  { tipo: 'saida', descricao: 'Contador', valor: 200.00, data_evento: '2026-04-01' },
  { tipo: 'saida', descricao: 'Coworking', valor: 99.00, data_evento: '2026-04-01' },
  { tipo: 'saida', descricao: 'Sergio - Software', valor: 750.00, data_evento: '2026-04-01' },
  { tipo: 'saida', descricao: 'Crédito no chip da IA Zents Tim', valor: 20.00, data_evento: '2026-04-01' },
  { tipo: 'entrada', descricao: 'Receita Akila', valor: 209.80, data_evento: '2026-04-01' },
  { tipo: 'entrada', descricao: 'Receita Anderson', valor: 209.80, data_evento: '2026-04-01' },
  { tipo: 'entrada', descricao: 'Receita Fábio', valor: 209.00, data_evento: '2026-04-01' },
  { tipo: 'entrada', descricao: 'Receita Marcelo', valor: 206.80, data_evento: '2026-04-01' },
  { tipo: 'entrada', descricao: 'Receita Rosy', valor: 209.80, data_evento: '2026-04-01' },

  // Maio 2026
  { tipo: 'saida', descricao: 'Contador', valor: 200.00, data_evento: '2026-05-01' },
  { tipo: 'saida', descricao: 'Coworking', valor: 99.00, data_evento: '2026-05-01' },
  { tipo: 'saida', descricao: 'Sergio - Software', valor: 750.00, data_evento: '2026-05-01' },

  // Junho 2026
  { tipo: 'saida', descricao: 'Contador', valor: 200.00, data_evento: '2026-06-01' },
  { tipo: 'saida', descricao: 'Coworking', valor: 99.00, data_evento: '2026-06-01' },

  // Julho 2026
  { tipo: 'saida', descricao: 'Contador', valor: 200.00, data_evento: '2026-07-01' },
  { tipo: 'saida', descricao: 'Coworking', valor: 99.00, data_evento: '2026-07-01' },

  // Agosto 2026
  { tipo: 'saida', descricao: 'Contador', valor: 200.00, data_evento: '2026-08-01' },
  { tipo: 'saida', descricao: 'Coworking', valor: 99.00, data_evento: '2026-08-01' },

  // Setembro 2026
  { tipo: 'saida', descricao: 'Contador', valor: 200.00, data_evento: '2026-09-01' },
  { tipo: 'saida', descricao: 'Coworking', valor: 99.00, data_evento: '2026-09-01' },

  // Outubro 2026
  { tipo: 'saida', descricao: 'Contador', valor: 200.00, data_evento: '2026-10-01' },
  { tipo: 'saida', descricao: 'Coworking', valor: 99.00, data_evento: '2026-10-01' },

  // Novembro 2026
  { tipo: 'saida', descricao: 'Contador', valor: 200.00, data_evento: '2026-11-01' },
  { tipo: 'saida', descricao: 'Coworking', valor: 99.00, data_evento: '2026-11-01' },

  // Dezembro 2026
  { tipo: 'saida', descricao: 'Contador', valor: 200.00, data_evento: '2026-12-01' },
  { tipo: 'saida', descricao: 'Coworking', valor: 99.00, data_evento: '2026-12-01' }
];

async function populate() {
    console.log(`🚀 Iniciando alimentação do banco de dados... Total de transações originais: ${rawTransactions.length}`);
    console.log(`🔌 Conectando ao Supabase em: ${supabaseUrl}`);

    let countExits = 0;
    let countEntries = 0;
    let countBalancedEntries = 0;
    let countErrors = 0;

    // Processa cada transação individualmente
    for (const t of rawTransactions) {
        try {
            // Se for saída, precisamos inserir ela e também uma entrada de aporte correspondente
            if (t.tipo === 'saida') {
                const categoriaSaida = getCategoriaSaida(t.descricao);
                
                // 1. Inserir a SAÍDA
                const payloadSaida = {
                    usuario_id: USUARIO_ID,
                    tipo: 'saida',
                    categoria: categoriaSaida,
                    valor: t.valor,
                    descricao: t.descricao,
                    data_evento: t.data_evento
                };

                // Verifica se já existe
                const { data: existSaida } = await supabase
                    .from('financeiro_zents')
                    .select('id')
                    .eq('usuario_id', USUARIO_ID)
                    .eq('tipo', 'saida')
                    .eq('descricao', t.descricao)
                    .eq('data_evento', t.data_evento)
                    .limit(1);

                if (existSaida && existSaida.length > 0) {
                    console.log(`⚠️ Saída já cadastrada (ignorando duplicada): ${t.descricao} (${t.data_evento}) - R$ ${t.valor}`);
                } else {
                    const { error: errorSaida } = await supabase
                        .from('financeiro_zents')
                        .insert([payloadSaida]);

                    if (errorSaida) throw errorSaida;
                    console.log(`✅ Saída cadastrada com sucesso: ${t.descricao} (${t.data_evento}) - R$ ${t.valor}`);
                    countExits++;
                }

                // 2. Inserir a ENTRADA de Aporte correspondente
                const payloadEntradaAporte = {
                    usuario_id: USUARIO_ID,
                    tipo: 'entrada',
                    categoria: 'Aporte de Capital / Investimento de Sócio',
                    valor: t.valor,
                    descricao: `Aporte - ${t.descricao}`,
                    data_evento: t.data_evento
                };

                // Verifica se já existe o Aporte
                const { data: existAporte } = await supabase
                    .from('financeiro_zents')
                    .select('id')
                    .eq('usuario_id', USUARIO_ID)
                    .eq('tipo', 'entrada')
                    .eq('descricao', `Aporte - ${t.descricao}`)
                    .eq('data_evento', t.data_evento)
                    .limit(1);

                if (existAporte && existAporte.length > 0) {
                    console.log(`⚠️ Aporte correspondente já cadastrado (ignorando duplicado): Aporte - ${t.descricao} (${t.data_evento})`);
                } else {
                    const { error: errorAporte } = await supabase
                        .from('financeiro_zents')
                        .insert([payloadEntradaAporte]);

                    if (errorAporte) throw errorAporte;
                    console.log(`✅ Entrada de Aporte correspondente cadastrada com sucesso: Aporte - ${t.descricao} (${t.data_evento}) - R$ ${t.valor}`);
                    countBalancedEntries++;
                }

            } else if (t.tipo === 'entrada') {
                // É uma ENTRADA explícita (Ex: Receita Akila)
                // Pela regra de Request 9, todas as entradas de valores no financeiro adiciona como: "Aporte de Capital / Investimento de Sócio"
                const payloadEntrada = {
                    usuario_id: USUARIO_ID,
                    tipo: 'entrada',
                    categoria: 'Aporte de Capital / Investimento de Sócio',
                    valor: t.valor,
                    descricao: t.descricao,
                    data_evento: t.data_evento
                };

                // Verifica se já existe
                const { data: existEntrada } = await supabase
                    .from('financeiro_zents')
                    .select('id')
                    .eq('usuario_id', USUARIO_ID)
                    .eq('tipo', 'entrada')
                    .eq('descricao', t.descricao)
                    .eq('data_evento', t.data_evento)
                    .limit(1);

                if (existEntrada && existEntrada.length > 0) {
                    console.log(`⚠️ Entrada explícita já cadastrada (ignorando duplicada): ${t.descricao} (${t.data_evento}) - R$ ${t.valor}`);
                } else {
                    const { error: errorEntrada } = await supabase
                        .from('financeiro_zents')
                        .insert([payloadEntrada]);

                    if (errorEntrada) throw errorEntrada;
                    console.log(`✅ Entrada explícita cadastrada com sucesso: ${t.descricao} (${t.data_evento}) - R$ ${t.valor}`);
                    countEntries++;
                }
            }
        } catch (err) {
            console.error(`❌ Erro ao cadastrar transação [${t.tipo} | ${t.descricao} | R$ ${t.valor}]:`, err.message);
            countErrors++;
        }
    }

    console.log("\n=================== RESUMO DA ALIMENTAÇÃO ===================");
    console.log(`📈 Saídas Cadastradas: ${countExits}`);
    console.log(`📉 Entradas Explícitas Cadastradas: ${countEntries}`);
    console.log(`🔄 Entradas de Aporte (Balanceamento): ${countBalancedEntries}`);
    console.log(`❌ Falhas/Erros: ${countErrors}`);
    console.log("=============================================================\n");
}

populate();
