require('dotenv').config();
const express = require('express');
const app = express();
const path = require('path');

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));

const session = require('express-session');
const axios = require('axios');
const { createClient } = require('@supabase/supabase-js');

// Configuração Supabase
const supabaseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://ukpkzjidelestigniyni.supabase.co').trim();
const supabaseKeyRaw = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || 'chave-anonima';
const supabaseKey = supabaseKeyRaw.trim();

// Chave Service Role (Bypass RLS) para operações de backend seguras
const supabaseServiceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || supabaseKey).trim();

console.log("=== DIAGNÓSTICO DE AMBIENTE ===");
console.log("SUPABASE_URL:", supabaseUrl);
console.log("SUPABASE_KEY está configurada?", supabaseKey !== 'chave-anonima' ? "SIM" : "NÃO");
console.log("Tamanho da SUPABASE_KEY:", supabaseKey.length);
console.log("SERVICE_ROLE configurada?", process.env.SUPABASE_SERVICE_ROLE_KEY ? "SIM" : "NÃO");
console.log("Variáveis no ENV:", Object.keys(process.env).filter(k => k.includes('SUPABASE')));
console.log("===============================");

// Cliente Supabase Global (Anon)
const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: {
        flowType: 'pkce',
        autoRefreshToken: false,
        detectSessionInUrl: false,
        persistSession: false
    }
});

// Cliente Supabase Admin (Bypass RLS) para gravação no banco
const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

// Helper para instanciar Supabase e salvar o PKCE Verifier na sessão do Express
const getSupabaseAuth = (req) => createClient(supabaseUrl, supabaseKey, {
    auth: {
        flowType: 'pkce',
        autoRefreshToken: false,
        detectSessionInUrl: false,
        persistSession: true,
        storage: {
            getItem: (key) => req.session[key] || null,
            setItem: (key, value) => { req.session[key] = value; },
            removeItem: (key) => { delete req.session[key]; }
        }
    }
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({
    secret: 'orbic-secret-key',
    resave: false,
    saveUninitialized: true,
    cookie: { secure: false }
}));

// Middleware Global de Autenticação (Popula dados do usuário nas views)
app.use((req, res, next) => {
    res.locals.user = req.session.user || null;
    next();
});

// Middleware de Proteção
const requireAuth = (req, res, next) => {
    if (!req.session.user) {
        return res.redirect('/login');
    }
    next();
};

// Rotas de Autenticação (Google OAuth)
app.get('/auth/login/google', async (req, res) => {
    // Garantir que a URL base seja a mesma pela qual o usuário está acessando (www ou não-www)
    // Isso evita perder o cookie de sessão `connect.sid` no redirecionamento (causa do erro PKCE)
    const protocol = req.headers['x-forwarded-proto'] || req.protocol;
    const siteUrl = `${protocol}://${req.get('host')}`;
    
    const supabaseAuth = getSupabaseAuth(req);
    const { data, error } = await supabaseAuth.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${siteUrl}/auth/callback` }
    });
    
    if (data?.url) {
        // Força a persistência da sessão na memória ANTES de enviar o redirect pro navegador
        req.session.save((err) => {
            if (err) console.error("Erro ao salvar PKCE na sessão:", err);
            res.redirect(data.url);
        });
    } else {
        res.status(500).send("Erro ao inicializar Google Auth.");
    }
});

app.get('/auth/callback', async (req, res) => {
    const { code } = req.query;
    console.log("[Auth Callback] Código recebido:", code ? "Sim" : "Não");

    if (code) {
        const supabaseAuth = getSupabaseAuth(req);
        const { data, error } = await supabaseAuth.auth.exchangeCodeForSession(code);
        
        if (error) {
            console.error("[Auth Callback] Erro no exchange:", error.message);
            return res.status(500).send("Erro de Autenticação Supabase: " + error.message);
        }

        if (data && data.user) {
            const email = data.user.email;
            
            // 1. Tenta buscar o usuário no banco
            const { data: userDb } = await supabase.from('perfis_usuarios').select('*').eq('id', data.user.id).single();
            
            let empresa = 'Cliente';
            let role = 'cliente';
            
            if (userDb && userDb.nivel_acesso) {
                // Se já existe no banco, respeita a permissão do banco
                role = userDb.nivel_acesso;
                empresa = email.includes('@zents') || role === 'admin' || role === 'zents' ? 'Zents' : 'Cliente';
            } else {
                // Se é novo, aplica a regra padrão do e-mail
                if (email === 'suporte.vidanca@gmail.com' || email === 'palavraevidaonline@gmail.com') {
                    role = 'admin'; empresa = 'Zents';
                } else if (email.includes('@zents') || email === 'dev@orbic.com') {
                    role = 'zents'; empresa = 'Zents';
                } else if (email.includes('admin') || email === 'marcklima@orbic.com' || email === 'bainautec@gmail.com') {
                    role = 'admin';
                }
            }

            // O Super Admin nunca perde a coroa
            if (email === 'palavraevidaonline@gmail.com') {
                role = 'admin';
            }
            // Força o Dev Zents a ter a permissão exata
            if (email === 'suporte.vidanca@gmail.com') {
                role = 'suporte_l1';
                empresa = 'Zents';
            }

            // Bloqueio de Acesso
            if (role === 'bloqueado') {
                return res.status(403).send("Seu acesso foi revogado pelo administrador do sistema.");
            }

            // Sincroniza o usuário (tentei omitir o email caso a coluna não exista, 
            // mas é super recomendado criar a coluna 'email' na tabela perfis_usuarios)
            const { error: syncError } = await supabase.from('perfis_usuarios').upsert({
                id: data.user.id,
                email: email,
                nome_completo: data.user.user_metadata.full_name || email.split('@')[0],
                nivel_acesso: role,
                ultima_atividade: new Date()
            }, { onConflict: 'id' });
            
            if (syncError) console.error("Erro ao sincronizar perfil:", syncError.message);

            req.session.user = {
                id: data.user.id,
                email: email,
                nome: data.user.user_metadata.full_name || email.split('@')[0],
                picture: data.user.user_metadata.avatar_url || "",
                empresa: empresa,
                role: role
            };
            
            // Salva a sessão explicitamente antes do redirecionamento
            return req.session.save((err) => {
                if (err) console.error("Erro ao salvar sessão:", err);
                res.redirect('/suporte');
            });
        } else {
            return res.status(400).send("Falha ao obter dados do usuário do Google.");
        }
    } else {
        // Se não houver código, o fluxo foi interrompido
        return res.status(400).send("Nenhum código de autorização foi retornado pelo Google.");
    }
});

app.get('/auth/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/');
});

// ==========================================
// ROTAS DE AUTENTICAÇÃO CUSTOMIZADA (E-MAIL/SENHA)
// ==========================================

app.get('/login', (req, res) => {
    if (req.session.user) {
        return res.redirect('/suporte');
    }
    res.render('login', { query: req.query });
});

app.get('/register', (req, res) => {
    if (req.session.user) {
        return res.redirect('/suporte');
    }
    res.render('register');
});

app.post('/api/auth/register', async (req, res) => {
    try {
        const { nome_completo, email, password } = req.body;
        
        if (!email || !password || !nome_completo) {
            return res.status(400).json({ error: "Todos os campos são obrigatórios." });
        }
        
        if (password.length < 6) {
            return res.status(400).json({ error: "A senha deve conter no mínimo 6 caracteres." });
        }

        // Tenta criar o usuário no Supabase Auth usando o Admin SDK para confirmar automaticamente
        const { data, error } = await supabaseAdmin.auth.admin.createUser({
            email: email,
            password: password,
            email_confirm: true,
            user_metadata: {
                full_name: nome_completo
            }
        });

        if (error) {
            console.error("Erro ao registrar no Supabase Auth:", error.message);
            return res.status(400).json({ error: "Erro ao criar conta: " + error.message });
        }

        if (data && data.user) {
            const user = data.user;
            
            // Determina a permissão padrão com base no e-mail
            let role = 'cliente';
            let empresa = 'Cliente';
            
            if (email === 'suporte.vidanca@gmail.com' || email === 'palavraevidaonline@gmail.com' || email === 'admin@orbic.com.br') {
                role = 'admin'; empresa = 'Zents';
            } else if (email.includes('@zents') || email === 'dev@orbic.com') {
                role = 'zents'; empresa = 'Zents';
            } else if (email.includes('admin') || email === 'marcklima@orbic.com' || email === 'bainautec@gmail.com') {
                role = 'admin';
            }

            // O Super Admin nunca perde a coroa
            if (email === 'palavraevidaonline@gmail.com') {
                role = 'admin';
            }
            // Força o Dev Zents a ter a permissão exata
            if (email === 'suporte.vidanca@gmail.com') {
                role = 'suporte_l1';
                empresa = 'Zents';
            }

            // Salva/upserta o perfil do usuário no banco usando o Admin para contornar RLS
            const { error: syncError } = await supabaseAdmin.from('perfis_usuarios').upsert({
                id: user.id,
                email: email,
                nome_completo: nome_completo,
                nivel_acesso: role,
                ultima_atividade: new Date()
            }, { onConflict: 'id' });

            if (syncError) {
                console.error("Erro ao sincronizar perfil no registro:", syncError.message);
            }

            // Realiza login automático
            req.session.user = {
                id: user.id,
                email: email,
                nome: nome_completo,
                picture: "",
                empresa: empresa,
                role: role
            };

            req.session.save((err) => {
                if (err) {
                    console.error("Erro ao salvar sessão:", err);
                    return res.status(500).json({ error: "Erro ao iniciar sessão automática." });
                }
                res.json({ success: true, redirectUrl: '/suporte' });
            });
        } else {
            res.status(400).json({ error: "Não foi possível criar o usuário no Supabase." });
        }
    } catch (e) {
        console.error("Erro na rota de registro:", e);
        res.status(500).json({ error: "Erro interno no servidor." });
    }
});

app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        
        if (!email || !password) {
            return res.status(400).json({ error: "E-mail e senha são obrigatórios." });
        }

        const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password
        });

        if (error) {
            console.error("Erro no signInWithPassword:", error.message);
            // Mensagem amigável em português
            let msg = "E-mail ou senha inválidos.";
            if (error.message.includes("Email not confirmed")) {
                msg = "Por favor, confirme seu e-mail antes de acessar.";
            } else if (error.message.includes("Invalid login credentials")) {
                msg = "Credenciais incorretas. Verifique seu e-mail e senha.";
            }
            return res.status(400).json({ error: msg });
        }

        if (data && data.user) {
            const user = data.user;
            
            // Busca o perfil no banco de dados
            const { data: userDb, error: dbError } = await supabaseAdmin
                .from('perfis_usuarios')
                .select('*')
                .eq('id', user.id)
                .single();

            let role = 'cliente';
            let empresa = 'Cliente';

            if (userDb) {
                role = userDb.nivel_acesso || 'cliente';
                empresa = email.includes('@zents') || role === 'admin' || role === 'zents' ? 'Zents' : 'Cliente';
            } else {
                // Fallback de permissão por e-mail
                if (email === 'suporte.vidanca@gmail.com' || email === 'palavraevidaonline@gmail.com' || email === 'admin@orbic.com.br') {
                    role = 'admin'; empresa = 'Zents';
                } else if (email.includes('@zents') || email === 'dev@orbic.com') {
                    role = 'zents'; empresa = 'Zents';
                } else if (email.includes('admin') || email === 'marcklima@orbic.com' || email === 'bainautec@gmail.com') {
                    role = 'admin';
                }

                // Cria o perfil faltante
                await supabaseAdmin.from('perfis_usuarios').upsert({
                    id: user.id,
                    email: email,
                    nome_completo: user.user_metadata.full_name || email.split('@')[0],
                    nivel_acesso: role,
                    ultima_atividade: new Date()
                }, { onConflict: 'id' });
            }

            // O Super Admin nunca perde a coroa
            if (email === 'palavraevidaonline@gmail.com') {
                role = 'admin';
            }
            // Força o Dev Zents a ter a permissão exata
            if (email === 'suporte.vidanca@gmail.com') {
                role = 'suporte_l1';
                empresa = 'Zents';
            }

            if (role === 'bloqueado') {
                return res.status(403).json({ error: "Seu acesso foi revogado pelo administrador do sistema." });
            }

            // Atualiza a data de última atividade
            await supabaseAdmin
                .from('perfis_usuarios')
                .update({ ultima_atividade: new Date() })
                .eq('id', user.id);

            req.session.user = {
                id: user.id,
                email: email,
                nome: user.user_metadata.full_name || userDb?.nome_completo || email.split('@')[0],
                picture: user.user_metadata.avatar_url || "",
                empresa: empresa,
                role: role
            };

            req.session.save((err) => {
                if (err) {
                    console.error("Erro ao salvar sessão:", err);
                    return res.status(500).json({ error: "Erro interno ao iniciar sessão." });
                }
                res.json({ success: true, redirectUrl: '/suporte' });
            });
        } else {
            res.status(400).json({ error: "Erro ao carregar dados do usuário." });
        }
    } catch (e) {
        console.error("Erro na rota de login:", e);
        res.status(500).json({ error: "Erro interno no servidor." });
    }
});



app.get('/', (req, res) => {
    // Intercepta o código de autenticação caso o Supabase redirecione para a raiz
    if (req.query.code) {
        return res.redirect(`/auth/callback?code=${req.query.code}`);
    }
    res.render('orbic');
});
app.get('/hubimb', (req, res) => res.render('hubimb'));
app.get('/intellect', (req, res) => res.render('intellect'));
app.get('/videobook', (req, res) => res.render('videobook'));
app.get('/chat', (req, res) => res.render('chat'));

// Aplicar requireAuth nas rotas protegidas
app.use('/upgrade', requireAuth);
app.get('/upgrade', (req, res) => res.render('upgrade/index', { layout: false }));

// Rotas do Novo Módulo ITIL (Upgrade Zents)
app.get('/upgrade/chamados', requireAuth, async (req, res) => {
    try {
        // Busca o histórico de chamados do usuário logado
        const { data: chamados, error } = await supabaseAdmin
            .from('chamados_itil')
            .select('*')
            .eq('usuario_id', req.session.user.id)
            .order('criado_em', { ascending: false });

        if (error) throw error;

        // Ordenação ITIL: Status prioritários > Prioridade (P1-P4) > Data
        if (chamados) {
            chamados.sort((a, b) => {
                const statusImportantes = ['recebido', 'em_andamento', 'pendente_cliente', 'atrasado'];
                const aImportante = statusImportantes.includes(a.status) ? 1 : 0;
                const bImportante = statusImportantes.includes(b.status) ? 1 : 0;
                
                if (aImportante !== bImportante) return bImportante - aImportante;
                if (a.prioridade && b.prioridade && a.prioridade !== b.prioridade) return a.prioridade.localeCompare(b.prioridade);
                return new Date(b.criado_em) - new Date(a.criado_em);
            });
        }

        res.render('upgrade/chamados', { 
            layout: false, 
            user: req.session.user, 
            chamados: chamados || [] 
        });
    } catch (err) {
        console.error("Erro ao carregar histórico de chamados:", err);
        res.render('upgrade/chamados', { layout: false, user: req.session.user, chamados: [] });
    }
});

// Configuração do multer para anexos (simulado para a rota POST)
const multer = require('multer');
const upload = multer({ dest: 'uploads/' });

app.post('/api/chamados', upload.array('anexos', 3), async (req, res) => {
    try {
        if (!req.session.user) {
            return res.status(401).send("Acesso Negado. Faça login.");
        }

        const { tipo, categoria, titulo, descricao, impacto, urgencia } = req.body;
        
        const empresa_destino = (req.session.user.empresa === 'Zents' || req.session.user.role === 'zents') ? 'Zents' : 'Orbic';
        
        // Cálculo da Matriz de Prioridade ITIL no Servidor
        const imp = parseInt(impacto) || 3;
        const urg = parseInt(urgencia) || 3;
        const soma = imp + urg;
        let prioridadeITIL = "P4";
        if (soma === 2) prioridadeITIL = "P1";
        else if (soma === 3 || soma === 4) prioridadeITIL = "P2";
        else if (soma === 5) prioridadeITIL = "P3";

        // Salvando no banco de dados Supabase usando o cliente Admin para contornar o RLS
        const { error: dbError } = await supabaseAdmin.from('chamados_itil').insert({
            usuario_id: req.session.user.id,
            tipo: tipo,
            categoria: categoria,
            titulo: titulo,
            descricao: descricao,
            impacto: imp,
            urgencia: urg,
            prioridade: prioridadeITIL,
            status: 'recebido',
            empresa_destino: empresa_destino
        });

        if (dbError) throw dbError;

        console.log(`[ITIL Zents] Chamado Salvo no BD: ${prioridadeITIL} - ${titulo}`);
        console.log(`[E-MAIL SIMULADO] Disparando e-mail para dev@orbic.com -> Novo chamado ${prioridadeITIL} criado com sucesso.`);

        // Após salvar, redireciona de volta com mensagem de sucesso
        res.redirect('/upgrade/chamados?success=true');
    } catch (error) {
        console.error("Erro ao inserir chamado no BD:", error);
        res.status(500).send("Erro ao registrar chamado no banco de dados.");
    }
});

// ============================================
// PAINEL DE GESTÃO (DEV / ADMIN) E CHAT ITIL
// ============================================

app.get('/upgrade/gestao', requireAuth, async (req, res) => {
    // Admins, Zents e Suporte L1 podem acessar
    if (req.session.user.role !== 'admin' && req.session.user.role !== 'zents' && req.session.user.role !== 'suporte_l1') {
        return res.status(403).send("Acesso Negado. Esta página é exclusiva para a equipe técnica e sócios da Zents.");
    }

    try {
        const { data: chamados, error } = await supabaseAdmin
            .from('chamados_itil')
            .select('*')
            .order('criado_em', { ascending: false });
            
        if (error) {
            console.error("ERRO SUPABASE (Gestao):", error);
            throw error;
        }

        // Busca manual de perfis
        const userIds = [...new Set(chamados.map(c => c.usuario_id))];
        let mapNomes = {};
        if (userIds.length > 0) {
            const { data: perfis } = await supabaseAdmin.from('perfis_usuarios').select('id, nome_completo').in('id', userIds);
            if (perfis) perfis.forEach(p => mapNomes[p.id] = p.nome_completo);
        }

        let chamadosFiltrados = chamados.map(c => {
            c.nome_requerente = mapNomes[c.usuario_id] || 'Usuário';
            return c;
        });

        // O Dev da Zents e usuários Zents só veem Zents
        if (req.session.user.role === 'zents' || req.session.user.role === 'suporte_l1') {
            chamadosFiltrados = chamadosFiltrados.filter(c => c.empresa_destino === 'Zents');
        }

        // Ordenação ITIL: Status prioritários > Prioridade (P1-P4) > Data
        chamadosFiltrados.sort((a, b) => {
            const statusImportantes = ['recebido', 'em_andamento', 'pendente_cliente', 'atrasado'];
            const aImportante = statusImportantes.includes(a.status) ? 1 : 0;
            const bImportante = statusImportantes.includes(b.status) ? 1 : 0;
            
            if (aImportante !== bImportante) return bImportante - aImportante;
            if (a.prioridade && b.prioridade && a.prioridade !== b.prioridade) return a.prioridade.localeCompare(b.prioridade);
            return new Date(b.criado_em) - new Date(a.criado_em);
        });

        res.render('upgrade/gestao', { 
            layout: false, 
            user: req.session.user, 
            chamados: chamadosFiltrados 
        });
    } catch (err) {
        console.error("Erro ao carregar painel de gestão:", err);
        res.status(500).send("Erro ao carregar o painel.");
    }
});

// API: Retornar detalhes de um chamado + interações (Chat)
app.get('/api/chamados/:id', requireAuth, async (req, res) => {
    try {
        const chamadoId = req.params.id;
        
        // Busca chamado
        const { data: chamado, error: erroChamado } = await supabaseAdmin
            .from('chamados_itil')
            .select('*')
            .eq('id', chamadoId)
            .single();
            
        if (erroChamado) {
            console.error("ERRO SUPABASE (API Chamado):", erroChamado);
            throw erroChamado;
        }

        // Verifica permissão (Admin pode ver tudo, Cliente só vê o seu)
        if (req.session.user.role !== 'admin' && chamado.usuario_id !== req.session.user.id) {
            return res.status(403).json({ error: "Acesso negado a este chamado." });
        }

        // Busca Interações
        const { data: interacoes, error: erroInteracoes } = await supabaseAdmin
            .from('chamados_interacoes')
            .select('*')
            .eq('chamado_id', chamadoId)
            .order('criado_em', { ascending: true });

        if (erroInteracoes) {
             console.error("ERRO SUPABASE (API Interacoes):", erroInteracoes);
        }

        // Busca manual de perfis para interações
        if (interacoes && interacoes.length > 0) {
            const intUserIds = [...new Set(interacoes.map(i => i.usuario_id))];
            const { data: intPerfis } = await supabaseAdmin.from('perfis_usuarios').select('id, nome_completo, nivel_acesso').in('id', intUserIds);
            const mapInt = {};
            if (intPerfis) intPerfis.forEach(p => mapInt[p.id] = p);
            
            interacoes.forEach(i => {
                i.nome_autor = mapInt[i.usuario_id]?.nome_completo || 'Usuário';
                i.is_admin = (mapInt[i.usuario_id]?.nivel_acesso === 'admin' || mapInt[i.usuario_id]?.nivel_acesso === 'zents');
            });
        }
        
        // Adiciona o nome do autor principal no chamado
        const { data: autorChamado } = await supabaseAdmin.from('perfis_usuarios').select('nome_completo').eq('id', chamado.usuario_id).single();
        chamado.nome_requerente = autorChamado ? autorChamado.nome_completo : 'Usuário';

        res.json({ chamado, interacoes: interacoes || [] });
    } catch (err) {
        console.error("Erro na API de Chamado:", err);
        res.status(500).json({ error: "Erro interno no servidor." });
    }
});

// API: Atualizar Status do Chamado
app.post('/api/chamados/:id/status', requireAuth, async (req, res) => {
    try {
        if (req.session.user.role !== 'admin' && req.session.user.role !== 'suporte_l1') return res.status(403).json({ error: "Acesso Negado." });
        
        const chamadoId = req.params.id;
        const { status } = req.body;
        
        const { error } = await supabaseAdmin
            .from('chamados_itil')
            .update({ status: status })
            .eq('id', chamadoId);
            
        if (error) throw error;

        // Log de Auditoria
        await supabaseAdmin.from('chamados_interacoes').insert({
            chamado_id: chamadoId,
            usuario_id: req.session.user.id,
            mensagem: `Status alterado para '${status.replace('_', ' ').toUpperCase()}' por ${req.session.user.nome}`,
            tipo: 'sistema' // Marcação para mensagens automáticas
        });
        res.json({ success: true, status });
    } catch (err) {
        res.status(500).json({ error: "Erro ao atualizar status" });
    }
});

// API: Enviar Mensagem no Chat do Chamado
app.post('/api/chamados/:id/interacao', requireAuth, async (req, res) => {
    try {
        const chamadoId = req.params.id;
        const { mensagem } = req.body;
        
        const { error } = await supabaseAdmin
            .from('chamados_interacoes')
            .insert({
                chamado_id: chamadoId,
                usuario_id: req.session.user.id,
                mensagem: mensagem,
                tipo: 'publico'
            });
            
        if (error) throw error;
        
        // Se for admin mandando, e o status era recebido, muda pra 'em_andamento'
        // Se for admin pedindo info, pode mudar para 'pendente_cliente' 
        // Por simplicidade, vamos deixar a atualização de status manual por enquanto
        
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: "Erro ao enviar mensagem" });
    }
});

// API: Deletar Chamado (Super Admin)
app.post('/api/chamados/delete/:id', requireAuth, async (req, res) => {
    try {
        if (req.session.user.role !== 'admin') {
            return res.status(403).json({ error: "Acesso negado." });
        }
        
        const chamadoId = req.params.id;
        
        // Deleta primeiro as interações associadas (evitar erro de chave estrangeira)
        await supabaseAdmin.from('chamados_interacoes').delete().eq('chamado_id', chamadoId);
        
        // Deleta o chamado em si
        const { error } = await supabaseAdmin.from('chamados_itil').delete().eq('id', chamadoId);
        
        if (error) throw error;
        res.json({ success: true });
    } catch (err) {
        console.error("Erro ao deletar chamado:", err);
        res.status(500).json({ error: "Erro ao deletar chamado" });
    }
});

// Novas Rotas para o Sistema de Suporte e Financeiro
app.get('/suporte', requireAuth, (req, res) => {
    res.render('suporte');
});




// Rotas Administrativas
const adminRoutes = require('./routes/admin');
app.use('/admin', requireAuth, adminRoutes);
// Configuração do PG (Preencha as credenciais do seu banco)
const { Pool } = require('pg');
const pool = new Pool({
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    host: process.env.DB_HOST,
    database: process.env.DB_NAME,
    port: process.env.DB_PORT || 5432,
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false
});

// Rota de Chat Integrada ao n8n
app.post('/chat/pergunta', async (req, res) => {
    try {
        const n8nWebhookUrl = process.env.N8N_WEBHOOK_URL;
        
        if (!n8nWebhookUrl) {
            throw new Error("URL do Webhook do n8n não configurada no .env.");
        }

        const { message, id_livro } = req.body;

        // Monta o payload enviando as variáveis
        const payload = {
            message: message,
            id_livro: id_livro || null, // Opcional, o n8n pode usar para filtrar o vector search
            timestamp: new Date()
        };

        console.log(`[Intellect Chat] Enviando pergunta para n8n: "${message}"`);

        // Envio HTTP POST para o n8n com Exponential Backoff
        let maxRetries = 3;
        let attempt = 0;
        let resposta = null;

        while (attempt < maxRetries) {
            try {
                resposta = await axios.post(n8nWebhookUrl, payload);
                break; // Sucesso, sai do loop
            } catch (err) {
                if (err.response && err.response.status === 429) {
                    attempt++;
                    console.warn(`[Intellect Chat] Erro 429. Tentativa ${attempt}/${maxRetries} falhou. Aguardando...`);
                    if (attempt >= maxRetries) throw err;
                    
                    // Delay Exponencial: 1000ms, 2000ms, 4000ms
                    const delay = Math.pow(2, attempt - 1) * 1000;
                    await new Promise(resolve => setTimeout(resolve, delay));
                } else {
                    throw err; // Lança outros erros normalmente
                }
            }
        }

        // Retorna pro front-end RAG a resposta formatada
        // (O n8n deve retornar um JSON com um campo "reply" ou "output")
        res.json({ reply: resposta.data.reply || resposta.data.output || resposta.data }); 
    } catch (error) {
        console.error("[Intellect Chat] Erro RAG n8n:", error.message);
        res.status(500).json({ reply: "Incapaz de acessar o repositório cognitivo no momento. Verifique a conexão com o núcleo n8n/Ollama." });
    }
});

// ==========================================
// PAINEL SUPER ADMIN: GESTÃO DE USUÁRIOS
// ==========================================
const requireSuperAdmin = (req, res, next) => {
    if (!req.session.user || req.session.user.email !== 'palavraevidaonline@gmail.com') {
        return res.status(403).send("Acesso negado. Apenas o Super Administrador pode acessar esta página.");
    }
    next();
};

app.get('/upgrade/admin/usuarios', requireSuperAdmin, async (req, res) => {
    // Busca todos os perfis
    const { data: usuarios, error } = await supabase
        .from('perfis_usuarios')
        .select('*')
        .order('ultima_atividade', { ascending: false });

    res.render('upgrade/admin_users', { 
        usuarios: usuarios || [], 
        erro: error ? error.message : null 
    });
});

app.post('/api/admin/usuarios/:id/role', requireSuperAdmin, async (req, res) => {
    const { role } = req.body;
    const userId = req.params.id;

    // Atualiza a permissão no banco de dados
    const { error } = await supabase
        .from('perfis_usuarios')
        .update({ nivel_acesso: role })
        .eq('id', userId);

    if (error) {
        console.error("Erro ao alterar permissão:", error.message);
        return res.status(500).json({ success: false, error: error.message });
    }
    res.json({ success: true });
});

// ==========================================
// MÓDULO FINANCEIRO (ZENTS) - RECURSOS AVANÇADOS
// ==========================================
const requireZents = (req, res, next) => {
    if (!req.session.user || (req.session.user.role !== 'zents' && req.session.user.role !== 'admin')) {
        return res.status(403).send("Acesso Negado. Módulo restrito aos sócios Zents.");
    }
    next();
};

const fs = require('fs');

// Garante as pastas físicas de uploads/fallbacks
const comprovantesDir = path.join(__dirname, 'public', 'uploads', 'comprovantes');
if (!fs.existsSync(comprovantesDir)) {
    fs.mkdirSync(comprovantesDir, { recursive: true });
}

// Configuração do Multer para Comprovantes do Caixa
const comprovanteStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, comprovantesDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path.extname(file.originalname).toLowerCase();
        cb(null, 'comprovante-' + uniqueSuffix + ext);
    }
});

const uploadComprovante = multer({
    storage: comprovanteStorage,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
    fileFilter: (req, file, cb) => {
        const allowedTypes = /jpeg|jpg|png|pdf/;
        const ext = path.extname(file.originalname).toLowerCase();
        const mime = file.mimetype;
        if (allowedTypes.test(ext) && (allowedTypes.test(mime) || mime === 'application/pdf')) {
            cb(null, true);
        } else {
            cb(new Error('Formato inválido. Apenas JPG, PNG ou PDF são permitidos.'));
        }
    }
});

// Mecanismo de Fallback para Comprovantes (Mapeamento de ID -> URL)
const mappingPath = path.join(__dirname, 'public', 'uploads', 'comprovantes_mapping.json');
const getComprovanteMappings = () => {
    if (!fs.existsSync(mappingPath)) {
        return {};
    }
    try {
        return JSON.parse(fs.readFileSync(mappingPath, 'utf8'));
    } catch (e) {
        return {};
    }
};

const saveComprovanteMapping = (id, url) => {
    const mappings = getComprovanteMappings();
    mappings[id] = url;
    fs.writeFileSync(mappingPath, JSON.stringify(mappings, null, 2));
};

const deleteComprovanteMapping = (id) => {
    const mappings = getComprovanteMappings();
    if (mappings[id]) {
        const filePath = path.join(__dirname, 'public', mappings[id]);
        if (fs.existsSync(filePath)) {
            try { fs.unlinkSync(filePath); } catch (e) { console.error("Erro ao deletar arquivo físico do comprovante:", e.message); }
        }
        delete mappings[id];
        fs.writeFileSync(mappingPath, JSON.stringify(mappings, null, 2));
    }
};

// Mecanismo de Fallback para Categorias
const fallbackCategoriesPath = path.join(__dirname, 'public', 'uploads', 'categorias_fallback.json');
const defaultCategories = [
    { id: 'cat-1', nome: 'Vendas / Faturamento', tipo: 'entrada' },
    { id: 'cat-2', nome: 'Aporte de Capital / Investimento de Sócio', tipo: 'entrada' },
    { id: 'cat-3', nome: 'Outras Receitas', tipo: 'entrada' },
    { id: 'cat-4', nome: 'Custos Fixos (Aluguel, Licenças, etc.)', tipo: 'saida' },
    { id: 'cat-5', nome: 'Custos Variáveis (Insumos, Taxas, etc.)', tipo: 'saida' },
    { id: 'cat-6', nome: 'Investimentos da Empresa (Equipamentos, R&D)', tipo: 'saida' },
    { id: 'cat-7', nome: 'Despesas Mensais', tipo: 'saida' },
    { id: 'cat-8', nome: 'Despesas Semanais', tipo: 'saida' },
    { id: 'cat-9', nome: 'Serviços de Terceiros', tipo: 'saida' },
    { id: 'cat-10', nome: 'Outros', tipo: 'saida' }
];

const getFallbackCategories = () => {
    if (!fs.existsSync(fallbackCategoriesPath)) {
        fs.writeFileSync(fallbackCategoriesPath, JSON.stringify(defaultCategories, null, 2));
        return defaultCategories;
    }
    try {
        return JSON.parse(fs.readFileSync(fallbackCategoriesPath, 'utf8'));
    } catch (e) {
        return defaultCategories;
    }
};

const saveFallbackCategories = (cats) => {
    fs.writeFileSync(fallbackCategoriesPath, JSON.stringify(cats, null, 2));
};

const getActiveCategories = async () => {
    try {
        const { data, error } = await supabaseAdmin
            .from('financeiro_categorias')
            .select('*')
            .order('nome', { ascending: true });
        
        if (error || !data || data.length === 0) {
            throw new Error(error ? error.message : "Sem dados no banco");
        }
        return data;
    } catch (err) {
        return getFallbackCategories();
    }
};

// Mecanismo de Fallback para Recorrências Financeiras
const fallbackRecorrenciasPath = path.join(__dirname, 'public', 'uploads', 'financeiro_recorrencias.json');
const recorrenciasMappingPath = path.join(__dirname, 'public', 'uploads', 'recorrencias_mapping.json');

const getFallbackRecorrencias = () => {
    if (!fs.existsSync(fallbackRecorrenciasPath)) {
        return [];
    }
    try {
        return JSON.parse(fs.readFileSync(fallbackRecorrenciasPath, 'utf8'));
    } catch (e) {
        return [];
    }
};

const saveFallbackRecorrencia = (rec) => {
    const recs = getFallbackRecorrencias();
    const idx = recs.findIndex(r => r.id === rec.id);
    if (idx >= 0) {
        recs[idx] = rec;
    } else {
        recs.push(rec);
    }
    fs.writeFileSync(fallbackRecorrenciasPath, JSON.stringify(recs, null, 2));
};

const getRecorrenciaMappings = () => {
    if (!fs.existsSync(recorrenciasMappingPath)) {
        return {};
    }
    try {
        return JSON.parse(fs.readFileSync(recorrenciasMappingPath, 'utf8'));
    } catch (e) {
        return {};
    }
};

const saveRecorrenciaMapping = (transacaoId, recorrenciaId) => {
    const mappings = getRecorrenciaMappings();
    mappings[transacaoId] = recorrenciaId;
    fs.writeFileSync(recorrenciasMappingPath, JSON.stringify(mappings, null, 2));
};

const getActiveRecorrencias = async () => {
    try {
        const { data, error } = await supabaseAdmin
            .from('financeiro_recorrencias')
            .select('*')
            .eq('ativo', true);
        if (error || !data) {
            throw new Error(error ? error.message : "Sem dados no banco");
        }
        return data;
    } catch (err) {
        return getFallbackRecorrencias().filter(r => r.ativo !== false);
    }
};

// Algoritmo de Replicação Automática de Recorrências
const syncRecurrentTransactions = async (userId) => {
    try {
        const activeRecs = await getActiveRecorrencias();
        if (activeRecs.length === 0) return;

        let transacoes = [];
        try {
            const { data, error } = await supabaseAdmin
                .from('financeiro_zents')
                .select('*');
            if (!error && data) {
                transacoes = data;
            }
        } catch (e) {
            console.error("Erro ao buscar transacoes para sync:", e.message);
        }

        const localMappings = getRecorrenciaMappings();
        const today = new Date();
        const twelveMonthsLater = new Date();
        twelveMonthsLater.setMonth(today.getMonth() + 12);

        for (const rec of activeRecs) {
            const startDate = new Date(rec.data_inicio);
            let occurrenceDate = new Date(startDate);
            
            while (occurrenceDate <= twelveMonthsLater) {
                const dateStr = occurrenceDate.toISOString().split('T')[0];
                
                const exists = transacoes.some(t => {
                    const tDate = new Date(t.data_evento).toISOString().split('T')[0];
                    const matchesRecId = (t.recorrencia_id === rec.id || localMappings[t.id] === rec.id);
                    const matchesFallback = !t.recorrencia_id && !localMappings[t.id] && 
                        t.categoria === rec.categoria && 
                        t.tipo === rec.tipo && 
                        t.descricao === (rec.descricao.includes('[Recorrente]') ? rec.descricao : `${rec.descricao} [Recorrente]`);
                    
                    return tDate === dateStr && (matchesRecId || matchesFallback);
                });

                if (!exists) {
                    const payload = {
                        usuario_id: userId || rec.usuario_id,
                        tipo: rec.tipo,
                        categoria: rec.categoria,
                        valor: Number(rec.valor),
                        descricao: rec.descricao.includes('[Recorrente]') ? rec.descricao : `${rec.descricao} [Recorrente]`,
                        data_evento: dateStr,
                        recorrente: true,
                        recorrencia_id: rec.id
                    };

                    if (rec.comprovante_url) {
                        payload.comprovante_url = rec.comprovante_url;
                    }

                    try {
                        const { data: inserted, error: insError } = await supabaseAdmin
                            .from('financeiro_zents')
                            .insert([payload])
                            .select();

                        if (insError) {
                            if (insError.message && (insError.message.includes('recorrente') || insError.message.includes('recorrencia_id') || insError.code === '42703')) {
                                const cleanPayload = { ...payload };
                                delete cleanPayload.recorrente;
                                delete cleanPayload.recorrencia_id;
                                if (cleanPayload.comprovante_url) {
                                    delete cleanPayload.comprovante_url;
                                }

                                const { data: retryData, error: retryError } = await supabaseAdmin
                                    .from('financeiro_zents')
                                    .insert([cleanPayload])
                                    .select();

                                if (retryError) throw retryError;

                                if (retryData && retryData[0]) {
                                    const newId = retryData[0].id;
                                    saveRecorrenciaMapping(newId, rec.id);
                                    if (rec.comprovante_url) {
                                        saveComprovanteMapping(newId, rec.comprovante_url);
                                    }
                                }
                            } else {
                                throw insError;
                            }
                        } else if (inserted && inserted[0]) {
                            saveRecorrenciaMapping(inserted[0].id, rec.id);
                        }
                    } catch (e) {
                        console.error("Erro ao inserir transação gerada por recorrência:", e.message);
                    }
                }

                if (rec.frequencia === 'semanal') {
                    occurrenceDate.setDate(occurrenceDate.getDate() + 7);
                } else if (rec.frequencia === 'mensal' || rec.frequencia === 'fixa') {
                    occurrenceDate.setMonth(occurrenceDate.getMonth() + 1);
                } else if (rec.frequencia === 'anual') {
                    occurrenceDate.setFullYear(occurrenceDate.getFullYear() + 1);
                } else {
                    break;
                }
            }
        }
    } catch (e) {
        console.error("Erro no sync de recorrencias:", e.message);
    }
};

// ==================== ROTAS PRINCIPAIS FINANCEIRO ====================

// Rota Caixa Geral
app.get('/financeiro', requireZents, async (req, res) => {
    try {
        await syncRecurrentTransactions(req.session.user.id);

        const { data: transacoes, error } = await supabaseAdmin
            .from('financeiro_zents')
            .select('*, perfis_usuarios(nome_completo)')
            .order('data_evento', { ascending: false });

        const mappings = getComprovanteMappings();
        const recMappings = getRecorrenciaMappings();
        const transacoesComComprovante = (transacoes || []).map(t => ({
            ...t,
            comprovante_url: t.comprovante_url || mappings[t.id] || null,
            recorrente: t.recorrente || !!recMappings[t.id] || false,
            recorrencia_id: t.recorrencia_id || recMappings[t.id] || null
        }));

        res.render('upgrade/financeiro', { 
            transacoes: transacoesComComprovante, 
            erro: error ? error.message : null 
        });
    } catch (e) {
        res.render('upgrade/financeiro', { transacoes: [], erro: e.message });
    }
});

// Novo Lançamento Form
app.get('/financeiro/novo', requireZents, async (req, res) => {
    try {
        const categorias = await getActiveCategories();
        res.render('upgrade/financeiro_novo', { categorias });
    } catch (e) {
        res.render('upgrade/financeiro_novo', { categorias: defaultCategories });
    }
});

// Rota Dashboard Financeiro
app.get('/financeiro/dashboard', requireZents, async (req, res) => {
    try {
        await syncRecurrentTransactions(req.session.user.id);

        const { data: transacoes, error } = await supabaseAdmin
            .from('financeiro_zents')
            .select('*, perfis_usuarios(nome_completo)')
            .order('data_evento', { ascending: false });

        if (error) throw error;

        const mappings = getComprovanteMappings();
        const recMappings = getRecorrenciaMappings();
        const transacoesComComprovante = (transacoes || []).map(t => ({
            ...t,
            comprovante_url: t.comprovante_url || mappings[t.id] || null,
            recorrente: t.recorrente || !!recMappings[t.id] || false,
            recorrencia_id: t.recorrencia_id || recMappings[t.id] || null
        }));

        res.render('upgrade/financeiro_dashboard', { 
            transacoes: transacoesComComprovante, 
            erro: null 
        });
    } catch (e) {
        console.error("Erro ao abrir dashboard:", e.message);
        res.render('upgrade/financeiro_dashboard', { 
            transacoes: [], 
            erro: e.message 
        });
    }
});

// Rota POST: Salvar Novo Lançamento
app.post('/api/financeiro', requireZents, uploadComprovante.single('comprovante'), async (req, res) => {
    try {
        const { tipo, categoria, valor, descricao, data_evento, recorrente, frequencia } = req.body;
        let val = valor.replace(/\./g, '').replace(',', '.');
        val = parseFloat(val);

        let finalComprovanteUrl = req.file ? '/uploads/comprovantes/' + req.file.filename : null;

        // Se for um lançamento recorrente, salvamos o template de recorrência
        if (recorrente === 'true') {
            const recPayload = {
                usuario_id: req.session.user.id,
                tipo,
                categoria,
                valor: val,
                descricao,
                frequencia,
                data_inicio: data_evento,
                ativo: true
            };
            if (finalComprovanteUrl) {
                recPayload.comprovante_url = finalComprovanteUrl;
            }

            let generatedRecId = null;
            try {
                const { data: recData, error: recError } = await supabaseAdmin
                    .from('financeiro_recorrencias')
                    .insert([recPayload])
                    .select();
                
                if (recError) throw recError;
                if (recData && recData[0]) {
                    generatedRecId = recData[0].id;
                }
            } catch (dbErr) {
                const newId = 'rec-' + Date.now() + '-' + Math.round(Math.random() * 1e9);
                recPayload.id = newId;
                saveFallbackRecorrencia(recPayload);
                generatedRecId = newId;
            }

            // Roda replicação automática imediatamente
            if (generatedRecId) {
                await syncRecurrentTransactions(req.session.user.id);
            }
            
            return res.redirect('/financeiro?success=true');
        }

        // Lançamento avulso normal
        const payload = {
            usuario_id: req.session.user.id,
            tipo,
            categoria,
            valor: val,
            descricao,
            data_evento
        };

        if (finalComprovanteUrl) {
            payload.comprovante_url = finalComprovanteUrl;
        }

        // Tenta inserir no banco
        const { data: inserted, error } = await supabaseAdmin
            .from('financeiro_zents')
            .insert([payload])
            .select();

        if (error) {
            if (error.message && (error.message.includes('comprovante_url') || error.code === '42703')) {
                delete payload.comprovante_url;
                const { data: retryData, error: retryError } = await supabaseAdmin
                    .from('financeiro_zents')
                    .insert([payload])
                    .select();

                if (retryError) throw retryError;

                if (finalComprovanteUrl && retryData && retryData[0]) {
                    saveComprovanteMapping(retryData[0].id, finalComprovanteUrl);
                }
            } else {
                throw error;
            }
        }
        
        res.redirect('/financeiro?success=true');
    } catch (e) {
        console.error("Erro no financeiro:", e.message);
        res.status(500).send("Erro ao salvar transação: " + e.message);
    }
});

// Rota GET: Formulário de Edição (Correção de Lançamentos)
app.get('/financeiro/editar/:id', requireZents, async (req, res) => {
    try {
        const { id } = req.params;
        const { data: transacao, error } = await supabaseAdmin
            .from('financeiro_zents')
            .select('*')
            .eq('id', id)
            .single();

        if (error || !transacao) {
            return res.status(404).send("Lançamento não encontrado no banco.");
        }

        // Merge comprovante
        const mappings = getComprovanteMappings();
        transacao.comprovante_url = transacao.comprovante_url || mappings[id] || null;

        // Merge recorrência
        const recMappings = getRecorrenciaMappings();
        transacao.recorrente = transacao.recorrente || !!recMappings[id] || false;
        transacao.recorrencia_id = transacao.recorrencia_id || recMappings[id] || null;

        const categorias = await getActiveCategories();
        res.render('upgrade/financeiro_editar', { transacao, categorias });
    } catch (e) {
        res.status(500).send("Erro ao carregar edição: " + e.message);
    }
});

// Rota POST: Salvar Correção de Lançamento
app.post('/api/financeiro/editar/:id', requireZents, uploadComprovante.single('comprovante'), async (req, res) => {
    try {
        const { id } = req.params;
        const { tipo, categoria, valor, descricao, data_evento, recorrencia_opcao, recorrencia_id } = req.body;
        let val = valor.replace(/\./g, '').replace(',', '.');
        val = parseFloat(val);

        // Verifica permissão/autorização (Usamos select('*') para ser resiliente caso a coluna comprovante_url não exista fisicamente)
        const { data: row } = await supabaseAdmin.from('financeiro_zents').select('*').eq('id', id).single();
        if (!row) return res.status(404).send("Lançamento não encontrado.");
        
        if (row.usuario_id !== req.session.user.id && req.session.user.role !== 'admin') {
            return res.status(403).send("Você não tem permissão para editar este registro.");
        }

        let finalComprovanteUrl = req.file ? '/uploads/comprovantes/' + req.file.filename : null;

        // Se o usuário selecionou atualizar esta e as futuras recorrências
        const isRecurrent = recorrencia_id && recorrencia_id !== 'null' && recorrencia_id !== 'undefined';
        if (isRecurrent && recorrencia_opcao === 'futuras') {
            // 1. Atualizar o template da recorrência
            let recUpdated = false;
            const recPayload = {
                tipo,
                categoria,
                valor: val,
                descricao
            };
            if (finalComprovanteUrl) {
                recPayload.comprovante_url = finalComprovanteUrl;
            }

            try {
                const { error: recErr } = await supabaseAdmin
                    .from('financeiro_recorrencias')
                    .update(recPayload)
                    .eq('id', recorrencia_id);
                if (!recErr) recUpdated = true;
            } catch (e) {}

            if (!recUpdated) {
                const recs = getFallbackRecorrencias();
                const rec = recs.find(r => r.id === recorrencia_id);
                if (rec) {
                    rec.tipo = tipo;
                    rec.categoria = categoria;
                    rec.valor = val;
                    rec.descricao = descricao;
                    if (finalComprovanteUrl) {
                        rec.comprovante_url = finalComprovanteUrl;
                    }
                    saveFallbackRecorrencia(rec);
                }
            }

            // 2. Atualizar todos os lançamentos FUTUROS vinculados a esta recorrência (data_evento > hoje)
            const todayStr = new Date().toISOString().split('T')[0];
            try {
                const { data: transacoes, error: fetchErr } = await supabaseAdmin
                    .from('financeiro_zents')
                    .select('*');
                
                if (!fetchErr && transacoes) {
                    const recMappings = getRecorrenciaMappings();
                    const futureTrans = transacoes.filter(t => {
                        const isMatch = (t.recorrencia_id === recorrencia_id || recMappings[t.id] === recorrencia_id);
                        const isFuture = t.data_evento > todayStr;
                        return isMatch && isFuture;
                    });

                    for (const t of futureTrans) {
                        const updatePayload = {
                            tipo,
                            categoria,
                            valor: val,
                            descricao: t.descricao.includes('[Recorrente]') ? t.descricao : `${t.descricao} [Recorrente]`
                        };
                        if (finalComprovanteUrl) {
                            updatePayload.comprovante_url = finalComprovanteUrl;
                        }

                        try {
                            const { error: updErr } = await supabaseAdmin
                                .from('financeiro_zents')
                                .update(updatePayload)
                                .eq('id', t.id);

                            if (updErr) {
                                if (updErr.message && (updErr.message.includes('comprovante_url') || updErr.code === '42703')) {
                                    delete updatePayload.comprovante_url;
                                    await supabaseAdmin
                                        .from('financeiro_zents')
                                        .update(updatePayload)
                                        .eq('id', t.id);
                                    if (finalComprovanteUrl) {
                                        saveComprovanteMapping(t.id, finalComprovanteUrl);
                                    }
                                }
                            }
                        } catch (err) {
                            console.error("Erro ao atualizar transacao futura:", err.message);
                        }
                    }
                }
            } catch (e) {
                console.error("Erro ao carregar transações futuras:", e.message);
            }
        }

        // Lançamento avulso normal ou edição de instância única
        const payload = {
            tipo,
            categoria,
            valor: val,
            descricao,
            data_evento
        };

        const mappings = getComprovanteMappings();
        const oldComprovanteUrl = row.comprovante_url || mappings[id] || null;

        if (finalComprovanteUrl) {
            payload.comprovante_url = finalComprovanteUrl;
            if (oldComprovanteUrl && oldComprovanteUrl.startsWith('/uploads/comprovantes/')) {
                const oldPath = path.join(__dirname, 'public', oldComprovanteUrl);
                if (fs.existsSync(oldPath)) {
                    try { fs.unlinkSync(oldPath); } catch (e) {}
                }
            }
        }

        const { error } = await supabaseAdmin
            .from('financeiro_zents')
            .update(payload)
            .eq('id', id);

        if (error) {
            if (error.message && (error.message.includes('comprovante_url') || error.code === '42703')) {
                delete payload.comprovante_url;
                const { error: retryError } = await supabaseAdmin
                    .from('financeiro_zents')
                    .update(payload)
                    .eq('id', id);

                if (retryError) throw retryError;

                if (finalComprovanteUrl) {
                    saveComprovanteMapping(id, finalComprovanteUrl);
                }
            } else {
                throw error;
            }
        } else {
            if (finalComprovanteUrl && mappings[id]) {
                const map = getComprovanteMappings();
                delete map[id];
                fs.writeFileSync(mappingPath, JSON.stringify(map, null, 2));
            }
        }

        res.redirect('/financeiro?updated=true');
    } catch (e) {
        console.error("Erro ao editar lançamento:", e.message);
        res.status(500).send("Erro ao editar transação: " + e.message);
    }
});

// Rota POST: Cancelar/Deletar Recorrência Inteira e suas Despesas Futuras
app.post('/api/financeiro/recorrencias/delete/:id', requireZents, async (req, res) => {
    try {
        const { id } = req.params;
        
        // 1. Desativar a recorrência (no Supabase ou local)
        let recUpdated = false;
        try {
            const { error } = await supabaseAdmin
                .from('financeiro_recorrencias')
                .update({ ativo: false })
                .eq('id', id);
            if (!error) recUpdated = true;
        } catch (e) {}

        if (!recUpdated) {
            const recs = getFallbackRecorrencias();
            const rec = recs.find(r => r.id === id);
            if (rec) {
                rec.ativo = false;
                saveFallbackRecorrencia(rec);
            }
        }

        // 2. Deletar despesas futuras geradas por esta recorrência (data_evento > hoje)
        const todayStr = new Date().toISOString().split('T')[0];
        try {
            const { data: transacoes, error } = await supabaseAdmin
                .from('financeiro_zents')
                .select('*');
            
            if (!error && transacoes) {
                const recMappings = getRecorrenciaMappings();
                const futureTrans = transacoes.filter(t => {
                    const isMatch = (t.recorrencia_id === id || recMappings[t.id] === id);
                    const isFuture = t.data_evento > todayStr;
                    return isMatch && isFuture;
                });

                for (const t of futureTrans) {
                    await supabaseAdmin.from('financeiro_zents').delete().eq('id', t.id);
                    deleteComprovanteMapping(t.id);
                }
            }
        } catch (e) {
            console.error("Erro ao remover lançamentos futuros ao deletar recorrência:", e.message);
        }

        res.redirect('/financeiro?deleted_recorrencia=true');
    } catch (e) {
        console.error("Erro ao cancelar recorrência:", e.message);
        res.status(500).send("Erro ao cancelar recorrência: " + e.message);
    }
});

// Rota POST: Excluir Lançamento (Com limpeza de comprovantes)
app.post('/api/financeiro/delete/:id', requireZents, async (req, res) => {
    try {
        const { id } = req.params;
        
        // Autorização (Usamos select('*') para ser resiliente caso a coluna comprovante_url não exista fisicamente)
        const { data: row } = await supabaseAdmin.from('financeiro_zents').select('*').eq('id', id).single();
        if (!row) return res.status(404).send("Registro não encontrado.");
        
        if (row.usuario_id !== req.session.user.id && req.session.user.role !== 'admin') {
            return res.status(403).send("Você não tem permissão para excluir este registro.");
        }

        // Deleta arquivos de comprovante físicos vinculados
        const mappings = getComprovanteMappings();
        const compUrl = row.comprovante_url || mappings[id] || null;
        if (compUrl && compUrl.startsWith('/uploads/comprovantes/')) {
            const compPath = path.join(__dirname, 'public', compUrl);
            if (fs.existsSync(compPath)) {
                try { fs.unlinkSync(compPath); } catch (e) {}
            }
        }

        // Limpa mapeamentos locais de fallback
        deleteComprovanteMapping(id);

        const { error } = await supabaseAdmin.from('financeiro_zents').delete().eq('id', id);
        if (error) throw error;
        
        res.redirect('/financeiro?deleted=true');
    } catch (e) {
        console.error("Erro ao deletar financeiro:", e.message);
        res.status(500).send("Erro ao deletar transação: " + e.message);
    }
});

// ==================== CRUD DE CATEGORIAS ====================

// Rota GET: Listagem e Gerenciamento de Categorias
app.get('/financeiro/categorias', requireZents, async (req, res) => {
    try {
        const categorias = await getActiveCategories();
        res.render('upgrade/financeiro_categorias', { categorias, erro: null });
    } catch (e) {
        res.render('upgrade/financeiro_categorias', { categorias: defaultCategories, erro: e.message });
    }
});

// Rota POST: Criar Categoria
app.post('/api/financeiro/categorias', requireZents, async (req, res) => {
    try {
        const { nome, tipo } = req.body;
        const payload = {
            nome: nome.trim(),
            tipo,
            usuario_id: req.session.user.id
        };

        try {
            const { error } = await supabaseAdmin.from('financeiro_categorias').insert([payload]);
            if (error) throw error;
        } catch (dbErr) {
            // Fallback local se a tabela não existir
            const cats = getFallbackCategories();
            const newCat = {
                id: 'cat-local-' + Date.now(),
                nome: payload.nome,
                tipo: payload.tipo,
                usuario_id: payload.usuario_id
            };
            cats.push(newCat);
            saveFallbackCategories(cats);
        }

        res.redirect('/financeiro/categorias?success=true');
    } catch (e) {
        res.status(500).send("Erro ao criar categoria: " + e.message);
    }
});

// Rota POST: Editar Categoria
app.post('/api/financeiro/categorias/editar/:id', requireZents, async (req, res) => {
    try {
        const { id } = req.params;
        const { nome } = req.body;

        try {
            const { error } = await supabaseAdmin.from('financeiro_categorias').update({ nome: nome.trim() }).eq('id', id);
            if (error) throw error;
        } catch (dbErr) {
            // Fallback local
            const cats = getFallbackCategories();
            const cat = cats.find(c => c.id === id);
            if (cat) {
                cat.nome = nome.trim();
                saveFallbackCategories(cats);
            }
        }

        res.redirect('/financeiro/categorias?updated=true');
    } catch (e) {
        res.status(500).send("Erro ao editar categoria: " + e.message);
    }
});

// Rota POST: Deletar Categoria
app.post('/api/financeiro/categorias/delete/:id', requireZents, async (req, res) => {
    try {
        const { id } = req.params;

        try {
            const { error } = await supabaseAdmin.from('financeiro_categorias').delete().eq('id', id);
            if (error) throw error;
        } catch (dbErr) {
            // Fallback local
            let cats = getFallbackCategories();
            cats = cats.filter(c => c.id !== id);
            saveFallbackCategories(cats);
        }

        res.redirect('/financeiro/categorias?deleted=true');
    } catch (e) {
        res.status(500).send("Erro ao deletar categoria: " + e.message);
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
