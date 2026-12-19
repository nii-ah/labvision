import { type FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Heart, Pencil, Trash2, Send } from 'lucide-react';
import {
  discussionService, type DiscussionDetail, type Commentaire,
} from '../../services/discussion.service';
import ForumImage from '../../components/ForumImage';
import { getCurrentUserId, isAdmin } from '../../utils/auth';
import { formatDateHeure, nomAuteur } from '../../utils/forum';

export default function DiscussionDetailPage() {
  const { id } = useParams();
  const discussionId = Number(id);
  const navigate = useNavigate();

  const [discussion, setDiscussion] = useState<DiscussionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [erreur, setErreur] = useState('');
  const [nouveau, setNouveau] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [erreurCommentaire, setErreurCommentaire] = useState('');

  const userId = getCurrentUserId();
  const admin = isAdmin();

  const charger = async () => {
    try {
      setDiscussion(await discussionService.getById(discussionId));
    } catch {
      setErreur('Discussion introuvable.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    charger();
  }, [id]);

  if (loading) return <p className="p-8 text-body">Chargement...</p>;

  if (erreur || !discussion) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <p className="text-[#DC2626]">{erreur || 'Discussion introuvable.'}</p>
        <Link to="/forum" className="btn-secondary mt-4 inline-flex items-center gap-2">
          <ArrowLeft className="w-4 h-4" /> Retour au forum
        </Link>
      </div>
    );
  }

  const estAuteur = userId !== null && discussion.auteur_id === userId;

  const likerSujet = async () => {
    try {
      const r = await discussionService.toggleLike(discussion.id);
      setDiscussion({ ...discussion, deja_like: r.liked ? 1 : 0, nb_likes: r.nb_likes });
    } catch {
      setErreur('Impossible de liker ce sujet.');
    }
  };

  const likerCommentaire = async (c: Commentaire) => {
    try {
      const r = await discussionService.toggleLikeCommentaire(discussion.id, c.id);
      setDiscussion({
        ...discussion,
        commentaires: discussion.commentaires.map((x) =>
          x.id === c.id ? { ...x, deja_like: r.liked ? 1 : 0, nb_likes: r.nb_likes } : x
        ),
      });
    } catch {
      setErreurCommentaire('Impossible de liker ce commentaire.');
    }
  };

  const supprimerSujet = async () => {
    const message = estAuteur
      ? 'Supprimer ce sujet, ses commentaires et ses images ?'
      : 'Supprimer ce sujet par modération ? Les commentaires et images seront supprimés.';
    if (!window.confirm(message)) return;
    try {
      await discussionService.remove(discussion.id, !estAuteur);
      navigate('/forum', { replace: true });
    } catch {
      setErreur('La suppression a échoué.');
    }
  };

  const supprimerCommentaire = async (c: Commentaire) => {
    if (!window.confirm('Supprimer ce commentaire ?')) return;
    try {
      await discussionService.removeCommentaire(discussion.id, c.id);
      setDiscussion({
        ...discussion,
        commentaires: discussion.commentaires.filter((x) => x.id !== c.id),
      });
    } catch {
      setErreurCommentaire('La suppression a échoué.');
    }
  };

  const publier = async (e: FormEvent) => {
    e.preventDefault();
    if (!nouveau.trim()) return;
    setEnvoi(true);
    setErreurCommentaire('');
    try {
      await discussionService.addCommentaire(discussion.id, nouveau.trim());
      setNouveau('');
      await charger();
    } catch (err: any) {
      const data = err?.response?.data;
      setErreurCommentaire(data?.errors?.contenu?.[0] || data?.message || 'Publication impossible.');
    } finally {
      setEnvoi(false);
    }
  };

  const likeClasse = (actif: boolean) =>
    `inline-flex items-center gap-1.5 text-sm font-bold ${actif ? 'text-[#611677]' : 'text-[#6b7280]'}`;

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
        <Link
          to="/forum"
          className="flex items-center gap-2 text-label text-text-secondary hover:text-(--color-primary) mb-6 w-fit"
        >
          <ArrowLeft className="w-4 h-4" />
          Retour au forum
        </Link>

        {/* Sujet */}
        <article className="card mb-8">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="heading-2">{discussion.titre}</h1>
              <p className="text-caption mt-1">
                Par {nomAuteur(discussion.auteur_nom, discussion.auteur_prenom)} ·{' '}
                {formatDateHeure(discussion.created_at)}
                {discussion.edited_at && ' · modifié'}
              </p>
            </div>
            {discussion.domaine_nom && <span className="badge-secondary">{discussion.domaine_nom}</span>}
          </div>

          <p className="text-body whitespace-pre-line">{discussion.contenu}</p>

          {discussion.images.length > 0 && (
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {discussion.images.map((img) => (
                <ForumImage
                  key={img.id}
                  discussionId={discussion.id}
                  imageId={img.id}
                  className="h-36 w-full rounded-[8px]"
                />
              ))}
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] pt-4">
            <button onClick={likerSujet} className={likeClasse(!!discussion.deja_like)}>
              <Heart className={`w-4 h-4 ${discussion.deja_like ? 'fill-[#611677]' : ''}`} />
              {discussion.nb_likes} J'aime
            </button>

            <div className="flex gap-2">
              {estAuteur && (
                <Link
                  to={`/forum/${discussion.id}/modifier`}
                  className="btn-secondary px-3 py-1.5 inline-flex items-center gap-2"
                >
                  <Pencil className="w-4 h-4" /> Modifier
                </Link>
              )}
              {(estAuteur || admin) && (
                <button
                  onClick={supprimerSujet}
                  className="btn-danger px-3 py-1.5 inline-flex items-center gap-2"
                >
                  <Trash2 className="w-4 h-4" /> Supprimer
                </button>
              )}
            </div>
          </div>
        </article>

        {/* Commentaires */}
        <h2 className="heading-3 mb-4">
          {discussion.commentaires.length} réponse{discussion.commentaires.length > 1 ? 's' : ''}
        </h2>

        {erreurCommentaire && <p className="mb-3 text-sm text-[#DC2626]">{erreurCommentaire}</p>}

        <div className="mb-6 space-y-3">
          {discussion.commentaires.length === 0 && (
            <p className="text-body">Aucune réponse pour le moment.</p>
          )}
          {discussion.commentaires.map((c) => (
            <div key={c.id} className="rounded-[12px] border border-[#E5E7EB] bg-bg-alt p-4">
              <div className="mb-1 flex items-center justify-between gap-2">
                <p className="text-caption">
                  <span className="font-bold text-[#2a2a2a]">
                    {nomAuteur(c.auteur_nom, c.auteur_prenom)}
                  </span>{' '}
                  · {formatDateHeure(c.created_at)}
                </p>
                {admin && (
                  <button
                    onClick={() => supprimerCommentaire(c)}
                    title="Supprimer (modération)"
                    className="text-[#DC2626] hover:opacity-70"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              <p className="text-body whitespace-pre-line">{c.contenu}</p>
              <button onClick={() => likerCommentaire(c)} className={`${likeClasse(!!c.deja_like)} mt-2`}>
                <Heart className={`w-4 h-4 ${c.deja_like ? 'fill-[#611677]' : ''}`} />
                {c.nb_likes}
              </button>
            </div>
          ))}
        </div>

        {/* Nouveau commentaire */}
        <form onSubmit={publier} className="card space-y-3">
          <label className="label-ui block" htmlFor="commentaire">Votre réponse</label>
          <textarea
            id="commentaire"
            className="input-base min-h-[100px]"
            value={nouveau}
            onChange={(e) => setNouveau(e.target.value)}
            maxLength={5000}
            required
          />
          <button type="submit" className="btn-primary inline-flex items-center gap-2" disabled={envoi}>
            <Send className="w-4 h-4" />
            {envoi ? 'Publication...' : 'Publier'}
          </button>
        </form>
      </div>
    </div>
  );
}