import 'dotenv/config'
import express from 'express'
import OpenAI from 'openai'
import { Pool } from 'pg'

const app = express()
app.use(express.json())

const db = new Pool({
  connectionString: "postgresql://postgres:bznyAXIFEaXYXFztbLrJQWgCbzSmgoOj@shuttle.proxy.rlwy.net:49402/railway",
  ssl: { rejectUnauthorized: false }
})

const ai = new OpenAI({
  apiKey: "sk-c8023118153846a8bc9df0a9f68a8cf3",
  baseURL: 'https://api.deepseek.com'
})

const MODEL = process.env.DEEPSEEK_MODEL || 'deepseek-chat'
const PORT = Number(process.env.PORT || 3000)

async function init() {
  await db.query(`
    CREATE TABLE IF NOT EXISTS messages (
      id BIGSERIAL PRIMARY KEY,
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      model TEXT NOT NULL,
      tokens_in INT,
      tokens_out INT,
      created_at TIMESTAMPTZ DEFAULT now()
    );
  `)
}

app.post('/ask', async (req, res) => {
  try {
    const question = String(req.body?.question || '').trim()
    if (!question) return res.status(400).json({ error: 'question required' })
    const r = await ai.chat.completions.create({
      model: MODEL,
      messages: [
        { role: 'system', content: 'Responde de forma breve e objetiva em pt-PT.' },
        { role: 'user', content: question }
      ],
      temperature: 0.2
    })
    const answer = r.choices?.[0]?.message?.content?.trim() || ''
    const usage = r.usage
    await db.query(
      'INSERT INTO messages (question, answer, model, tokens_in, tokens_out) VALUES ($1,$2,$3,$4,$5)',
      [question, answer, MODEL, usage?.prompt_tokens ?? null, usage?.completion_tokens ?? null]
    )
    res.json({ answer, usage })
  } catch (e: any) {
    res.status(500).json({ error: e?.message || 'internal_error' })
  }
})

init().then(() => app.listen(PORT, '0.0.0.0'))
