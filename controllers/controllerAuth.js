// controllers/controllerAuth.js
const supabase = require('../config/database');

const signup = async (req, res) => {
    const { email, password, nome } = req.body;

    if (!email || !password) {
        return res.status(400).json({ erro: "E-mail e senha são obrigatórios." });
    }

    try {
        // Como usamos service_role, admin.createUser já cria com email_confirm: true
        // Assim você consegue fazer login imediatamente sem precisar confirmar caixa de e-mail!
        const { data, error } = await supabase.auth.admin.createUser({
            email,
            password,
            email_confirm: true
        });

        if (error) return res.status(400).json({ erro: error.message });

        // Salva também na tabela public.users do Supabase
        const { error: dbError } = await supabase
            .from('users')
            .upsert([{
                id: data.user.id,
                email: data.user.email,
                nome: nome || email.split('@')[0]
            }]);

        if (dbError) {
            console.warn("Aviso ao salvar na tabela public.users:", dbError.message);
        }

        return res.status(201).json({
            sucesso: true,
            message: "Usuário criado com sucesso!",
            user: {
                id: data.user.id,
                email: data.user.email,
                nome: nome || email.split('@')[0]
            }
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

        return res.json({
            sucesso: true,
            message: "Login realizado com sucesso!",
            token: data.session.access_token,
            user: {
                id: data.user.id,
                email: data.user.email
            }
        });

    } catch (error) {
        return res.status(500).json({ erro: error.message });
    }
};

module.exports = { signup, login };