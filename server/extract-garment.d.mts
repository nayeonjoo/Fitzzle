import { IncomingMessage, ServerResponse } from 'node:http';
export function extractHandler(req: IncomingMessage, res: ServerResponse): Promise<void>;
