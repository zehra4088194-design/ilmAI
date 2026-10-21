# Private AI Gateway

This Node service runs only on Coolify's private Docker network. The public Next.js web container calls it through `http://ai-gateway:8787`; raw provider keys never reach the browser or the web container. Text-only tools use the direct DeepSeek API. Student-answer grading uses Groq first and direct DeepSeek after a failed or invalid response; voice and vision use Gemini.

## Required Coolify variables

- `AI_GATEWAY_SECRET`: shared by the `web` and `ai-gateway` services.
- `LLAMA_CPP_URL`: supplied by Compose as `http://llama:8080/v1`.
- `DEEPSEEK_API_KEY`: direct DeepSeek key for text-only tools.
- Groq is the first grading provider; Gemini remains the voice and vision provider.

## Local model

Compose runs the official ARM64 `llama.cpp` server with `Qwen/Qwen3-4B-GGUF:Q4_K_M`. Its Hugging Face cache is stored in the persistent `llama-cache` volume, so the model is downloaded once rather than on every deployment.

Resource summaries, resource analysis, and tests receive only the resource's attached companion `.txt`. A missing or unreadable TXT returns an error; the application never loads the PDF and sends it through OCR as an AI fallback.

## Provider keys

JSON arrays support up to 20 rotating keys. A singular variable can be used for one key.

| Provider   | Key pool                   | Singular key         |
| ---------- | -------------------------- | -------------------- |
| Groq       | `GROQ_API_KEYS_JSON`       | `GROQ_API_KEY`       |
| xAI Grok   | `GROK_API_KEYS_JSON`       | `GROK_API_KEY`       |
| Anthropic  | `CLAUDE_API_KEYS_JSON`     | `CLAUDE_API_KEY`     |
| OpenAI     | `GPT_API_KEYS_JSON`        | `GPT_API_KEY`        |
| Gemini     | `GEMINI_API_KEYS_JSON`     | `GEMINI_API_KEY`     |
| DeepSeek   | `DEEPSEEK_API_KEYS_JSON`   | `DEEPSEEK_API_KEY`   |
| OpenRouter | _(single key only)_        | `OPENROUTER_API_KEY` |
| OCR.space  | `OCRSPACE_API_KEYS_JSON`   | `OCRSPACE_API_KEY`   |
| Cloudflare | `CLOUDFLARE_API_KEYS_JSON` | `CLOUDFLARE_API_KEY` |

Example pool:

```json
["key-one", "key-two"]
```

## Image generation (`POST /image`)

The Image Generator tool (`/image-generator`) sends `{ prompt, seed }` here and receives
`{ image, mimeType }` with base64 JPEG bytes, so the Cloudflare token stays server-side like
every other provider key. `CLOUDFLARE_ACCOUNT_ID` is also required — `/ready` reports
`providers.cloudflareImage` so a missing secret shows up before a student hits it.

The model accepts only `prompt` (max 2048 characters), `steps` (1-8, default 4) and `seed`;
there is no width or height parameter, so output is always square. Cloudflare's free tier is
10,000 neurons a day for the whole account and one 1024x1024 image costs 19.2 neurons, which
caps the app at roughly 520 images a day. Per-student usage is limited separately by the shared
AI credit wallet in `src/lib/rate-limit`.

## Model overrides

- `GROQ_MINI_MODEL`, `GROQ_MEDIUM_MODEL`, `GROQ_PRO_MODEL`
- `GROK_MINI_MODEL`, `GROK_MEDIUM_MODEL`, `GROK_PRO_MODEL`
- `CLAUDE_MINI_MODEL`, `CLAUDE_MEDIUM_MODEL`, `CLAUDE_PRO_MODEL`
- `GPT_MINI_MODEL`, `GPT_MEDIUM_MODEL`, `GPT_PRO_MODEL`
- `GEMINI_FLASH_MODEL`, `GEMINI_LIVE_MODEL`, `GEMINI_VISION_MODEL`
- `CLOUDFLARE_IMAGE_MODEL` (defaults to `@cf/black-forest-labs/flux-1-schnell`)
- `DEEPSEEK_MINI_MODEL`, `DEEPSEEK_MEDIUM_MODEL`, `DEEPSEEK_PRO_MODEL`
- OpenRouter has no model override: the one `OPENROUTER_API_KEY` tries `openrouter/free`, and retries on `deepseek/deepseek-v4-flash` only when that call errors, times out (30s), is unavailable, or returns nothing usable.
- `LLAMA_CPP_HF_REPO`, `LLAMA_CPP_MODEL`, `LLAMA_CPP_CONTEXT_SIZE`, `LLAMA_CPP_THREADS`, `LLAMA_CPP_TIMEOUT_MS`

Changing a Coolify variable requires redeploying the Compose resource so the private gateway container receives the new environment.

## Image generation (`POST /image`)

`{ prompt, steps?, seed? }` returns `{ image, mimeType, modelUsed }` with the picture as base64. `CLOUDFLARE_ACCOUNT_ID` plus at least one Cloudflare token are required; the prompt is capped at 2048 characters and `steps` at 8, which are the model's own limits. `@cf/black-forest-labs/flux-1-schnell` has no width or height parameter, so every image comes back square.

Cloudflare bills 4.80 neurons per 512x512 tile plus 9.60 per step, so the default square image costs about 57.6 neurons. The free allocation is 10,000 neurons a day for the whole account (resets 00:00 UTC), roughly 170 images, and the Text-to-Image task is capped at 720 requests per minute. Past the free allocation Cloudflare returns HTTP 429 / error 3036. Per-student limits are enforced in the web container through the shared AI credit wallet (`image_generator`), not here.

`GET /health` checks the process. `GET /ready` succeeds when local llama.cpp is configured or a Groq fallback key exists; Coolify uses `/ready` for container health.
