const router = require('express').Router();
const upload = require('../config/upload');
const c = require('../controllers/chatController');

router.get('/', c.home);
router.post('/upload', upload.single('file'), c.upload);
router.post('/ask', c.ask);
module.exports = router;
