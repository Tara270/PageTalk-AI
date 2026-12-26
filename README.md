# PageTalk: Document Q&A chatbot
Upload a PDF or TXT file and ask questions about it.

**Stack:** Node.js, Express, EJS (MVC), Groq API with the open-weight gpt-oss-120b model.

**Flow:** upload → extract text → split into chunks → pick the most relevant chunks → send them with the question to the LLM → show the answer and its sources (a simple form of RAG).

## Run
1. `npm install`
2. Copy `.env.example` to `.env` and add your Groq API key
3. `npm start`, then open http://localhost:3000
