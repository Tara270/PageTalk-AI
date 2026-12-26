// Controller: connects requests to the model and services
const Doc = require('../models/documentModel');
const docs = require('../services/documentService');
const llm = require('../services/llmService');

exports.home = (req, res) => res.render('index');

exports.upload = async (req, res) => {
  try {
    if (!req.file) throw new Error('Choose a file first.');
    const chunks = docs.chunk(await docs.extractPages(req.file));
    if (!chunks.length) throw new Error('No text found. Scanned PDFs are not supported.');
    res.json({ id: Doc.save(req.file.originalname, chunks), name: req.file.originalname });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
};

exports.ask = async (req, res) => {
  try {
    const { id, question } = req.body;
    const doc = Doc.find(id);
    if (!doc) throw new Error('Please upload your document again.');
    if (typeof question !== 'string' || !question.trim() || question.length > 500) {
      throw new Error('Ask a question of up to 500 characters.');
    }
    const found = docs.retrieve(doc.chunks, question);
    res.json({ answer: await llm.answer(question, found), sources: found.map(({ page, text }) => ({ page, text })) });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
};
