AI Planning integration

1. Create a `.env` file at project root and set your Gemini key:

```
GEMINI_API_KEY=AIza...your-key...
```

2. The app already loads environment variables via `dotenv` in `app.js`.
3. The AI planning service (`services/generatePlanning.js`) will fail with a clear error if the key is not set.

Notes:
- This project now uses Google Gemini only for AI planning.
- No extra npm package is required because the service uses the Gemini REST API through built-in `fetch`.

Security note: Never commit your `.env` to source control. Use `.env.example` as a template.
