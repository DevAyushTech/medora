import { createTutorHandler } from './handler.ts'

Deno.serve(createTutorHandler((key) => Deno.env.get(key)))
