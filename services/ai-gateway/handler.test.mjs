import assert from 'node:assert/strict';
import test from 'node:test';
import gateway from './handler.mjs';

function chatRequest(provider) {
  return new Request('http://gateway/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer test-secret' },
    body: JSON.stringify({
      provider,
      tier: 'mini',
      messages: [{ role: 'user', content: 'Reply with OK' }],
    }),
  });
}

test('falls back to Coolify Groq when the selected provider has no key', async () => {
  const originalFetch = globalThis.fetch;
  let authorization = '';
  globalThis.fetch = async (url, options = {}) => {
    assert.match(String(url), /api\.groq\.com/);
    authorization = options.headers.Authorization;
    return Response.json({ choices: [{ message: { content: 'OK' } }] });
  };

  try {
    const response = await gateway.fetch(chatRequest('gpt'), {
      GATEWAY_SECRET: 'test-secret',
      GROQ_API_KEY: 'coolify-groq-key',
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.text, 'OK');
    assert.equal(body.providerUsed, 'groq');
    assert.equal(body.originalProvider, 'gpt');
    assert.equal(body.fallbackTriggered, true);
    assert.equal(authorization, 'Bearer coolify-groq-key');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('readiness accepts Gemini as the primary text provider', async () => {
  const missing = await gateway.fetch(new Request('http://gateway/ready'), {
    GATEWAY_SECRET: 'test-secret',
  });
  assert.equal(missing.status, 503);

  const ready = await gateway.fetch(new Request('http://gateway/ready'), {
    GATEWAY_SECRET: 'test-secret',
    GEMINI_API_KEYS_JSON: JSON.stringify([{ key: 'gemini-key' }]),
  });
  const body = await ready.json();
  assert.equal(ready.status, 200);
  assert.equal(body.status, 'ready');
  assert.equal(body.primaryProvider, 'gemini');
  assert.equal(body.providers.gemini, true);
});

test('local llama.cpp serves chat without a provider API key', async () => {
  const originalFetch = globalThis.fetch;
  let requestBody;
  globalThis.fetch = async (url, options = {}) => {
    assert.equal(String(url), 'http://llama:8080/v1/chat/completions');
    requestBody = JSON.parse(options.body);
    return Response.json({
      model: 'qwen3-4b-q4',
      choices: [{ message: { content: '<think>hidden</think>\nThe answer.' } }],
    });
  };

  try {
    const response = await gateway.fetch(chatRequest('local'), {
      GATEWAY_SECRET: 'test-secret',
      LLAMA_CPP_URL: 'http://llama:8080/v1',
      LLAMA_CPP_MODEL: 'qwen3-4b-q4',
    });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.text, 'The answer.');
    assert.equal(body.providerUsed, 'local');
    assert.equal(body.modelUsed, 'qwen3-4b-q4');
    assert.deepEqual(requestBody.chat_template_kwargs, { enable_thinking: false });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('readiness accepts local llama.cpp without Groq', async () => {
  const response = await gateway.fetch(new Request('http://gateway/ready'), {
    GATEWAY_SECRET: 'test-secret',
    LLAMA_CPP_URL: 'http://llama:8080/v1',
  });
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.primaryProvider, 'local');
  assert.equal(body.providers.groq, false);
});

test('direct DeepSeek key serves text without OpenRouter', async () => {
  const originalFetch = globalThis.fetch;
  let requestBody;
  globalThis.fetch = async (url, options = {}) => {
    assert.equal(String(url), 'https://api.deepseek.com/chat/completions');
    assert.equal(options.headers.Authorization, 'Bearer direct-deepseek-key');
    requestBody = JSON.parse(options.body);
    return Response.json({ choices: [{ message: { content: 'Direct response' } }] });
  };

  try {
    const response = await gateway.fetch(chatRequest('deepseek'), {
      GATEWAY_SECRET: 'test-secret',
      DEEPSEEK_API_KEY: 'direct-deepseek-key',
    });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.providerUsed, 'deepseek');
    assert.equal(body.modelUsed, 'deepseek-v4-flash');
    assert.equal(requestBody.model, 'deepseek-v4-flash');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('OpenRouter serves the free router and never calls the DeepSeek fallback', async () => {
  const originalFetch = globalThis.fetch;
  const modelsCalled = [];
  const keysUsed = [];
  globalThis.fetch = async (url, options = {}) => {
    assert.equal(String(url), 'https://openrouter.ai/api/v1/chat/completions');
    modelsCalled.push(JSON.parse(options.body).model);
    keysUsed.push(options.headers.Authorization);
    return Response.json({ choices: [{ message: { content: 'Free router reply' } }] });
  };

  try {
    const response = await gateway.fetch(chatRequest('openrouter'), {
      GATEWAY_SECRET: 'test-secret',
      OPENROUTER_API_KEY: 'openrouter-key',
    });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.text, 'Free router reply');
    assert.equal(body.providerUsed, 'openrouter');
    assert.equal(body.modelUsed, 'openrouter/free');
    assert.deepEqual(modelsCalled, ['openrouter/free']);
    assert.deepEqual(keysUsed, ['Bearer openrouter-key']);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('OpenRouter falls back to DeepSeek V4 Flash on the same key when the free router fails', async () => {
  const originalFetch = globalThis.fetch;
  const modelsCalled = [];
  const keysUsed = [];
  globalThis.fetch = async (url, options = {}) => {
    assert.equal(String(url), 'https://openrouter.ai/api/v1/chat/completions');
    const model = JSON.parse(options.body).model;
    modelsCalled.push(model);
    keysUsed.push(options.headers.Authorization);
    if (model === 'openrouter/free') return new Response('upstream unavailable', { status: 503 });
    return Response.json({ choices: [{ message: { content: 'DeepSeek reply' } }] });
  };

  try {
    const response = await gateway.fetch(chatRequest('openrouter'), {
      GATEWAY_SECRET: 'test-secret',
      OPENROUTER_API_KEY: 'openrouter-key',
    });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.text, 'DeepSeek reply');
    assert.equal(body.providerUsed, 'openrouter');
    assert.equal(body.modelUsed, 'deepseek/deepseek-v4-flash');
    assert.deepEqual(modelsCalled, ['openrouter/free', 'deepseek/deepseek-v4-flash']);
    assert.deepEqual(keysUsed, ['Bearer openrouter-key', 'Bearer openrouter-key']);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Groq requests rotate through ten configured keys and wrap to the first', async () => {
  const originalFetch = globalThis.fetch;
  const authorizations = [];
  globalThis.fetch = async (url, options = {}) => {
    assert.match(String(url), /api\.groq\.com/);
    authorizations.push(options.headers.Authorization);
    return Response.json({ choices: [{ message: { content: 'OK' } }] });
  };

  try {
    const keys = Array.from({ length: 10 }, (_, index) => `groq-key-${index + 1}`);
    const env = {
      GATEWAY_SECRET: 'test-secret',
      GROQ_API_KEY: 'legacy-groq-key-must-not-enter-numbered-pool',
      ...Object.fromEntries(keys.map((key, index) => [`GROQ_API_KEY_${index + 1}`, key])),
    };
    for (let request = 0; request < 11; request += 1) {
      const response = await gateway.fetch(chatRequest('groq'), env);
      assert.equal(response.status, 200);
    }
    assert.deepEqual(authorizations, [...keys.map((key) => `Bearer ${key}`), 'Bearer groq-key-1']);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Gemini requests rotate through ten configured keys and wrap to the first', async () => {
  const originalFetch = globalThis.fetch;
  const requestedKeys = [];
  globalThis.fetch = async (url) => {
    requestedKeys.push(new URL(String(url)).searchParams.get('key'));
    return Response.json({ candidates: [{ content: { parts: [{ text: 'OK' }] } }] });
  };

  try {
    const keys = Array.from({ length: 10 }, (_, index) => `gemini-key-${index + 1}`);
    const env = {
      GATEWAY_SECRET: 'test-secret',
      GEMINI_API_KEY: 'legacy-gemini-key-must-not-enter-numbered-pool',
      ...Object.fromEntries(keys.map((key, index) => [`GEMINI_API_KEY_${index + 1}`, key])),
    };
    for (let request = 0; request < 11; request += 1) {
      const response = await gateway.fetch(chatRequest('gemini'), env);
      assert.equal(response.status, 200);
    }
    assert.deepEqual(requestedKeys, [...keys, 'gemini-key-1']);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('handwritten vision returns transcription and summary in one Gemini call', async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  let requestBody;
  globalThis.fetch = async (url, options = {}) => {
    calls += 1;
    assert.match(String(url), /models\/gemini-3\.5-flash-lite:generateContent/);
    requestBody = JSON.parse(options.body);
    return Response.json({
      candidates: [
        {
          content: {
            parts: [{ text: JSON.stringify({ text: 'Force = mass x acceleration', summary: 'Newton second law.' }) }],
          },
        },
      ],
    });
  };

  try {
    const response = await gateway.fetch(
      new Request('http://gateway/document-scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer test-secret' },
        body: JSON.stringify({
          imageBase64: 'aW1hZ2U=',
          mimeType: 'image/png',
          includeSummary: true,
          documentType: 'handwritten',
          language: 'en',
        }),
      }),
      { GATEWAY_SECRET: 'test-secret', GEMINI_API_KEY: 'gemini-key' }
    );
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(calls, 1);
    assert.equal(requestBody.generationConfig.responseMimeType, 'application/json');
    assert.equal(body.text, 'Force = mass x acceleration');
    assert.equal(body.summary, 'Newton second law.');
    assert.equal(body.modelUsed, 'gemini-3.5-flash-lite');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

function imageRequest(body, secret = 'test-secret') {
  return new Request('http://gateway/image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${secret}` },
    body: JSON.stringify(body),
  });
}

test('image generation posts the prompt to Workers AI and returns the base64 JPEG', async () => {
  const originalFetch = globalThis.fetch;
  let requestedUrl = '';
  let headers;
  let requestBody;
  globalThis.fetch = async (url, options = {}) => {
    requestedUrl = String(url);
    headers = options.headers;
    requestBody = JSON.parse(options.body);
    return Response.json({ success: true, result: { image: 'aW1hZ2U=' } });
  };

  try {
    const response = await gateway.fetch(
      imageRequest({ prompt: 'A labeled water cycle diagram', steps: 99, seed: 7 }),
      {
        GATEWAY_SECRET: 'test-secret',
        CLOUDFLARE_ACCOUNT_ID: 'acct123',
        CLOUDFLARE_API_KEYS_JSON: JSON.stringify([{ key: 'cf-token' }]),
      }
    );
    const body = await response.json();

    assert.equal(response.status, 200);
    // Slashes in the model id stay literal — %2F is rejected by the endpoint.
    assert.equal(requestedUrl, 'https://api.cloudflare.com/client/v4/accounts/acct123/ai/run/@cf/black-forest-labs/flux-1-schnell');
    assert.equal(headers.Authorization, 'Bearer cf-token');
    assert.equal(requestBody.prompt, 'A labeled water cycle diagram');
    assert.equal(requestBody.steps, 8, 'steps are clamped to the model maximum');
    assert.equal(requestBody.seed, 7);
    assert.equal(body.image, 'aW1hZ2U=');
    assert.equal(body.mimeType, 'image/jpeg');
    assert.equal(body.modelUsed, '@cf/black-forest-labs/flux-1-schnell');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('image generation reports a Cloudflare success:false error and does not burn every key', async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return Response.json({ success: false, errors: [{ code: 5004, message: 'Not enough neurons remaining' }] });
  };

  try {
    const response = await gateway.fetch(
      imageRequest({ prompt: 'A cat wearing a crown' }),
      {
        GATEWAY_SECRET: 'test-secret',
        CLOUDFLARE_ACCOUNT_ID: 'acct123',
        CLOUDFLARE_API_KEYS_JSON: JSON.stringify([{ key: 'cf-token-1' }, { key: 'cf-token-2' }]),
      }
    );
    const body = await response.json();

    assert.equal(response.status, 422);
    assert.equal(calls, 1, 'an account-level failure is identical for every token');
    assert.match(body.error, /5004: Not enough neurons remaining/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('image generation needs a token, an account id and stays behind the gateway secret', async () => {
  const noToken = await gateway.fetch(imageRequest({ prompt: 'A cat' }), {
    GATEWAY_SECRET: 'test-secret',
    CLOUDFLARE_ACCOUNT_ID: 'acct123',
  });
  assert.equal(noToken.status, 502);
  assert.match((await noToken.json()).error, /No keys configured/);

  const noAccount = await gateway.fetch(imageRequest({ prompt: 'A cat' }), {
    GATEWAY_SECRET: 'test-secret',
    CLOUDFLARE_API_KEY: 'cf-token',
  });
  assert.equal(noAccount.status, 500);

  const shortPrompt = await gateway.fetch(imageRequest({ prompt: 'x' }), {
    GATEWAY_SECRET: 'test-secret',
    CLOUDFLARE_ACCOUNT_ID: 'acct123',
    CLOUDFLARE_API_KEY: 'cf-token',
  });
  assert.equal(shortPrompt.status, 400);

  const unauthenticated = await gateway.fetch(imageRequest({ prompt: 'A cat' }, 'wrong-secret'), {
    GATEWAY_SECRET: 'test-secret',
    CLOUDFLARE_ACCOUNT_ID: 'acct123',
    CLOUDFLARE_API_KEY: 'cf-token',
  });
  assert.equal(unauthenticated.status, 401);
});

for (const [provider, env, payload, expected] of [
  ['groq', { GROQ_API_KEY: 'fixture' }, { model: 'actual-groq', usage: { prompt_tokens: 9, completion_tokens: 5, total_tokens: 14 } }, [9,5,14,null]],
  ['gpt', { GPT_API_KEY: 'fixture' }, { model: 'actual-gpt', usage: { prompt_tokens: 9, completion_tokens: 5 } }, [9,5,14,null]],
  ['deepseek', { DEEPSEEK_API_KEY: 'fixture' }, { model: 'actual-ds', usage: { prompt_tokens: 9, completion_tokens: 5 } }, [9,5,14,null]],
  ['openrouter', { OPENROUTER_API_KEY: 'fixture' }, { model: 'actual/free-model', usage: { prompt_tokens: 9, completion_tokens: 5, cost: 0 } }, [9,5,14,0]],
  ['openrouter', { OPENROUTER_API_KEY: 'fixture' }, { model: 'actual/paid-model', usage: { prompt_tokens: 9, completion_tokens: 5, cost: 0.0037 } }, [9,5,14,0.0037]],
  ['openrouter', { OPENROUTER_API_KEY: 'fixture' }, { model: 'actual/unknown-cost', usage: { prompt_tokens: 9, completion_tokens: 5 } }, [9,5,14,null]],
]) {
  test(`${provider}: actual model and usage preserved through key rotation`, async () => {
    const orig = globalThis.fetch;
    globalThis.fetch = async () => Response.json({ choices: [{message:{content:'Metered response'}}], ...payload });
    try {
      const res = await gateway.fetch(chatRequest(provider), { GATEWAY_SECRET:'test-secret', ...env });
      const body = await res.json();
      assert.equal(res.status, 200);
      assert.equal(body.modelUsed, payload.model);
      const { promptTokens, completionTokens, totalTokens, costUsd } = body.usage;
      assert.deepEqual([promptTokens, completionTokens, totalTokens, costUsd], expected);
    } finally { globalThis.fetch = orig; }
  });
}

test('Gemini usage includes thinking tokens and actual modelVersion', async () => {
  const orig = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ modelVersion: 'gemini-actual', candidates: [{content:{parts:[{text:'OK'}]}}], usageMetadata:{promptTokenCount:17,candidatesTokenCount:5,thoughtsTokenCount:9,totalTokenCount:31} });
  try {
    const response = await gateway.fetch(chatRequest('gemini'), {GATEWAY_SECRET:'test-secret', GEMINI_API_KEY:'fixture'});
    const body = await response.json();
    assert.equal(body.modelUsed, 'gemini-actual');
    assert.deepEqual([body.usage.promptTokens,body.usage.completionTokens,body.usage.totalTokens,body.usage.costUsd],[17,14,31,null]);
  } finally { globalThis.fetch = orig; }
});
test('Anthropic usage includes cache tokens without losing raw breakdown', async () => {
  const orig = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ model:'claude-actual',content:[{text:'OK'}],usage:{input_tokens:10,output_tokens:20,cache_creation_input_tokens:5,cache_read_input_tokens:7} });
  try {
    const response = await gateway.fetch(chatRequest('claude'), {GATEWAY_SECRET:'test-secret', CLAUDE_API_KEY:'fixture'});
    const body = await response.json();
    assert.equal(body.modelUsed, 'claude-actual');
    assert.deepEqual([body.usage.promptTokens,body.usage.completionTokens,body.usage.totalTokens],[22,20,42]);
    assert.equal(body.usage.raw.cache_read_input_tokens,7);
  } finally { globalThis.fetch = orig; }
});
test('missing usage is null, not a fabricated zero-cost response', async () => {
  const orig = globalThis.fetch;
  globalThis.fetch = async () => Response.json({choices:[{message:{content:'OK'}}]});
  try { const body = await (await gateway.fetch(chatRequest('groq'), {GATEWAY_SECRET:'test-secret',GROQ_API_KEY:'fixture'})).json(); assert.equal(body.usage,null); }
  finally { globalThis.fetch = orig; }
});
test('fallback preserves the successful actual model and its own cost', async () => {
  const orig = globalThis.fetch;
  globalThis.fetch = async (_url,opts) => JSON.parse(opts.body).model === 'openrouter/free' ? new Response('retry', {status:503}) : Response.json({model:'actual-fallback',choices:[{message:{content:'OK'}}],usage:{prompt_tokens:2,completion_tokens:3,cost:0.001}});
  try { const body = await (await gateway.fetch(chatRequest('openrouter'), {GATEWAY_SECRET:'test-secret',OPENROUTER_API_KEY:'fixture'})).json(); assert.equal(body.modelUsed,'actual-fallback'); assert.equal(body.usage.costUsd,0.001); }
  finally { globalThis.fetch = orig; }
});


test('retired AI voice cannot mint provider tokens', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('Retired voice must not contact a provider'); };
  try {
    const response = await gateway.fetch(new Request('http://gateway/live/token', {method:'POST', headers:{Authorization:'Bearer test-secret'},body:'{}'}), {GATEWAY_SECRET:'test-secret',GEMINI_API_KEY:'test-key'});
    assert.equal(response.status,410);
  } finally { globalThis.fetch = originalFetch; }
});

test('readiness accepts an OpenRouter-only gateway', async () => {
  const response = await gateway.fetch(new Request('http://gateway/ready'), {
    OPENROUTER_API_KEY: 'test-openrouter-key',
    GATEWAY_SECRET: 'test-secret',
  });
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.primaryProvider, 'openrouter');
  assert.equal(body.providers.openrouter, true);
});

const existingBinding={keyNumber:2,keySha256:await crypto.subtle.digest('SHA-256',new TextEncoder().encode('authorized-existing-key')).then(b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join(''))};
function meteredDocumentReq(secret='test-secret',changes={}){
 return new Request('http://gateway/document-scan-metered',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${secret}`},
 body:JSON.stringify({imageBase64:'aW1hZ2U=',mimeType:'image/jpeg',includeSummary:true,documentType:'handwritten',language:'en',...changes})});
}
const meteredEnv={GATEWAY_SECRET:'test-secret',GEMINI_DOCUMENT_OCR_ENABLED:'true',GEMINI_DOCUMENT_OCR_FREE_POOL_OPERATOR_CONFIRMED:'true',GEMINI_DOCUMENT_OCR_ALLOWED_SCANS:'handwritten:en',GEMINI_API_KEY_1:'unrelated-key',GEMINI_API_KEY_2:'authorized-existing-key',GEMINI_API_KEY_3:'another-key'};
const readableFixture={modelVersion:'gemini-3.5-flash-lite',candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({readable:true,text:'Force = mass × acceleration',summary:'Newton’s second law'})}]}}],usageMetadata:{promptTokenCount:900,candidatesTokenCount:100,thoughtsTokenCount:20,totalTokenCount:1020}};
test('metered document path requires operator free-pool confirmation, secret and valid type before any provider call',async()=>{
 const original=globalThis.fetch;let calls=0;globalThis.fetch=async()=>{calls++;throw new Error('must not call')};
 try{
  assert.equal((await gateway.fetch(meteredDocumentReq(),{GATEWAY_SECRET:'test-secret',GEMINI_API_KEY:'old-key'})).status,503);
  assert.equal((await gateway.fetch(meteredDocumentReq('bad'),meteredEnv)).status,401);
  assert.equal((await gateway.fetch(meteredDocumentReq(),{...meteredEnv,GEMINI_DOCUMENT_OCR_FREE_POOL_OPERATOR_CONFIRMED:undefined,GEMINI_DOCUMENT_OCR_STUDENT_PERMISSION_VERIFIED:'true'})).status,503);
  assert.equal((await gateway.fetch(meteredDocumentReq('test-secret',{key_mode:'fixed',key_number:2}),meteredEnv)).status,400);
  assert.equal((await gateway.fetch(meteredDocumentReq('test-secret',{documentType:'pdf'}),meteredEnv)).status,400);assert.equal((await gateway.fetch(meteredDocumentReq(),{...meteredEnv,GEMINI_DOCUMENT_OCR_FREE_POOL_OPERATOR_CONFIRMED:'false'})).status,503);
  assert.equal((await gateway.fetch(meteredDocumentReq(),{...meteredEnv,GEMINI_API_KEY_1:undefined,GEMINI_API_KEY_2:undefined,GEMINI_API_KEY_3:undefined})).status,503);
  assert.equal((await gateway.fetch(meteredDocumentReq('test-secret',{language:'ur'}),meteredEnv)).status,503);
  assert.equal((await gateway.fetch(meteredDocumentReq('test-secret',{binding:null}),meteredEnv)).status,400);
  assert.equal((await gateway.fetch(meteredDocumentReq('test-secret',{binding:{...existingBinding,keyNumber:1}}),meteredEnv)).status,400);
  assert.equal(calls,0);
 }finally{globalThis.fetch=original}
});
test('metered document returns readable result with actual usage using sequential existing pool keys once per independent request',async()=>{
 const original=globalThis.fetch;let calls=0;const chosen=[];
 globalThis.fetch=async(url,options)=>{
  calls++;assert.match(url,/gemini-3\.5-flash-lite:generateContent$/);
  chosen.push(options.headers['x-goog-api-key']);
  const request=JSON.parse(options.body);assert.equal(request.generationConfig.maxOutputTokens,2048);assert.equal(request.generationConfig.responseMimeType,'application/json');for(const unsupported of ['temperature','topP','topK','candidateCount'])assert.equal(request.generationConfig[unsupported],undefined);assert.deepEqual(request.generationConfig.thinkingConfig,{thinkingLevel:'MINIMAL',includeThoughts:false});assert.match(request.contents[0].parts[0].text,/at most 120 words/);assert.equal(request.contents[0].parts[1].mediaResolution.level,'MEDIA_RESOLUTION_HIGH');assert.equal(options.redirect,'error');
  return Response.json(readableFixture);
 };
 try{const response=await gateway.fetch(meteredDocumentReq(),meteredEnv);const result=await response.json();assert.equal(response.status,200);assert.deepEqual(result.usage,readableFixture.usageMetadata);assert.equal(result.providerUsed,'gemini-flash-lite');assert.equal(calls,1);assert.equal((await gateway.fetch(meteredDocumentReq(),meteredEnv)).status,200);assert.equal(calls,2);assert.notEqual(chosen[0],chosen[1]);assert.ok(chosen.every(key=>['unrelated-key','authorized-existing-key','another-key'].includes(key)))}
 finally{globalThis.fetch=original}
});
test('metered document rejects incomplete, unreadable, missing or invalid usage; provider failure never retried',async()=>{
 const original=globalThis.fetch;let calls=0;
 const cases=[
 [{...readableFixture,modelVersion:'unapproved-other-model'},502,'MODEL_UNVERIFIED'],
 [{...readableFixture,usageMetadata:undefined},502,'USAGE_UNVERIFIED'],
 [{...readableFixture,candidates:[...readableFixture.candidates,...readableFixture.candidates]},502,'CANDIDATE_INCOMPLETE'],
 [{...readableFixture,candidates:[{finishReason:'STOP',content:{parts:[{text:'{"readable":true,"text":"F=ma","summary":""}'}]}}]},502,'INVALID_SUMMARY'],
 [{...readableFixture,usageMetadata:{...readableFixture.usageMetadata,totalTokenCount:1}},502,'USAGE_UNVERIFIED'],
 [{...readableFixture,candidates:[{...readableFixture.candidates[0],finishReason:'MAX_TOKENS'}]},502,'OUTPUT_LIMIT'],
 [{...readableFixture,candidates:[{...readableFixture.candidates[0],finishReason:'SAFETY'}]},502,'CANDIDATE_INCOMPLETE'],
 [{...readableFixture,candidates:[{finishReason:'STOP',content:{parts:[{text:'provider secret raw text'}]}}]},502,'INVALID_JSON'],
 [{...readableFixture,candidates:[{finishReason:'STOP',content:{parts:[{text:'{"readable":false,"text":"","summary":""}'}]}}]},422,'UNREADABLE'],
 [{...readableFixture,candidates:[{finishReason:'STOP',content:{parts:[{text:'{"readable":true,"text":"F = [illegible]","summary":"uncertain"}'}]}}]},422,'UNREADABLE'],
 ];
 try{for(const [fixture,status,reason] of cases){globalThis.fetch=async()=>{calls++;return Response.json(fixture)};const response=await gateway.fetch(meteredDocumentReq(),meteredEnv);assert.equal(response.status,status);const body=await response.json();assert.equal(body.reason,reason);assert.doesNotMatch(JSON.stringify(body),/provider secret raw text/)}
 for(const upstream of [400,403]) {
  globalThis.fetch=async()=>{calls++;return new Response('private provider body',{status:upstream})};
  const response=await gateway.fetch(meteredDocumentReq(),meteredEnv);
  assert.equal(response.status,502);
  assert.deepEqual(await response.json(),{error:'Document OCR could not be completed',reason:'PROVIDER_HTTP_ERROR',providerStatus:upstream});
 }
 assert.equal(calls,cases.length+2)}
 finally{globalThis.fetch=original}
});

test('metered document respects provider Retry-After and pauses pool on unknown quota without swapping',async()=>{
 const original=globalThis.fetch,clock=Date.now;let now=1_800_000_000_000,calls=0;
 Date.now=()=>now;
 try{
  globalThis.fetch=async()=>{calls++;return new Response('quota',{status:429,headers:{'Retry-After':'60'}})};
  const quota=await gateway.fetch(meteredDocumentReq(),meteredEnv);assert.equal(quota.status,429);assert.equal((await quota.json()).reason,'PROVIDER_QUOTA');assert.equal(calls,1);
  now+=59_000;const paused=await gateway.fetch(meteredDocumentReq(),meteredEnv);assert.equal(paused.status,429);assert.equal((await paused.json()).reason,'QUOTA_PAUSED');assert.equal(calls,1);
  now+=1_001;globalThis.fetch=async()=>{calls++;return Response.json(readableFixture)};
  assert.equal((await gateway.fetch(meteredDocumentReq(),meteredEnv)).status,200);assert.equal(calls,2);
  globalThis.fetch=async()=>{calls++;return new Response('unknown quota',{status:429})};
  assert.equal((await gateway.fetch(meteredDocumentReq(),meteredEnv)).status,429);assert.equal(calls,3);
  now+=23*60*60*1000;assert.equal((await gateway.fetch(meteredDocumentReq(),meteredEnv)).status,429);assert.equal(calls,3);
 }finally{Date.now=clock;globalThis.fetch=original}
});
test('existing key-info is private, non-provider and exposes only the high-entropy digest',async()=>{
 const old=globalThis.fetch;let calls=0;globalThis.fetch=async()=>{calls++;throw new Error('no provider')};
 const req=(keyNumber,secret='test-secret')=>new Request('http://gateway/document-scan-existing-key-info',{method:'POST',headers:{Authorization:`Bearer ${secret}`,'Content-Type':'application/json'},body:JSON.stringify({keyNumber})});
 try{
  const forbidden=await gateway.fetch(req(2,'wrong'),meteredEnv);assert.equal(forbidden.status,401);
  const ok=await gateway.fetch(req(2),meteredEnv);assert.equal(ok.status,200);assert.deepEqual(await ok.json(),existingBinding);
  assert.equal((await gateway.fetch(req(10),meteredEnv)).status,404);assert.equal(calls,0);
 }finally{globalThis.fetch=old}
});

test('one fixed synthetic online smoke requires separate adult authorization, uses the approved existing key even with student flags disabled, and never retries',async()=>{
 const auth={approvalId:'20261231-fixed-f-ma-one-shot',binding:existingBinding,adultOperatorVerified:true,projectAuthorized:true,quotaVerified:true,noPriorAttempt:true,billingMode:'free_only',maxAuthorizedUsd:0,expiresAt:new Date(Date.now()+60_000).toISOString(),claimedAt:new Date().toISOString()};
 const signer=await crypto.subtle.importKey('raw',new TextEncoder().encode('test-secret'),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 async function signed(b){const m=new TextEncoder().encode(JSON.stringify([b.approvalId,b.binding.keyNumber,b.binding.keySha256,b.billingMode,b.maxAuthorizedUsd,b.expiresAt,b.claimedAt]));const signature=await crypto.subtle.sign('HMAC',signer,m);return {...b,claimProof:Array.from(new Uint8Array(signature),x=>x.toString(16).padStart(2,'0')).join('')}}
 const env={...meteredEnv,GEMINI_DOCUMENT_OCR_ENABLED:'false',GEMINI_DOCUMENT_OCR_FREE_POOL_OPERATOR_CONFIRMED:'false'};
 const request=(body,secret='test-secret')=>new Request('http://gateway/document-scan-synthetic-fixed',{method:'POST',headers:{Authorization:`Bearer ${secret}`,'Content-Type':'application/json'},body:JSON.stringify(body)});
 const old=globalThis.fetch;let calls=0;
 globalThis.fetch=async(url,options)=>{
  calls++;assert.match(url,/gemini-3\.5-flash-lite:generateContent$/);
  assert.equal(options.headers['x-goog-api-key'],'authorized-existing-key');
  const b=JSON.parse(options.body),f=b.contents[0].parts[1].inline_data;
  const hash=await crypto.subtle.digest('SHA-256',Uint8Array.from(Buffer.from(f.data,'base64')));
  assert.equal(Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join(''),'a073af89c3d9912b7f69fe396aab273af43e6a5d052b816d765a33175f926b17');
  assert.equal(b.generationConfig.maxOutputTokens,512);for(const unsupported of ['temperature','topP','topK','candidateCount'])assert.equal(b.generationConfig[unsupported],undefined);
  assert.equal(b.generationConfig.thinkingConfig.thinkingLevel,'MINIMAL');assert.equal(options.redirect,'error');
  return Response.json({...readableFixture,candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({readable:true,text:'F=ma',summary:'Newton second law'})}]}}]});
 };
 try{
  assert.equal((await gateway.fetch(request(auth,'wrong'),env)).status,401);
  assert.equal((await gateway.fetch(request({...auth,projectAuthorized:false}),env)).status,503);
  assert.equal((await gateway.fetch(request({...auth,expiresAt:new Date(Date.now()-60_000).toISOString()}),env)).status,503);
  assert.equal((await gateway.fetch(request(await signed({...auth,binding:{...existingBinding,keyNumber:1}})),env)).status,503);
  assert.equal((await gateway.fetch(request({...auth,billingMode:'paid_bounded',maxAuthorizedUsd:0.0001}),env)).status,503);
  assert.equal(calls,0);
  assert.equal((await gateway.fetch(request(auth),env)).status,503);
  assert.equal((await gateway.fetch(request(await signed({...auth,imageBase64:'untrusted-image-rejected'})),env)).status,400);
  assert.equal(calls,0);
  const ok=await gateway.fetch(request(await signed(auth)),env);assert.equal(ok.status,200);const receipt=await ok.json();
  assert.equal(receipt.outcome,'SYNTHETIC_COMPATIBILITY_PASS');assert.equal(receipt.transcription,'F=ma');assert.equal(receipt.actualStudyCreditsCharged,0);assert.equal(receipt.standardPaidReferenceUsd,.00057);assert.equal(receipt.expectedProviderUsd,0);
  assert.equal((await gateway.fetch(request(await signed(auth)),env)).status,409);assert.equal(calls,1);
 }finally{globalThis.fetch=old}
});
