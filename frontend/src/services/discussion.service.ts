import api from './api';

export interface DiscussionResume {
  id: number;
  titre: string;
  extrait: string;
  domaine_id: number | null;
  domaine_nom: string | null;
  auteur_id: number | null;
  auteur_nom: string | null;
  auteur_prenom: string | null;
  derniere_activite: string;
  created_at: string;
  edited_at: string | null;
  nb_reponses: number;
  nb_likes: number;
  nb_images: number;
  deja_like: 0 | 1;
}

export interface Commentaire {
  id: number;
  contenu: string;
  created_at: string;
  auteur_id: number | null;
  auteur_nom: string | null;
  auteur_prenom: string | null;
  nb_likes: number;
  deja_like: 0 | 1;
}

export interface ImageDiscussion {
  id: number;
  mime_type: string | null;
  taille: number | null;
}

export interface DiscussionDetail {
  id: number;
  titre: string;
  contenu: string;
  domaine_id: number | null;
  domaine_nom: string | null;
  auteur_id: number | null;
  auteur_nom: string | null;
  auteur_prenom: string | null;
  derniere_activite: string;
  created_at: string;
  edited_at: string | null;
  nb_likes: number;
  deja_like: 0 | 1;
  images: ImageDiscussion[];
  commentaires: Commentaire[];
}

export interface ListeResponse {
  discussions: DiscussionResume[];
  total: number;
  page: number;
  limit: number;
}

export interface DiscussionInput {
  titre: string;
  contenu: string;
  domaine_id: string; // "" = aucun
  nouvellesImages: File[];
  supprimerImageIds?: number[];
}

const multipart = { headers: { 'Content-Type': 'multipart/form-data' } };

export const discussionService = {
  async getAll(params: { q?: string; domaine_id?: number; page?: number; limit?: number }): Promise<ListeResponse> {
    const { data } = await api.get('/discussions', { params });
    return data;
  },

  async getById(id: number): Promise<DiscussionDetail> {
    const { data } = await api.get(`/discussions/${id}`);
    return data.discussion;
  },

  async create(input: DiscussionInput): Promise<number> {
    const form = new FormData();
    form.append('titre', input.titre);
    form.append('contenu', input.contenu);
    if (input.domaine_id) form.append('domaine_id', input.domaine_id);
    input.nouvellesImages.forEach((f) => form.append('images', f));
    const { data } = await api.post('/discussions', form, multipart);
    return data.discussionId;
  },

  async update(id: number, input: DiscussionInput): Promise<void> {
    const form = new FormData();
    form.append('titre', input.titre);
    form.append('contenu', input.contenu);
    form.append('domaine_id', input.domaine_id); // "" vide le domaine
    form.append('supprimer_image_ids', JSON.stringify(input.supprimerImageIds ?? []));
    input.nouvellesImages.forEach((f) => form.append('images', f));
    await api.patch(`/discussions/${id}`, form, multipart);
  },

  // Auteur : route normale ; admin non auteur : route de modération
  async remove(id: number, moderation: boolean): Promise<void> {
    await api.delete(`/discussions/${id}${moderation ? '/moderation' : ''}`);
  },

  async toggleLike(id: number): Promise<{ liked: boolean; nb_likes: number }> {
    const { data } = await api.post(`/discussions/${id}/like`);
    return data;
  },

  async addCommentaire(id: number, contenu: string): Promise<void> {
    await api.post(`/discussions/${id}/commentaires`, { contenu });
  },

  async removeCommentaire(id: number, commentaireId: number): Promise<void> {
    await api.delete(`/discussions/${id}/commentaires/${commentaireId}`);
  },

  async toggleLikeCommentaire(id: number, commentaireId: number): Promise<{ liked: boolean; nb_likes: number }> {
    const { data } = await api.post(`/discussions/${id}/commentaires/${commentaireId}/like`);
    return data;
  },

  // Une balise <img> n'envoie pas le JWT : blob via Axios
  async getImageBlob(id: number, imageId: number): Promise<Blob> {
    const res = await api.get(`/discussions/${id}/images/${imageId}`, { responseType: 'blob' });
    return res.data;
  },
};