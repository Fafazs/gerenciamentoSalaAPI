// middlewares/authMiddleware.js
const supabase = require('../config/database');

const authMiddleware = async (req, res, next) => {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
        return res.status(401).json({ erro: "Token não fornecido. Faça login para acessar esta rota." });
    }

    const parts = authHeader.split(' ');
    if (parts.length !== 2 || parts[0] !== 'Bearer') {
        return res.status(401).json({ erro: "Formato de token inválido. Use: Bearer <token>" });
    }

    const token = parts[1];

    try {
        const { data: { user }, error } = await supabase.auth.getUser(token);

        if (error || !user) {
            return res.status(401).json({ erro: "Token inválido ou expirado." });
        }

        // Busca também na tabela public.users (se existir)
        const { data: userProfile } = await supabase
            .from('users')
            .select('*')
            .eq('id', user.id)
            .maybeSingle();

        req.user = { ...userProfile, id: user.id, email: user.email }
        return next();
    } catch (err) {
        return res.status(500).json({ erro: "Falha na autenticação do token.", detalhe: err.message });
    }
};

module.exports = authMiddleware;