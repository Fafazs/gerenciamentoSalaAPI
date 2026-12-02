// controllers/googleController.js
const supabase = require('../config/database');
const {
    gerarAuthUrl,
    trocarCodigoPorTokens,
    buscarUsuarioGoogle
} = require('../services/googleCalendarService');

class GoogleController {
    static async obterAuthUrl(req, res) {
        try {
            const url = gerarAuthUrl(req.user.id);
            return res.json({ sucesso: true, url });
        } catch (erro) {
            return res.status(500).json({ erro: 'Erro ao gerar URL do Google Calendar.', detalhe: erro.message });
        }
    }

    static async callback(req, res) {
        const { code, state: userId, error } = req.query;
        const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';

        if (error) {
            console.error('[Google Callback] Erro retornado pelo Google:', error);
            return res.redirect(`${frontendUrl}/?google=error&reason=${encodeURIComponent(error)}`);
        }

        if (!code || !userId) {
            return res.status(400).send('Parâmetros code ou state ausentes no callback do Google.');
        }

        try {
            const tokens = await trocarCodigoPorTokens(code);
            let usuarioAtual = await buscarUsuarioGoogle(userId);

            // Se existir no Auth mas ainda não tiver linha em public.users, cria automaticamente
            if (!usuarioAtual) {
                const { data: authData, error: authErr } = await supabase.auth.admin.getUserById(userId);
                if (authErr || !authData?.user) {
                    console.error('[Google Callback] Usuário não encontrado nem no Auth:', userId, authErr?.message);
                    return res.redirect(`${frontendUrl}/?google=error&reason=usuario_nao_encontrado`);
                }

                const { data: insertedUser, error: insertErr } = await supabase
                    .from('users')
                    .upsert([{
                        id: authData.user.id,
                        email: authData.user.email,
                        nome: authData.user.user_metadata?.nome || authData.user.email.split('@')[0],
                        role: 'USER',
                        google_calendar_ativo: false
                    }])
                    .select('id, email, google_calendar_ativo, google_access_token, google_refresh_token')
                    .maybeSingle();

                if (insertErr) {
                    console.error('[Google Callback] Falha ao criar linha em public.users:', insertErr);
                    return res.redirect(`${frontendUrl}/?google=error&reason=db_insert`);
                }
                usuarioAtual = insertedUser;
            }

            const updatePayload = {
                google_calendar_ativo: true,
                google_access_token: tokens.access_token || usuarioAtual.google_access_token || null,
                google_token_expiry: tokens.expiry_date ? new Date(tokens.expiry_date).toISOString() : null
            };

            if (tokens.refresh_token) {
                updatePayload.google_refresh_token = tokens.refresh_token;
            }

            const { data: updatedUser, error: updateError } = await supabase
                .from('users')
                .update(updatePayload)
                .eq('id', userId)
                .select('id, google_calendar_ativo')
                .maybeSingle();

            if (updateError) {
                console.error('[Google Callback] Erro ao atualizar public.users:', updateError);
                return res.redirect(`${frontendUrl}/?google=error&reason=db_update`);
            }

            if (!updatedUser) {
                console.error('[Google Callback] Update não retornou linha para userId:', userId);
                return res.redirect(`${frontendUrl}/?google=error&reason=update_vazio`);
            }

            console.log('[Google Callback] Sucesso! google_calendar_ativo:', updatedUser.google_calendar_ativo, 'userId:', updatedUser.id);
            return res.redirect(`${frontendUrl}/?google=connected`);
        } catch (erro) {
            console.error('[Google Callback] Exceção na troca de tokens:', erro.message, erro.response?.data || '');
            return res.redirect(`${frontendUrl}/?google=error&reason=falha_token`);
        }
    }

    static async desconectar(req, res) {
    try {
        const userId = req.user?.id;
        const userEmail = req.user?.email;

        console.log('[Google Desconectar] req.user:', { id: userId, email: userEmail });

        if (!userId && !userEmail) {
            return res.status(400).json({ erro: 'Usuário não identificado no token.' });
        }

        const payloadLimpeza = {
            google_calendar_ativo: false,
            google_access_token: null,
            google_refresh_token: null,
            google_token_expiry: null
        };

        // 1. Tenta atualizar pelo id
        let { data, error } = await supabase
            .from('users')
            .update(payloadLimpeza)
            .eq('id', userId)
            .select('id, email, google_calendar_ativo')
            .maybeSingle();

        if (error) throw error;

        // 2. Fallback por email (case-insensitive)
        if (!data && userEmail) {
            const retry = await supabase
                .from('users')
                .update(payloadLimpeza)
                .ilike('email', userEmail.trim())
                .select('id, email, google_calendar_ativo')
                .maybeSingle();

            if (retry.error) throw retry.error;
            data = retry.data;
        }

        // 3. Se ainda não existir linha em public.users, cria com google_calendar_ativo: false
        if (!data && userId && userEmail) {
            const upserted = await supabase
                .from('users')
                .upsert([{
                    id: userId,
                    email: userEmail.trim(),
                    nome: req.user?.nome || userEmail.split('@')[0],
                    role: req.user?.role || 'USER',
                    ...payloadLimpeza
                }])
                .select('id, email, google_calendar_ativo')
                .maybeSingle();

            if (upserted.error) throw upserted.error;
            data = upserted.data;
        }

        return res.json({
            sucesso: true,
            googleCalendarAtivo: Boolean(data?.google_calendar_ativo),
            mensagem: 'Integração com o Google Calendar desconectada.'
        });
    } catch (erro) {
        console.error('[Google Desconectar] Erro:', erro);
        return res.status(500).json({ erro: 'Erro ao desconectar Google Calendar.', detalhe: erro.message });
    }
}
}

module.exports = GoogleController;