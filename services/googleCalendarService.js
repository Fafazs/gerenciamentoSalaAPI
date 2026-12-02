// services/googleCalendarService.js
const { google } = require('googleapis');
const supabase = require('../config/database');

const SCOPES = ['https://www.googleapis.com/auth/calendar.events'];

function createOAuthClient() {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const redirectUri = process.env.GOOGLE_REDIRECT_URI;

    if (!clientId || !clientSecret || !redirectUri) {
        return null;
    }

    return new google.auth.OAuth2(clientId, clientSecret, redirectUri);
}

function gerarAuthUrl(userId) {
    const oauth2Client = createOAuthClient();
    if (!oauth2Client) {
        throw new Error('Variáveis GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET ou GOOGLE_REDIRECT_URI não configuradas.');
    }

    return oauth2Client.generateAuthUrl({
        access_type: 'offline',
        prompt: 'consent',
        scope: SCOPES,
        state: String(userId)
    });
}

async function trocarCodigoPorTokens(code) {
    const oauth2Client = createOAuthClient();
    if (!oauth2Client) {
        throw new Error('Cliente OAuth2 não configurado.');
    }

    const { tokens } = await oauth2Client.getToken(code);
    return tokens;
}

async function buscarUsuarioGoogle(userId) {
    if (!userId) return null;

    const { data, error } = await supabase
        .from('users')
        .select('id, email, google_calendar_ativo, google_access_token, google_refresh_token, google_token_expiry')
        .eq('id', userId)
        .maybeSingle();

    if (error) throw error;
    return data;
}

async function getCalendarClientParaUsuario(userId) {
    const usuario = await buscarUsuarioGoogle(userId);
    if (!usuario || !usuario.google_calendar_ativo || !usuario.google_refresh_token) {
        return null;
    }

    const oauth2Client = createOAuthClient();
    if (!oauth2Client) return null;

    oauth2Client.setCredentials({
        access_token: usuario.google_access_token || undefined,
        refresh_token: usuario.google_refresh_token,
        expiry_date: usuario.google_token_expiry ? new Date(usuario.google_token_expiry).getTime() : undefined
    });

    oauth2Client.on('tokens', async (tokens) => {
        const updatePayload = {};
        if (tokens.access_token) updatePayload.google_access_token = tokens.access_token;
        if (tokens.refresh_token) updatePayload.google_refresh_token = tokens.refresh_token;
        if (tokens.expiry_date) updatePayload.google_token_expiry = new Date(tokens.expiry_date).toISOString();

        if (Object.keys(updatePayload).length > 0) {
            await supabase
                .from('users')
                .update(updatePayload)
                .eq('id', usuario.id);
        }
    });

    return {
        calendar: google.calendar({ version: 'v3', auth: oauth2Client }),
        calendarId: 'primary',
        userId: usuario.id
    };
}

async function registrarEventoSincronizado({
    reservaId,
    userId,
    googleEventId,
    googleCalendarId = 'primary',
    statusSync = 'SINCRONIZADO'
}) {
    const { error } = await supabase
        .from('eventos_sincronizados')
        .upsert([{
            reservaId: Number(reservaId),
            userId,
            google_event_id: googleEventId,
            google_calendar_id: googleCalendarId,
            status_sync: statusSync,
            ultimo_sync_em: new Date().toISOString()
        }], {
            onConflict: 'reservaId,userId'
        });

    if (error) throw error;
}

async function buscarEventoSincronizado(reservaId, userId = null) {
    let query = supabase
        .from('eventos_sincronizados')
        .select('*')
        .eq('reservaId', Number(reservaId));

    if (userId) {
        query = query.eq('userId', userId);
    }

    const { data, error } = await query.maybeSingle();
    if (error) throw error;
    return data;
}

async function atualizarStatusSincronizado(reservaId, userId, statusSync) {
    let query = supabase
        .from('eventos_sincronizados')
        .update({
            status_sync: statusSync,
            ultimo_sync_em: new Date().toISOString()
        })
        .eq('reservaId', Number(reservaId));

    if (userId) {
        query = query.eq('userId', userId);
    }

    const { error } = await query;
    if (error) throw error;
}

module.exports = {
    gerarAuthUrl,
    trocarCodigoPorTokens,
    buscarUsuarioGoogle,
    getCalendarClientParaUsuario,
    registrarEventoSincronizado,
    buscarEventoSincronizado,
    atualizarStatusSincronizado
};