const router = require('express').Router();
const controller = require('../controllers/categoryController');

router.get('/', controller.list);
router.get('/:id/books', controller.books);

module.exports = router;
