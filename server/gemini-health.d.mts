import { IncomingMessage, ServerResponse } from 'node:http';
export function geminiHealth(req: IncomingMessage, res: ServerResponse): Promise<void>;
