// controllers/controllerAuth.js
const supabase = require('../config/database');

const montarUserResponse = async (authUser, profileRow = null) => {
    const userId = authUser.id;

    let strikesAtivos = 0;
    try {
        const { count, error: strikeError } = await supabase
            .from('strikes')
            .select('*', { count: 'exact', head: true })
            .eq('userId', userId)
            .eq('status', 'ATIVO');

        if (!strikeError && typeof count === 'number') {
            strikesAtivos = count;
        }
    } catch (_) {
        // Ignora caso a tabela strikes ainda não tenha sido criada
    }

    const email = profileRow?.email || authUser.email;
    const nome = profileRow?.nome || authUser.user_metadata?.nome || email.split('@')[0];
    const role = (profileRow?.role || 'USER').toUpperCase();

    return {
        id: userId,
        email,
        nome,
        role,
        googleCalendarAtivo: Boolean(profileRow?.google_calendar_ativo),
        bloqueadoReservas: Boolean(profileRow?.bloqueado_reservas),
        strikesAtivos
    };
};

const signup = async (req, res) => {
    const { email, password, nome } = req.body;

    if (!email || !password) {
        return res.status(400).json({ erro: "E-mail e senha são obrigatórios." });
    }

    const nomeFinal = (nome && nome.trim()) || email.split('@')[0];
    const roleFinal = (req.body.role || '').toUpperCase() === 'ADMIN' ? 'ADMIN' : 'USER';
    try {
        // Como usamos service_role, admin.createUser já cria com email_confirm: true
        const { data, error } = await supabase.auth.admin.createUser({
            email,
            password,
            email_confirm: true,
            user_metadata: { nome: nomeFinal }
        });

        if (error) return res.status(400).json({ erro: error.message });

        const { data: profileData, error: dbError } = await supabase
            .from('users')
            .upsert(
                [{
                    id: data.user.id,
                    email: data.user.email,
                    nome: nomeFinal,
                    role: roleFinal
                }],
                { onConflict: 'id' }
            )
            .select('*')
            .maybeSingle();

        if (dbError) {
            console.warn("Aviso ao salvar na tabela public.users:", dbError.message);
        }

        const userPayload = await montarUserResponse(data.user, profileData);

        return res.status(201).json({
            sucesso: true,
            message: "Usuário criado com sucesso!",
            user: userPayload
        });
    } catch (error) {
        return res.status(500).json({ erro: error.message });
    }
};

const login = async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ erro: "E-mail e senha são obrigatórios." });
    }

    try {
        const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password
        });

        if (error) return res.status(401).json({ erro: error.message });

        let { data: profileData, error: profileError } = await supabase
            .from('users')
            .select('*')
            .eq('id', data.user.id)
            .maybeSingle();

        if (profileError) {
            console.warn("Aviso ao buscar perfil em public.users:", profileError.message);
        }

        // Se o usuário existe no Auth mas ainda não tem linha em public.users, cria agora
        if (!profileData) {
            const { data: createdProfile, error: upsertError } = await supabase
                .from('users')
                .upsert(
                    [{
                        id: data.user.id,
                        email: data.user.email,
                        nome: data.user.user_metadata?.nome || data.user.email.split('@')[0],
                        role: 'USER'
                    }],
                    { onConflict: 'id' }
                )
                .select('*')
                .maybeSingle();

            if (upsertError) {
                console.warn("Aviso ao criar perfil ausente no login:", upsertError.message);
            } else if (createdProfile) {
                profileData = createdProfile;
            }
        }

        const userPayload = await montarUserResponse(data.user, profileData);

        return res.json({
            sucesso: true,
            message: "Login realizado com sucesso!",
            token: data.session.access_token,
            user: userPayload
        });
    } catch (error) {
        return res.status(500).json({ erro: error.message });
    }
};

const forgotPassword = async (req, res) => {
    const { email } = req.body;

    if (!email || !String(email).trim()) {
        return res.status(400).json({ erro: "Informe o e-mail cadastrado." });
    }

    const emailLimpo = String(email).trim();
    const redirectTo = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/reset-password`;

    try {
        const { error } = await supabase.auth.resetPasswordForEmail(emailLimpo, {
            redirectTo
        });

        if (error) {
            return res.status(400).json({ erro: error.message });
        }

        return res.json({
            sucesso: true,
            message: "Instruções de recuperação enviadas para o seu e-mail."
        });
    } catch (error) {
        return res.status(500).json({ erro: error.message });
    }
};

const me = async (req, res) => {
    try {
        if (!req.user) {
            return res.status(401).json({ erro: "Usuário não autenticado." });
        }

        let { data: profileData } = await supabase
            .from('users')
            .select('*')
            .eq('id', req.user.id)
            .maybeSingle();

        if (!profileData && req.user.id && req.user.email) {
            const { data: createdProfile } = await supabase
                .from('users')
                .upsert(
                    [{
                        id: req.user.id,
                        email: req.user.email,
                        nome: req.user.nome || req.user.user_metadata?.nome || req.user.email.split('@')[0],
                        role: (req.user.role || 'USER').toUpperCase()
                    }],
                    { onConflict: 'id' }
                )
                .select('*')
                .maybeSingle();

            if (createdProfile) {
                profileData = createdProfile;
            }
        }

        const userPayload = await montarUserResponse(req.user, profileData || req.user);

        return res.json({
            sucesso: true,
            user: userPayload
        });
    } catch (error) {
        return res.status(500).json({ erro: error.message });
    }
};

const resetPassword = async (req, res) => {
    const { password, accessToken } = req.body;

    if (!password || String(password).length < 6) {
        return res.status(400).json({ erro: "A nova senha deve ter pelo menos 6 caracteres." });
    }

    if (!accessToken) {
        return res.status(400).json({ erro: "Token de recuperação ausente ou inválido. Solicite um novo link." });
    }

    try {
        const { data: { user }, error: userError } = await supabase.auth.getUser(accessToken);

        if (userError || !user) {
            return res.status(400).json({ erro: "Link de recuperação inválido ou expirado." });
        }

        const { error: updateError } = await supabase.auth.admin.updateUserById(user.id, {
            password: String(password)
        });

        if (updateError) {
            return res.status(400).json({ erro: updateError.message });
        }

        return res.json({
            sucesso: true,
            message: "Senha redefinida com sucesso! Você já pode fazer login."
        });
    } catch (error) {
        return res.status(500).json({ erro: error.message });
    }
};

const updateProfile = async (req, res) => {
    const { nome } = req.body;
    const userId = req.user?.id;

    if (!nome || !String(nome).trim()) {
        return res.status(400).json({ erro: "Informe o nome completo." });
    }

    const nomeLimpo = String(nome).trim();

    try {
        // Atualiza nome na tabela public.users (e-mail e cargo permanecem inalterados)
        const { data: updatedUser, error: dbError } = await supabase
            .from('users')
            .update({ nome: nomeLimpo })
            .eq('id', userId)
            .select('id, nome, email, role')
            .maybeSingle();

        if (dbError) {
            return res.status(400).json({ erro: dbError.message });
        }

        // Sincroniza metadata no Supabase Auth
        await supabase.auth.admin.updateUserById(userId, {
            user_metadata: { nome: nomeLimpo }
        }).catch(() => {});

        return res.json({
            sucesso: true,
            mensagem: "Perfil atualizado com sucesso!",
            user: updatedUser || {
                id: userId,
                nome: nomeLimpo,
                email: req.user?.email,
                role: req.user?.role || 'USER'
            }
        });
    } catch (error) {
        return res.status(500).json({ erro: error.message });
    }
};

const updatePassword = async (req, res) => {
    const { password } = req.body;
    const userId = req.user?.id;

    if (!password || String(password).length < 6) {
        return res.status(400).json({ erro: "A nova senha deve ter pelo menos 6 caracteres." });
    }

    try {
        const { error } = await supabase.auth.admin.updateUserById(userId, {
            password: String(password)
        });

        if (error) {
            return res.status(400).json({ erro: error.message });
        }

        return res.json({
            sucesso: true,
            mensagem: "Senha atualizada com sucesso!"
        });
    } catch (error) {
        return res.status(500).json({ erro: error.message });
    }
};

const removerSeguro = async (label, fn) => {
    try {
        const res = await fn();
        if (res?.error) {
            console.warn(`[deleteAccount] Aviso ao limpar ${label}:`, res.error.message);
        }
    } catch (err) {
        console.warn(`[deleteAccount] Exceção ao limpar ${label}:`, err?.message || err);
    }
};

const deleteAccount = async (req, res) => {
    const userId = req.user?.id;

    if (!userId) {
        return res.status(400).json({ erro: "Usuário não identificado." });
    }

    try {
        console.log('[deleteAccount] Iniciando exclusão do usuário:', userId);

        // 1. Tenta limpar vínculos tanto por userId quanto por user_id caso alguma tabela use snake_case
        await removerSeguro('google_tokens (user_id)', () =>
            supabase.from('google_tokens').delete().eq('user_id', userId)
        );
        await removerSeguro('google_tokens (userId)', () =>
            supabase.from('google_tokens').delete().eq('userId', userId)
        );
        await removerSeguro('strikes (userId)', () =>
            supabase.from('strikes').delete().eq('userId', userId)
        );
        await removerSeguro('strikes (user_id)', () =>
            supabase.from('strikes').delete().eq('user_id', userId)
        );
        await removerSeguro('feedbacks_reservas (userId)', () =>
            supabase.from('feedbacks_reservas').delete().eq('userId', userId)
        );
        await removerSeguro('feedbacks_reservas (user_id)', () =>
            supabase.from('feedbacks_reservas').delete().eq('user_id', userId)
        );
        await removerSeguro('reservas (userId)', () =>
            supabase.from('reservas').delete().eq('userId', userId)
        );
        await removerSeguro('reservas (user_id)', () =>
            supabase.from('reservas').delete().eq('user_id', userId)
        );

        // 2. Remove linha em public.users se existir
        const { error: dbError } = await supabase
            .from('users')
            .delete()
            .eq('id', userId);

        if (dbError) {
            console.error('[deleteAccount] Erro ao deletar em public.users:', dbError);
            return res.status(400).json({ erro: dbError.message || "Erro ao remover perfil." });
        }

        // 3. Remove conta no Supabase Auth
        const { error: authError } = await supabase.auth.admin.deleteUser(userId);
        if (authError) {
            console.error('[deleteAccount] Erro ao deletar no Auth:', authError);
            return res.status(400).json({ erro: authError.message || "Erro ao remover usuário do Auth." });
        }

        console.log('[deleteAccount] Conta removida com sucesso:', userId);
        return res.json({
            sucesso: true,
            mensagem: "Conta excluída permanentemente."
        });
    } catch (error) {
        console.error('[deleteAccount] Erro fatal:', error);
        return res.status(500).json({
            erro: error?.message || "Erro interno ao excluir conta."
        });
    }
};

module.exports = { signup, login, me, forgotPassword, resetPassword, updateProfile, updatePassword, deleteAccount };