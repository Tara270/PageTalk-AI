// Reads files, splits them into chunks, and finds the chunks that match a question
exports.extractPages = async (file) => {
  if (/\.txt$/i.test(file.originalname)) return [file.buffer.toString('utf8')];
  if (/\.pdf$/i.test(file.originalname)) {
    const { extractText, getDocumentProxy } = await import('unpdf');
    const pdf = await getDocumentProxy(new Uint8Array(file.buffer));
    const { text } = await extractText(pdf, { mergePages: false });
    return text;
  }
  throw new Error('Please upload a PDF or TXT file.');
};

exports.chunk = (pages, size = 900, overlap = 150) => {
  const chunks = [];
  pages.forEach((page, i) => {
    const text = page.replace(/\s+/g, ' ').trim();
    for (let s = 0; s < text.length; s += size - overlap) {
      chunks.push({ page: i + 1, text: text.slice(s, s + size) });
    }
  });
  return chunks;
};

const STOP = new Set('the a an is are was of to in on and or for what which who how why does do this that with it'.split(' '));
const words = (t) => (t.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || []).filter((w) => !STOP.has(w));

// TF-IDF style scoring: rare matching words count more
exports.retrieve = (chunks, question, k = 4) => {
  const tokenised = chunks.map((c) => words(c.text));
  const terms = [...new Set(words(question))];
  const idf = {};
  terms.forEach((t) => {
    const n = tokenised.filter((w) => w.includes(t)).length;
    idf[t] = Math.log(1 + chunks.length / (1 + n));
  });
  const scored = chunks.map((c, i) => {
    const score = terms.reduce((sum, t) => {
      const f = tokenised[i].filter((w) => w === t).length;
      return sum + (idf[t] * f) / (f + 1);
    }, 0);
    return { ...c, score };
  }).filter((c) => c.score > 0).sort((a, b) => b.score - a.score);

  if (scored.length) return scored.slice(0, k);
  // Broad questions ("summarise this"): sample evenly across the document
  const step = Math.max(1, Math.floor(chunks.length / k));
  return chunks.filter((_, i) => i % step === 0).slice(0, k);
};
