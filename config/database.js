// config/database.js
require('dotenv').config();
const { createClient } = require("@supabase/supabase-js");

const supabaseUrl = process.env.URL_PROJ;
const supabaseKey = process.env.API_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error("❌ Erro: URL_PROJ ou API_KEY não estão definidos no arquivo .env!");
    process.exit(1);
}

// persistSession: false impede que o signInWithPassword sobrescreva a chave service_role!
const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false
    }
});

module.exports = supabase;