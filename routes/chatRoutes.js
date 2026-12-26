const router = require('express').Router();
const upload = require('../config/upload');
const c = require('../controllers/chatController');

router.get('/', c.home);

// Document routes
router.post('/upload', upload.single('file'), c.upload);
router.get('/documents', c.listDocuments);

// Conversation routes
router.post('/conversations', c.createConversation);
router.get('/conversations', c.listConversations);
router.get('/conversations/:id', c.getConversation);

// Ask questions
router.post('/ask', c.ask);

module.exports = router;