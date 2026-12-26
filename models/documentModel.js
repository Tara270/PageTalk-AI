// Model: keeps documents in memory (they are cleared when the server restarts)
const crypto = require('crypto');
const docs = new Map();

exports.save = (name, chunks) => {
  const id = crypto.randomUUID();
  docs.set(id, { name, chunks });
  if (docs.size > 20) docs.delete(docs.keys().next().value); // drop the oldest
  return id;
};
exports.find = (id) => docs.get(id);
