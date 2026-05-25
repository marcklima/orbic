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

// Período: Março de 2025 até Maio de 2026 (15 meses)
const datas = [
    '2025-03-01', '2025-04-01', '2025-05-01', '2025-06-01', '2025-07-01',
    '2025-08-01', '2025-09-01', '2025-10-01', '2025-11-01', '2025-12-01',
    '2026-01-01', '2026-02-01', '2026-03-01', '2026-04-01', '2026-05-01'
];

async function run() {
    console.log("🚀 Iniciando cadastro de Contador e Coworking (Março/2025 até Hoje)...");
    console.log(`🔌 Conectando ao Supabase em: ${supabaseUrl}`);

    let count = 0;
    let countErrors = 0;

    for (const data of datas) {
        try {
            // 1. Contador — R$ 200.00 (Serviços de Terceiros)
            const payloadContador = {
                usuario_id: USUARIO_ID,
                tipo: 'saida',
                categoria: 'Serviços de Terceiros',
                valor: 200.00,
                descricao: 'Contador',
                data_evento: data
            };

            // Verifica duplicado
            const { data: existContador } = await supabase
                .from('financeiro_zents')
                .select('id')
                .eq('usuario_id', USUARIO_ID)
                .eq('tipo', 'saida')
                .eq('descricao', 'Contador')
                .eq('data_evento', data)
                .limit(1);

            if (existContador && existContador.length > 0) {
                console.log(`⚠️ Contador já cadastrado em ${data}`);
            } else {
                const { error: err } = await supabase.from('financeiro_zents').insert([payloadContador]);
                if (err) throw err;
                console.log(`✅ Contador cadastrado com sucesso em ${data} (R$ 200.00)`);
                count++;
            }

            // 2. Coworking — R$ 99.00 (Custos Fixos)
            const payloadCoworking = {
                usuario_id: USUARIO_ID,
                tipo: 'saida',
                categoria: 'Custos Fixos (Aluguel, Licenças, etc.)',
                valor: 99.00,
                descricao: 'Coworking',
                data_evento: data
            };

            // Verifica duplicado
            const { data: existCoworking } = await supabase
                .from('financeiro_zents')
                .select('id')
                .eq('usuario_id', USUARIO_ID)
                .eq('tipo', 'saida')
                .eq('descricao', 'Coworking')
                .eq('data_evento', data)
                .limit(1);

            if (existCoworking && existCoworking.length > 0) {
                console.log(`⚠️ Coworking já cadastrado em ${data}`);
            } else {
                const { error: err } = await supabase.from('financeiro_zents').insert([payloadCoworking]);
                if (err) throw err;
                console.log(`✅ Coworking cadastrado com sucesso em ${data} (R$ 99.00)`);
                count++;
            }

        } catch (e) {
            console.error(`❌ Erro ao processar lançamentos para ${data}:`, e.message);
            countErrors++;
        }
    }

    console.log("\n=================== CONCLUÍDO ===================");
    console.log(`📈 Total de Lançamentos Inseridos: ${count}`);
    console.log(`❌ Falhas/Erros: ${countErrors}`);
    console.log("=================================================\n");
}

run();
