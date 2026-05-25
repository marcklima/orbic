const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');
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
    if (desc.includes('coworking') || desc.includes('openai') || desc.includes('z api') || desc.includes('n8n') || desc.includes('banco de dados') || desc.includes('chip') || desc.includes('celular') || desc.includes('dominio') || desc.includes('hosting') || desc.includes('vps') || desc.includes('horizon')) {
        return 'Custos Fixos (Aluguel, Licenças, etc.)';
    }
    if (desc.includes('abertura me') || desc.includes('contrato') || desc.includes('registro') || desc.includes('marca') || desc.includes('cnpj')) {
        return 'Investimentos da Empresa (Equipamentos, R&D)';
    }
    return 'Outros';
}

const transactionsPath = path.join(__dirname, 'scratch', 'parsed_2025.json');
const rawTransactions = JSON.parse(fs.readFileSync(transactionsPath, 'utf8'));

async function populate() {
    console.log(`🚀 Iniciando alimentação das transações de 2025... Total de transações: ${rawTransactions.length}`);
    console.log(`🔌 Conectando ao Supabase em: ${supabaseUrl}`);

    let countExits = 0;
    let countEntries = 0;
    let countErrors = 0;

    for (const t of rawTransactions) {
        try {
            const isSaida = t.tipo === 'saida';
            const payload = {
                usuario_id: USUARIO_ID,
                tipo: t.tipo,
                categoria: isSaida ? getCategoriaSaida(t.descricao) : 'Aporte de Capital / Investimento de Sócio',
                valor: t.valor,
                descricao: t.descricao,
                data_evento: t.data_evento
            };

            // Verifica duplicidade no banco
            const { data: exist } = await supabase
                .from('financeiro_zents')
                .select('id')
                .eq('usuario_id', USUARIO_ID)
                .eq('tipo', t.tipo)
                .eq('descricao', t.descricao)
                .eq('data_evento', t.data_evento)
                .eq('valor', t.valor)
                .limit(1);

            if (exist && exist.length > 0) {
                console.log(`⚠️ Registro já existente (ignorando duplicado): ${t.descricao} (${t.data_evento}) - R$ ${t.valor}`);
            } else {
                const { error } = await supabase
                    .from('financeiro_zents')
                    .insert([payload]);

                if (error) throw error;
                console.log(`✅ ${isSaida ? 'Saída' : 'Entrada'} cadastrada: ${t.descricao} (${t.data_evento}) - R$ ${t.valor}`);
                if (isSaida) {
                    countExits++;
                } else {
                    countEntries++;
                }
            }
        } catch (err) {
            console.error(`❌ Erro ao cadastrar transação [${t.tipo} | ${t.descricao} | R$ ${t.valor}]:`, err.message);
            countErrors++;
        }
    }

    console.log("\n=================== RESUMO DA ALIMENTAÇÃO 2025 ===================");
    console.log(`📈 Saídas (Custos) Cadastrados: ${countExits}`);
    console.log(`📉 Entradas (Aportes Sócios) Cadastradas: ${countEntries}`);
    console.log(`❌ Falhas/Erros: ${countErrors}`);
    console.log("==================================================================\n");
}

populate();
