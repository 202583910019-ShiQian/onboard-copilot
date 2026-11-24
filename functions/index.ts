import { handler } from './handler.ts'

const runtime = globalThis as unknown as { Deno?: { serve(h: (req: Request) => Promise<Response>): void } }
if (runtime.Deno?.serve) {
  runtime.Deno.serve(handler)
}

export { handler }
