const express = require('express');
const router = express.Router();
const FeedbackStrikeController = require('../controllers/feedbackStrikeController');
const authMiddleware = require('../middlewares/authMiddleware');
const adminMiddleware = require('../middlewares/adminMiddleware');

router.get('/', authMiddleware, FeedbackStrikeController.listarStrikes);
router.patch('/:id/abonar', authMiddleware, adminMiddleware, FeedbackStrikeController.abonarStrike);

module.exports = router;