import http from 'http';
import https from 'https';

const REQUEST_TIMEOUT_MS = 20000;

const normalizeOpenAiUrl = (rawUrl, fallbackUrl) => {
  const url = String(rawUrl || '').trim() || fallbackUrl;
  if (/\/(chat\/completions|completions|responses)\/?$/i.test(url)) {
    return url;
  }
  return `${url.replace(/\/+$/, '')}/chat/completions`;
};

const requestJson = (targetUrl, { method = 'POST', headers = {}, body = null, timeoutMs = REQUEST_TIMEOUT_MS }) => {
  return new Promise((resolve, reject) => {
    let parsed;
    try {
      parsed = new URL(targetUrl);
    } catch {
      return reject(new Error('Invalid provider API URL'));
    }

    const lib = parsed.protocol === 'http:' ? http : https;
    const payloadStr = body !== null ? JSON.stringify(body) : '';
    const finalHeaders = {
      ...headers,
      ...(payloadStr ? { 'Content-Length': Buffer.byteLength(payloadStr) } : {})
    };

    const req = lib.request(
      {
        hostname: parsed.hostname,
        port: parsed.port || (parsed.protocol === 'http:' ? 80 : 443),
        path: `${parsed.pathname}${parsed.search}`,
        method,
        headers: finalHeaders,
        family: 4,
        timeout: timeoutMs
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => {
          raw += chunk;
        });
        res.on('end', () => {
          let json = null;
          try {
            json = raw ? JSON.parse(raw) : null;
          } catch {
            // keep raw string for diagnostics
          }
          if (res.statusCode < 200 || res.statusCode >= 300) {
            const errMsg =
              json?.error?.message ||
              json?.message ||
              (typeof raw === 'string' && raw.slice(0, 180)) ||
              `HTTP ${res.statusCode}`;
            const err = new Error(errMsg);
            err.statusCode = res.statusCode;
            return reject(err);
          }
          resolve(json);
        });
      }
    );

    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Provider request timed out'));
    });
    req.on('error', reject);

    if (payloadStr) req.write(payloadStr);
    req.end();
  });
};

const sanitizeHistory = (history = []) => {
  if (!Array.isArray(history)) return [];
  return history
    .filter(
      (m) =>
        m &&
        (m.role === 'user' || m.role === 'assistant') &&
        typeof m.text === 'string' &&
        m.text.trim().length > 0
    )
    .slice(-8)
    .map((m) => ({
      role: m.role,
      content: m.text.trim().slice(0, 1200)
    }));
};

const extractOpenAiStyleText = (data) => {
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content === 'string' && content.trim()) return content.trim();
  if (Array.isArray(content)) {
    const joined = content.map((part) => part?.text || '').join('').trim();
    if (joined) return joined;
  }
  if (typeof data?.output_text === 'string' && data.output_text.trim()) {
    return data.output_text.trim();
  }
  if (Array.isArray(data?.content)) {
    const anthropicText = data.content.map((c) => c?.text || '').join('').trim();
    if (anthropicText) return anthropicText;
  }
  return '';
};

export const callAIProvider = async ({ provider, systemPrompt, history = [], userMessage }) => {
  const type = String(provider?.provider || '').toLowerCase();
  const apiKey = String(provider?.apiKey || '').trim();
  const model = String(provider?.model || '').trim();

  if (!apiKey) throw new Error('API key is empty');

  const safeHistory = sanitizeHistory(history);

  if (type === 'gemini') {
    const chosenModel = model || 'gemini-2.0-flash';
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(chosenModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const contents = [
      ...safeHistory.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }]
      })),
      { role: 'user', parts: [{ text: String(userMessage || '') }] }
    ];

    const data = await requestJson(endpoint, {
      headers: { 'Content-Type': 'application/json' },
      body: {
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 750
        }
      }
    });

    const text = (data?.candidates?.[0]?.content?.parts || [])
      .map((p) => p?.text || '')
      .join('')
      .trim();
    if (!text) throw new Error('Empty response from Gemini');
    return { text, provider: 'gemini', model: chosenModel };
  }

  let endpoint = '';
  let chosenModel = model || 'openai/gpt-4o-mini';
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${apiKey}`
  };

  if (type === 'openrouter') {
    endpoint = normalizeOpenAiUrl(provider?.baseUrl, 'https://openrouter.ai/api/v1/chat/completions');
    chosenModel = model || 'openai/gpt-4o-mini';
    headers['HTTP-Referer'] = 'https://pharmauniversal.com';
    headers['X-Title'] = 'PharmaUniversal';
  } else if (type === 'openai') {
    endpoint = normalizeOpenAiUrl(provider?.baseUrl, 'https://api.openai.com/v1/chat/completions');
    chosenModel = model || 'gpt-4o-mini';
  } else if (type === 'agentrouter') {
    endpoint = normalizeOpenAiUrl(provider?.baseUrl, 'https://agentrouter.org/v1/chat/completions');
    chosenModel = model || 'gpt-4o-mini';
  } else if (type === 'custom') {
    if (!provider?.baseUrl) throw new Error('Custom provider requires a Base URL');
    endpoint = normalizeOpenAiUrl(provider.baseUrl, provider.baseUrl);
    chosenModel = model || 'gpt-4o-mini';
  } else {
    throw new Error(`Unsupported AI provider: ${type}`);
  }

  const messages = [
    { role: 'system', content: systemPrompt },
    ...safeHistory,
    { role: 'user', content: String(userMessage || '') }
  ];

  const data = await requestJson(endpoint, {
    headers,
    body: {
      model: chosenModel,
      messages,
      temperature: 0.4,
      max_tokens: 750
    }
  });

  const text = extractOpenAiStyleText(data);
  if (!text) throw new Error(`Empty response from ${type}`);
  return { text, provider: type, model: chosenModel };
};

export const generateWithProviders = async ({ providers = [], systemPrompt, history = [], userMessage }) => {
  const activeProviders = (Array.isArray(providers) ? providers : []).filter(
    (p) => p && p.isActive !== false && typeof p.apiKey === 'string' && p.apiKey.trim().length > 0
  );

  for (const provider of activeProviders) {
    try {
      const result = await callAIProvider({
        provider,
        systemPrompt,
        history,
        userMessage
      });
      if (result?.text) {
        return {
          ...result,
          label: provider.label || provider.provider
        };
      }
    } catch (err) {
      console.warn(`AI provider (${provider.provider}:${provider.model}) failed, failing over:`, err.message);
    }
  }

  return null;
};

export const testAIProvider = async (provider) => {
  const start = Date.now();
  const res = await callAIProvider({
    provider,
    systemPrompt: 'You are a connectivity test assistant. Reply briefly.',
    history: [],
    userMessage: 'Reply with OK and confirm the model is ready.'
  });
  return {
    ok: true,
    provider: res.provider,
    model: res.model,
    latencyMs: Date.now() - start,
    sample: res.text.slice(0, 140)
  };
};
