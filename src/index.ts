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



app.get('/', (_req, res) => {
  res.type('html').send(`<!doctype html>
<html lang="pt"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Narrow AI</title>
<style>
body{font-family:system-ui,-apple-system,Segoe UI,Roboto,Ubuntu,'Helvetica Neue',sans-serif;max-width:720px;margin:40px auto;padding:0 16px}
h1{font-size:20px;margin:0 0 16px}
form{display:flex;gap:8px}
input[type=text]{flex:1;padding:10px 12px;border:1px solid #ccc;border-radius:8px;font-size:16px}
button{padding:10px 14px;border:0;border-radius:8px;background:#111;color:#fff;font-weight:600;cursor:pointer}
button[disabled]{opacity:.6;cursor:not-allowed}
#out{margin-top:16px;padding:12px 14px;border:1px solid #eee;border-radius:8px;min-height:48px;white-space:pre-wrap}
.small{color:#666;font-size:12px;margin-top:6px}
</style></head><body>
<h1>Pergunta</h1>
<form id="f">
  <input id="q" type="text" placeholder="Escreve a tua frase..." autocomplete="off"/>
  <button id="b" type="submit">Enviar</button>
</form>
<div id="out"></div>
<div class="small" id="meta"></div>
<script>
const f=document.getElementById('f'),q=document.getElementById('q'),b=document.getElementById('b'),out=document.getElementById('out'),meta=document.getElementById('meta');
f.addEventListener('submit',async(e)=>{e.preventDefault();
  const question=(q.value||'').trim(); if(!question){out.textContent=''; return}
  b.disabled=true; out.textContent='A pensar...'; meta.textContent='';
  try{
    const r=await fetch('/ask',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question})});
    const j=await r.json();
    if(!r.ok) throw new Error(j.error||'erro');
    out.textContent=j.answer||'';
    const u=j.usage||{}; meta.textContent=\`tokens_in=\${u.prompt_tokens||0} • tokens_out=\${u.completion_tokens||0}\`;
  }catch(err){out.textContent=String(err?.message||err)||'erro'}
  finally{b.disabled=false}
});
</script>
</body></html>`)
})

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
