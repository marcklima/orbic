const fs = require('fs');
const path = require('path');

const USUARIO_ID = "ed8a42ee-ccf4-4f56-af9c-75562049d83b";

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

let sql = `-- =========================================================================\n`;
sql += `-- BANCO DE DADOS ORBIC SYSTEM - POPULAR MÓDULO FINANCEIRO (APENAS 2025)\n`;
sql += `-- SÓCIO RESPONSÁVEL: Projeto Adorar (UUID: ${USUARIO_ID})\n`;
sql += `-- =========================================================================\n\n`;

sql += `INSERT INTO public.financeiro_zents (usuario_id, tipo, categoria, valor, descricao, data_evento)\nVALUES\n`;

const valuesArr = [];

for (const t of rawTransactions) {
    const isSaida = t.tipo === 'saida';
    const cat = isSaida ? getCategoriaSaida(t.descricao) : 'Aporte de Capital / Investimento de Sócio';
    valuesArr.push(`('${USUARIO_ID}', '${t.tipo}', '${cat}', ${t.valor.toFixed(2)}, '${t.descricao}', '${t.data_evento}')`);
}

sql += valuesArr.join(',\n') + '\nON CONFLICT DO NOTHING;\n';

fs.writeFileSync('populate_db_2025.sql', sql, 'utf8');
console.log('✅ Arquivo populate_db_2025.sql gerado com sucesso!');
