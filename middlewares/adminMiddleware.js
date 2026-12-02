// middlewares/adminMiddleware.js
const adminMiddleware = (req, res, next) => {
    if (!req.user || req.user.role !== 'ADMIN') {
        return res.status(403).json({
            erro: "Acesso negado. Apenas administradores podem executar esta ação."
        });
    }
    return next();
};

module.exports = adminMiddleware;