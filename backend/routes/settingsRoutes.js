const router = require('express').Router();
const controller = require('../controllers/settingsController');

router.get('/', controller.get);
router.put('/', controller.update);

module.exports = router;
