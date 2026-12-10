const router = require('express').Router();
const controller = require('../controllers/userController');

router.get('/profile', controller.get);
router.put('/profile', controller.update);

module.exports = router;
