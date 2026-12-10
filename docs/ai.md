# AI partner

The AI partner helps with ideas, structure, drafting, dialogue, notes, loglines and creator hooks. Open it from **AI partner** in the Script, AV script and Outline toolbars, the team workspace, or **AI hooks & titles** in Creator studio.

## Simplest setup (free)

1. Get a free Gemini key at [aistudio.google.com](https://aistudio.google.com) → **Get API key** (no card needed), or a free OpenRouter key at [openrouter.ai](https://openrouter.ai) → **Keys**.
2. In Vercel → Settings → Environment Variables, add `GEMINI_API_KEY` (or `OPENROUTER_API_KEY`) and redeploy.

That's all. Signed-in users click **AI partner** and it works; they never see a key. When only one model is connected there is no model picker.

Free tiers are rate-limited, and on Google's free tier prompts may be used to improve Google's products. For private scripts, use a paid tier (Gemini or OpenRouter credits) or Claude (`ANTHROPIC_API_KEY`).

## Users' own accounts (optional)

Under **Your AI accounts** in the AI partner, a writer can connect a provider account. **Connect OpenRouter** uses OpenRouter's OAuth PKCE flow to issue an API key billed to the writer's OpenRouter credits. Writers can also paste an Anthropic, OpenAI, Gemini, Groq or Mistral API key. The browser stores these keys and sends them to SWDR for model discovery. Generation sends only the key for the selected personal account. The server uses the keys for those requests and does not persist them. [OpenRouter OAuth](https://openrouter.ai/docs/guides/overview/auth/oauth)

### Subscription eligibility

- OpenAI's Sign in with ChatGPT supports plan-funded requests for eligible users in approved applications. Hosted or paid SWDR requires OpenAI approval. An OpenAI identity sign-in alone grants no inference permission. There is no subscription connection in SWDR. [Sign in with ChatGPT](https://developers.openai.com/siwc/quickstart) · [Hosted app eligibility](https://developers.openai.com/siwc/token-sharing-open-source)
- Anthropic bills the Claude API through Claude Console. Eligible Max, Ultra and Team plans can redeem separate monthly API credits in Console, usable through the ordinary API account. Anthropic restricts Claude consumer sign-in to its authorized flows. [Claude API credits](https://support.claude.com/en/articles/17154008-monthly-api-credits-for-max-ultra-and-team-plans) · [Anthropic credential use](https://code.claude.com/docs/en/legal-and-compliance#authentication-and-credential-use)
- Google documents API key and OAuth authorization to a Google Cloud project. The project's Google Cloud Billing account handles Gemini API charges. [Gemini API OAuth](https://ai.google.dev/gemini-api/docs/oauth) · [Gemini API billing](https://ai.google.dev/gemini-api/docs/billing)
- Grok's developer API uses a Console API key and credits. SWDR has no built-in Grok subscription connection. [Grok API quickstart](https://docs.grok.com/developers/quickstart)

The SWDR MCP connector lets writers connect their projects to ChatGPT or Claude from inside those applications. Connector authorization grants access to permitted SWDR project tools.

## How it works

**Review request** shows the selected model, whether the workspace or personal provider account pays, and the exact project context and conversation history prepared in the browser. Project context may include the synopsis, characters, outline, selected text and sample pages. **Send to AI** approves this request. SWDR uses the approved model and account for generation, including when a model refuses, times out, or runs out of quota. The provider's data policy applies to submitted content. Drafts from **Continue** and **Dialogue** can be inserted into the script at the cursor and undone like any edit.

The AI partner needs a signed-in account (keys stay on the server and use is counted) and a connected provider. Each account gets `SWDR_AI_DAILY_LIMIT` requests a day (default 60).

## Connect models

Set any of these in the hosting environment (Vercel → Settings → Environment Variables) and redeploy. Each provider that has a key appears in the model picker with the models it offers; free models are marked.

| Provider | Key | Notes |
| --- | --- | --- |
| Claude (Anthropic) | `ANTHROPIC_API_KEY` | Opus 5.5, Sonnet 5.5, Haiku 5.5. Claude Opus 5.5 is the default when present. |
| OpenRouter | `OPENROUTER_API_KEY` | One key for hundreds of models from many labs, including free ones. |
| Groq | `GROQ_API_KEY` | Very fast open models. |
| Google Gemini | `GEMINI_API_KEY` | Gemini through its OpenAI-compatible endpoint. |
| Mistral | `MISTRAL_API_KEY` | |
| OpenAI | `OPENAI_API_KEY` | |
| Your own model | `SWDR_AI_CUSTOM_BASE_URL` (+ `SWDR_AI_CUSTOM_API_KEY`, `SWDR_AI_CUSTOM_LABEL`) | Any OpenAI-compatible server: Ollama, vLLM, LM Studio, Hugging Face, Together, Fireworks. Use this for a fine-tuned model. |

`SWDR_AI_<PROVIDER>_MODELS` limits a workspace provider to the named models. Enter a comma-separated list in a variable such as `SWDR_AI_OPENROUTER_MODELS`. `SWDR_AI_DEFAULT_MODEL` suggests an initial model in the picker. Set it to a value such as `groq:llama-3.3-70b-versatile`.

### Free options

Free tiers change, so check each provider's pricing page, but at the time of writing:

- **OpenRouter** lists free models (their IDs end in `:free`); SWDR marks them **free** in the picker. They are rate-limited.
- **Groq** and **Google AI Studio (Gemini)** offer free API tiers with rate limits.
- **Ollama** is free software that runs open models (Llama, Qwen, Mistral, Gemma) on your own machine or server. The hosted app reaches it through `SWDR_AI_CUSTOM_BASE_URL`, so it must be on a public HTTPS address (a small server, or a tunnel), not only on a laptop.

## Fine-tune a model on your writing

Large hosted models are not usually fine-tuned; SWDR instead gives them your project as context on every request, which keeps them current as the script changes. For a model that has your voice built in, fine-tune an open model:

1. **Export training data.** In the AI partner, choose **Export training data**. Each example asks for a scene from its heading and the scene before it, and answers with your real scene, in the chat JSONL format that Unsloth, Axolotl, Hugging Face, Together, Fireworks and OpenAI fine-tuning accept. More finished scenes make a better model; a few hundred is a good start.
2. **Train.** The cheapest route is a LoRA fine-tune of a small open model (for example Llama or Qwen in the 7–8B range) with Unsloth's free Google Colab notebooks, or Hugging Face AutoTrain.
3. **Serve.** Load the result in Ollama or vLLM on a server, or upload it to Hugging Face, Together or Fireworks.
4. **Connect.** Set `SWDR_AI_CUSTOM_BASE_URL` to its OpenAI-compatible address (for Ollama, `https://your-server/v1`), plus `SWDR_AI_CUSTOM_API_KEY` if it needs one and `SWDR_AI_CUSTOM_LABEL` for its name in the picker, and redeploy.

Training data contains your scripts. Only upload it to services you trust with them.
