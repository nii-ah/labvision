import { createClient } from '@supabase/supabase-js';
import type { Request, Response } from 'express';
import { Readable } from 'stream';

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SECRET_KEY!,
  { auth: { persistSession: false } }
);
const BUCKET = process.env.SUPABASE_BUCKET || 'vision-files';

export interface SendOptions {
  contentType?: string;
  disposition?: string;
}

export interface StorageService {
  uploadFile(relativePath: string, buffer: Buffer, contentType: string): Promise<void>;
  deleteFile(relativePath: string): Promise<void>;
  getPublicUrl(relativePath: string): string;
  sendFile(relativePath: string, req: Request, res: Response, options?: SendOptions): Promise<boolean>;
}

export const supabaseStorageService: StorageService = {
  async uploadFile(relativePath, buffer, contentType) {
    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(relativePath, buffer, { contentType, upsert: false });
    if (error) throw error;
  },

  async deleteFile(relativePath) {
    if (!relativePath) return;
    const { error } = await supabase.storage.from(BUCKET).remove([relativePath]);
    if (error) console.warn('Suppression fichier échouée:', relativePath, error.message);
  },

  getPublicUrl(relativePath) {
    const { data } = supabase.storage.from(BUCKET).getPublicUrl(relativePath);
    return data.publicUrl;
  },

  // Relaie le fichier vers le client. Renvoie false si le fichier n'existe pas
  // (rien n'a alors été écrit dans la réponse, le contrôleur peut répondre 404).
  async sendFile(relativePath, req, res, options) {
    if (!relativePath) return false;

    const headers: Record<string, string> = {};
    if (req.headers.range) headers['range'] = String(req.headers.range);

    const upstream = await fetch(supabaseStorageService.getPublicUrl(relativePath), { headers });
    if (!upstream.ok || !upstream.body) return false;

    res.status(upstream.status);
    for (const name of ['content-type', 'content-length', 'content-range', 'accept-ranges', 'etag']) {
      const value = upstream.headers.get(name);
      if (value) res.setHeader(name, value);
    }
    if (options?.contentType) res.setHeader('Content-Type', options.contentType);
    if (options?.disposition) res.setHeader('Content-Disposition', options.disposition);

    const body = Readable.fromWeb(upstream.body as any);
    res.on('close', () => body.destroy());
    body.pipe(res);
    return true;
  },
};

export const storageService: StorageService = supabaseStorageService;