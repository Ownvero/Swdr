# AI partner

Open **AI partner** from Write, AV script, Outline or a team project. Creator studio calls it **AI hooks & titles**. Writing, script reports, continuity checks and project storage work without a model.

## Working with the writers’ room

Choose the task, then a reader. The Script Editor looks for playable action and scene turns. The Story Analyst follows structure and payoffs. The Character Editor checks choices against past actions. The Dialogue Editor compares voices. The Continuity Editor checks timing, possessions and knowledge. These are directions for the one selected model. Each send runs one perspective.

Use **Scene notes** for a critique or **Script coverage** for a report on the material shared. The browser assembles the text, calculates dialogue and location counts, resolves the reveal boundary and looks up approved story facts. It associates each supplied reference with a manuscript line on the device.

| Source material | What leaves the device after confirmation |
| --- | --- |
| Project in scope | The approved canon available at this point, scene, linked beats, a short voice sample and script statistics. For AV or creator projects, the script or brief may be included. |
| Script in scope | Numbered passages in the chosen document through the current scene, or the visible document if there is no caret. Excerpts stop at 50,000 characters and indicate omissions. |
| Current scene only | The active scene excerpt and any valid selection within it. |
| Selection only | The selected passage, if every line is visible. |
| No project text | The writer’s direction and any reviewed conversation for that request. |

Changing source material clears the earlier conversation. Explicit season, episode, act, sequence, scene and reveal filters apply before text or citations are assembled. Writer notes, portrait files, internal IDs and privately stored biography fields stay out of generated context. Review free text yourself for spoilers, rights and sensitive information. The model receives manuscript excerpts as delimited data in the user message. It has no editing or tool permissions here. A matching citation opens the referenced passage. Check that the passage actually supports the observation. SWDR flags references outside the supplied set.

Use **Review request** to see the provider, payer, response limit, direction, project text and any conversation history. **Send to AI** is the only generation action. An answer stays separate from the document. For a scene or dialogue draft, compare the suggestion against the source and untick any passages you want to leave out. **Insert into script** adds the rest after the current element or dual-dialogue pair, or at the end without a caret. Use the editor’s **Undo** to remove that insertion as one step. Outline suggestions can be selected individually and removed with **Undo addition** before leaving the dialog. Changed source text blocks an outdated insertion. **Reject suggestion** clears the response. Give feedback in the follow-up field and review the new request before sending.

SWDR does not start training. A provider may retain or use submitted text under its own terms. Use a provider and account whose terms cover the material, or run a private compatible service.

## Connecting a provider

1. Get a free Gemini key at [aistudio.google.com](https://aistudio.google.com) → **Get API key** (no card needed), or a free OpenRouter key at [openrouter.ai](https://openrouter.ai) → **Keys**.
2. In Vercel → Settings → Environment Variables, add `GEMINI_API_KEY` (or `OPENROUTER_API_KEY`) and redeploy.

Signed-in users can choose the connected models without receiving a workspace key. A single model appears at review without a separate picker.

Free tiers can be rate-limited and may allow providers to train on prompts. Check the account’s current terms before sharing any manuscript.

## Users' own accounts (optional)

Under **Your AI accounts** in the AI partner, a writer can connect a provider account. **Connect OpenRouter** uses OpenRouter's OAuth PKCE flow to issue an API key billed to the writer's OpenRouter credits. Writers can also paste an Anthropic, OpenAI, Gemini, xAI, Groq or Mistral API key. The browser stores these keys and sends them to SWDR for model discovery. Generation sends only the key for the selected personal account. The server uses the keys for those requests and does not persist them. [OpenRouter OAuth](https://openrouter.ai/docs/guides/overview/auth/oauth)

### Subscription eligibility

- OpenAI's Sign in with ChatGPT supports plan-funded requests for eligible users in approved applications. Hosted or paid SWDR requires OpenAI approval. An OpenAI identity sign-in alone grants no inference permission. There is no subscription connection in SWDR. [Sign in with ChatGPT](https://developers.openai.com/siwc/quickstart) · [Hosted app eligibility](https://developers.openai.com/siwc/token-sharing-open-source)
- Anthropic bills the Claude API through Claude Console. Eligible Max, Ultra and Team plans can redeem separate monthly API credits in Console, usable through the ordinary API account. Anthropic restricts Claude consumer sign-in to its authorized flows. [Claude API credits](https://support.claude.com/en/articles/17154008-monthly-api-credits-for-max-ultra-and-team-plans) · [Anthropic credential use](https://code.claude.com/docs/en/legal-and-compliance#authentication-and-credential-use)
- Google documents API key and OAuth authorization to a Google Cloud project. The project's Google Cloud Billing account handles Gemini API charges. [Gemini API OAuth](https://ai.google.dev/gemini-api/docs/oauth) · [Gemini API billing](https://ai.google.dev/gemini-api/docs/billing)
- Grok's developer API uses a Console API key and credits. SWDR has no built-in Grok subscription connection. [Grok API quickstart](https://docs.grok.com/developers/quickstart)

The SWDR MCP connector lets writers connect their projects to ChatGPT or Claude from inside those applications. Connector authorization grants access to permitted SWDR project tools.

## Limits and costs

The response selector limits the requested output to 512, 1,024, 2,048, 4,096 or 8,192 tokens. The initial limit is 2,048. SWDR never switches to a different model or payer on refusal, delay or quota exhaustion. Account request counts reset daily at midnight UTC. The workspace defaults are 10 requests for Free and 150 for Pro. Set `SWDR_AI_DAILY_LIMIT` and `SWDR_AI_PRO_LIMIT` to configure these. With billing disabled everyone has Pro limits. Requests using personal keys share the daily request counter and have a ceiling of 500.

An operator can additionally enable spending reservations per account by setting both variables on the server. For example, these illustrative amounts allow up to 100 cents in reservations each day.

```dotenv
SWDR_AI_DAILY_CENTS=100
SWDR_AI_RESERVATIONS={"custom:house-voice":5,"mine-openrouter:example-model":10}
```

Use exact provider and model IDs, including the `mine-` prefix for a personal key. Set each integer reservation to cover the largest allowed request at the provider’s current rate, including input text, history, reasoning, output and any fees. A zero daily budget blocks all generation. An absent model entry blocks that model when the budget is enabled. PostgreSQL updates reservations and request counts atomically before the provider call. Failed or interrupted calls still use their reservation. The dialog shows available funds at the last model lookup and the server checks again on send. The ledger uses configured amounts, so set a hard billing limit with the provider as well. Without `SWDR_AI_DAILY_CENTS`, only request and output limits apply.

## Connect models

Set any of these in the hosting environment (Vercel → Settings → Environment Variables) and redeploy. Each provider that has a key appears in the model picker with the models it offers; free models are marked.

| Provider | Key | Notes |
| --- | --- | --- |
| Claude (Anthropic) | `ANTHROPIC_API_KEY` | Opus 5.5, Sonnet 5.5, Haiku 5.5. Claude Opus 5.5 is the default when present. |
| OpenRouter | `OPENROUTER_API_KEY` | One key for hundreds of models from many labs, including free ones. |
| Grok (xAI) | `XAI_API_KEY` | OpenAI-compatible chat through `https://api.x.ai/v1`. Set `SWDR_AI_XAI_MODELS` for a model allowlist. |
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
- **Ollama** is free software that runs open models (Llama, Qwen, Mistral, Gemma) on your own machine or server. Point `SWDR_AI_CUSTOM_BASE_URL` to its OpenAI-compatible endpoint on the server running the private workspace, such as `http://127.0.0.1:11434/v1` for a colocated Ollama process. A remotely hosted workspace needs its own authorised network path. Keep the inference service private.

## Fine-tune a model on your writing

A writer who owns the necessary rights can export local examples for a separate training workflow. Whole-project export requires an unrestricted view and export permission.

1. In the AI partner, choose **Export training data**. Each example asks for a scene from its heading and the scene before it, and answers with your real scene, in the chat JSONL format that Unsloth, Axolotl, Hugging Face, Together, Fireworks and OpenAI fine-tuning accept. More finished scenes make a better model; a few hundred is a good start.
2. Consider a LoRA fine-tune of a small open model (for example Llama or Qwen in the 7–8B range) with Unsloth's free Google Colab notebooks, or Hugging Face AutoTrain.
3. Load the result in Ollama or vLLM on a server, or upload it to Hugging Face, Together or Fireworks.
4. Set `SWDR_AI_CUSTOM_BASE_URL` to its OpenAI-compatible address (for Ollama, `https://your-server/v1`), plus `SWDR_AI_CUSTOM_API_KEY` if it needs one and `SWDR_AI_CUSTOM_LABEL` for its name in the picker, and redeploy.

Training data contains your scripts. Only upload it to services you trust with them.

## Verification boundary

The automated fixtures use a local stand-in for an OpenAI-compatible stream, a disposable PostgreSQL database and fake account keys. They exercise request review and cancellation, provider selection and billing identity, selective acceptance, undo, feedback, rejection, scope and budget enforcement. Live provider terms, model compatibility, actual cost and answer quality require separate acceptance.
