require('dotenv').config();
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const routes = require('./routes');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json());
app.use(morgan('dev'));

// Registra o prefixo /api para as rotas
app.set('etag', false);
app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
}, routes);

app.get('/', (req, res) => {
    res.send('API de Reservas (Supabase) e Google Calendar funcionando!');
});

app.listen(PORT, () => {
    console.log(`🚀 Servidor rodando na porta ${PORT}`);
    console.log(`⚡ Conectado ao Supabase!`);
});