// Minimal Deno globals for tsc and Vitest (Node). Deno provides the real ones at runtime.
declare namespace Deno {
  function serve(handler: (request: Request) => Response | Promise<Response>): unknown;
  const env: { get(key: string): string | undefined };
}
