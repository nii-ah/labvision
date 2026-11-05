import { z } from 'zod';

export const idParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const imageParamSchema = z.object({
  id: z.coerce.number().int().positive(),
  imageId: z.coerce.number().int().positive(),
});

export const commentaireParamSchema = z.object({
  id: z.coerce.number().int().positive(),
  commentaireId: z.coerce.number().int().positive(),
});

export const listQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  domaine_id: z.coerce.number().int().positive().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

// "" (champ vidé) devient null ; absent reste undefined (non modifié)
const domaineOpt = z
  .union([z.literal(''), z.coerce.number().int().positive()])
  .optional()
  .transform((v) => (v === '' ? null : v));

// Liste d'ids envoyée en JSON dans un champ multipart : "[1,2]"
const idsJson = z
  .string()
  .optional()
  .transform((s, ctx) => {
    if (!s) return [] as number[];
    try {
      const r = z.array(z.number().int().positive()).safeParse(JSON.parse(s));
      if (!r.success) throw new Error();
      return r.data;
    } catch {
      ctx.addIssue({ code: 'custom', message: 'Liste invalide' });
      return z.NEVER;
    }
  });

export const createDiscussionSchema = z.object({
  titre: z.string().trim().min(3, 'Titre trop court').max(200),
  contenu: z.string().trim().min(1, 'Le contenu est obligatoire').max(10000),
  domaine_id: domaineOpt,
});

export const updateDiscussionSchema = z.object({
  titre: z.string().trim().min(3).max(200).optional(),
  contenu: z.string().trim().min(1).max(10000).optional(),
  domaine_id: domaineOpt,
  supprimer_image_ids: idsJson,
});

export const createCommentaireSchema = z.object({
  contenu: z.string().trim().min(1, 'Le commentaire est vide').max(5000),
});