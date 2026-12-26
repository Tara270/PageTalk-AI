const Doc = require('../models/documentModel');
const docs = require('../services/documentService');
const llm = require('../services/llmService');
const db = require('../config/db');

exports.home = (req, res) => res.render('index');

// Upload and save a document
exports.upload = async (req, res) => {
  try {
    if (!req.file) throw new Error('Choose a file first.');

    const chunks = docs.chunk(await docs.extractPages(req.file));

    if (!chunks.length) {
      throw new Error('No text found. Scanned PDFs are not supported.');
    }

    const id = await Doc.save(req.file.originalname, chunks);

    res.json({ id, name: req.file.originalname });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
};

// Load previously uploaded documents
exports.listDocuments = async (req, res) => {
  try {
    const [documents] = await db.query(
      `SELECT document_id AS id, filename AS name
       FROM documents
       WHERE user_id = 1
       ORDER BY uploaded_at DESC, document_id DESC`
    );

    res.json({ documents });
  } catch (e) {
    res.status(500).json({ error: 'Could not load saved documents.' });
  }
};

// Create a new conversation
exports.createConversation = async (req, res) => {
  try {
    const { documentId } = req.body;

    const [result] = await db.query(
      `INSERT INTO conversations (user_id, title, document_id)
       VALUES (1, 'New Chat', ?)`,
      [documentId || null]
    );

    res.json({
      id: result.insertId,
      title: 'New Chat'
    });
  } catch (e) {
    res.status(500).json({ error: 'Could not create conversation.' });
  }
};

// Load all conversations for the user
exports.listConversations = async (req, res) => {
  try {
    const [conversations] = await db.query(
      `SELECT conversation_id AS id, title, created_at
       FROM conversations
       WHERE user_id = 1
       ORDER BY created_at DESC, conversation_id DESC`
    );

    res.json({ conversations });
  } catch (e) {
    res.status(500).json({ error: 'Could not load chat history.' });
  }
};

// Open a previous conversation
exports.getConversation = async (req, res) => {
  try {
    const id = req.params.id;

    if (!/^\d+$/.test(id)) {
      return res.status(400).json({ error: 'Invalid conversation.' });
    }

    const [conversations] = await db.query(
      `SELECT c.conversation_id AS id, c.title,
              c.document_id AS documentId, d.filename AS documentName
       FROM conversations c
       LEFT JOIN documents d ON c.document_id = d.document_id
       WHERE c.conversation_id = ? AND c.user_id = 1`,
      [Number(id)]
    );

    if (!conversations.length) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }

    const [messages] = await db.query(
      `SELECT role, content
       FROM messages
       WHERE conversation_id = ?
       ORDER BY created_at, message_id`,
      [Number(id)]
    );

    res.json({
      conversation: conversations[0],
      messages
    });
  } catch (e) {
    res.status(500).json({ error: 'Could not open conversation.' });
  }
};

// Ask a question and save the conversation
exports.ask = async (req, res) => {
  try {
    const { id, question, conversationId } = req.body;

    if (typeof question !== 'string' || !question.trim() || question.length > 500) {
      throw new Error('Ask a question of up to 500 characters.');
    }

    if (!/^\d+$/.test(String(conversationId))) {
      throw new Error('Please start a new chat first.');
    }

    const [conversations] = await db.query(
      `SELECT conversation_id
       FROM conversations
       WHERE conversation_id = ? AND user_id = 1`,
      [Number(conversationId)]
    );

    if (!conversations.length) {
      throw new Error('Conversation not found.');
    }

    const doc = await Doc.find(id);

    if (!doc) {
      throw new Error('Please upload your document again.');
    }

    const found = docs.retrieve(doc.chunks, question);
    const answer = await llm.answer(question, found);

    await db.query(
      `INSERT INTO messages (conversation_id, role, content)
       VALUES (?, 'user', ?), (?, 'assistant', ?)`,
      [Number(conversationId), question.trim(), Number(conversationId), answer]
    );

    await db.query(
      `UPDATE conversations
       SET title = CASE
         WHEN title = 'New Chat' THEN ?
         ELSE title
       END,
       document_id = ?
       WHERE conversation_id = ? AND user_id = 1`,
      [question.trim().slice(0, 60), Number(id), Number(conversationId)]
    );

    res.json({
      answer,
      sources: found.map(({ page, text }) => ({ page, text }))
    });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
};