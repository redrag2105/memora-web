import { resolveServerApiBaseUrl } from "@/lib/api-base";

/**
 * Injects runtime `API_BASE_URL` so browser code uses the deploy env.
 * Must render before client components that call the API.
 */
export function ApiBaseScript() {
  const apiBase = resolveServerApiBaseUrl();

  return (
    <script
      dangerouslySetInnerHTML={{
        __html: `window.__BIORING_API_BASE_URL__=${JSON.stringify(apiBase)};`,
      }}
    />
  );
}
