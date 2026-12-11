const router = require('express').Router();
const controller = require('../controllers/authController');
const { requireAuth } = require('../middleware/authMiddleware');

router.post('/login', controller.login);
router.post('/register', controller.register);
router.post('/forgot-password', controller.forgotPassword);
router.post('/reset-password', controller.resetPassword);
router.get('/me', requireAuth, controller.me);
router.post('/logout', requireAuth, controller.logout);
router.get('/google', controller.googleStart);
router.get('/google/callback', controller.googleCallback);

module.exports = router;
