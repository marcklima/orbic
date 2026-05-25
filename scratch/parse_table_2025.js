const fs = require('fs');
const path = require('path');

const htmlPath = path.join(__dirname, 'tabela_2025.html');
const htmlContent = fs.readFileSync(htmlPath, 'utf8');

// Meses correspondentes às colunas (B a K são índices 1 a 10 dos tds de cada tr)
const meses = [
    { nome: 'MARÇO', data: '2025-03-01' },
    { nome: 'ABRIL', data: '2025-04-01' },
    { nome: 'MAIO', data: '2025-05-01' },
    { nome: 'JUNHO', data: '2025-06-01' },
    { nome: 'JULHO', data: '2025-07-01' },
    { nome: 'AGOSTO', data: '2025-08-01' },
    { nome: 'SETEMBRO', data: '2025-09-01' },
    { nome: 'OUTUBRO', data: '2025-10-01' },
    { nome: 'NOVEMBRO', data: '2025-11-01' },
    { nome: 'DEZEMBRO', data: '2025-12-01' }
];

// Regex para encontrar as linhas
const trRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/g;
const tdRegex = /<td[^>]*>([\s\S]*?)<\/td>/g;

let matchTr;
const rows = [];

while ((matchTr = trRegex.exec(htmlContent)) !== null) {
    const trContent = matchTr[1];
    let matchTd;
    const tds = [];
    while ((matchTd = tdRegex.exec(trContent)) !== null) {
        tds.push(matchTd[1].replace(/<[^>]*>/g, '').trim());
    }
    if (tds.length > 0) {
        rows.push(tds);
    }
}

console.log(`Parsed ${rows.length} rows.`);

const transacoes = [];

// Agora, vamos percorrer as linhas e extrair os custos e receitas
let section = ''; // 'custos' ou 'receitas'

for (const row of rows) {
    const name = row[0] ? row[0].toUpperCase() : '';
    if (!name) continue;

    if (name.includes('CUSTOS FIXOS') || name.includes('CUSTOS VARIAVEIS')) {
        section = 'custos';
        continue;
    }
    if (name.includes('RECEITA') && !name.includes('AKILA') && !name.includes('ANDERSON') && !name.includes('FÁBIO') && !name.includes('MARCELO')) {
        section = 'receitas';
        continue;
    }
    if (name.includes('BANCO DE HORAS') || name.includes('TOTAL MENSAL')) {
        section = 'ignore';
        continue;
    }

    if (section === 'custos') {
        // É uma despesa (SAÍDA)
        // Percorre as colunas B até K (índices 1 a 10)
        for (let i = 0; i < meses.length; i++) {
            const valStr = row[i + 1];
            if (valStr && valStr !== '0' && valStr.trim() !== '') {
                const val = parseFloat(valStr.replace(/\./g, '').replace(',', '.'));
                if (!isNaN(val) && val > 0) {
                    transacoes.push({
                        tipo: 'saida',
                        descricao: row[0],
                        valor: val,
                        data_evento: meses[i].data
                    });
                }
            }
        }
    } else if (section === 'receitas') {
        // É um aporte de sócio (ENTRADA)
        for (let i = 0; i < meses.length; i++) {
            const valStr = row[i + 1];
            if (valStr && valStr !== '0' && valStr.trim() !== '') {
                const val = parseFloat(valStr.replace(/\./g, '').replace(',', '.'));
                if (!isNaN(val) && val > 0) {
                    transacoes.push({
                        tipo: 'entrada',
                        descricao: `Receita ${row[0]}`,
                        valor: val,
                        data_evento: meses[i].data
                    });
                }
            }
        }
    }
}

fs.writeFileSync(path.join(__dirname, 'parsed_2025.json'), JSON.stringify(transacoes, null, 2), 'utf8');
console.log(`Successfully generated parsed_2025.json with ${transacoes.length} transactions.`);
