const router = require('express').Router();
const controller = require('../controllers/favoriteController');

router.get('/', controller.list);
router.post('/:bookId', controller.add);
router.delete('/:bookId', controller.remove);

module.exports = router;
