import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft, Plus, Search, MessageSquare, Heart, Image as ImageIcon, ChevronLeft, ChevronRight,
} from 'lucide-react';
import { discussionService, type DiscussionResume } from '../../services/discussion.service';
import { getDomaines, type Domaine } from '../../services/ressource.service';
import { formatDateHeure, nomAuteur } from '../../utils/forum';

const LIMIT = 20;

export default function ForumPage() {
  const [discussions, setDiscussions] = useState<DiscussionResume[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [recherche, setRecherche] = useState('');
  const [q, setQ] = useState('');
  const [domaineId, setDomaineId] = useState('');
  const [domaines, setDomaines] = useState<Domaine[]>([]);
  const [loading, setLoading] = useState(true);
  const [erreur, setErreur] = useState('');

  useEffect(() => {
    getDomaines().then(setDomaines).catch(() => {});
  }, []);

  // Recherche : on attend 300 ms après la dernière frappe
  useEffect(() => {
    const t = setTimeout(() => {
      setQ(recherche.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [recherche]);

  useEffect(() => {
    let annule = false;
    setLoading(true);
    setErreur('');
    discussionService
      .getAll({
        q: q || undefined,
        domaine_id: domaineId ? Number(domaineId) : undefined,
        page,
        limit: LIMIT,
      })
      .then((r) => {
        if (annule) return;
        setDiscussions(r.discussions);
        setTotal(r.total);
      })
      .catch(() => !annule && setErreur('Impossible de charger les discussions.'))
      .finally(() => !annule && setLoading(false));
    return () => {
      annule = true;
    };
  }, [q, domaineId, page]);

  const nbPages = Math.max(1, Math.ceil(total / LIMIT));

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
        <div className="mb-8">
          <Link
            to="/home"
            className="flex items-center gap-2 text-label text-text-secondary hover:text-(--color-primary) mb-6 w-fit"
          >
            <ArrowLeft className="w-4 h-4" />
            Retour à l'accueil
          </Link>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="heading-1">Forum</h1>
              <p className="text-body mt-2">Échangez avec la communauté du FabLab Lab'Vision.</p>
            </div>
            <Link to="/forum/nouveau" className="btn-primary inline-flex items-center gap-2">
              <Plus className="w-4 h-4" /> Nouveau sujet
            </Link>
          </div>
        </div>

        <div className="mb-6 flex flex-wrap gap-3">
          <div className="relative w-full max-w-md">
            <Search className="absolute left-3 top-1/2 w-4 h-4 -translate-y-1/2 text-[#7a969f]" />
            <input
              type="text"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Rechercher dans les titres..."
              className="input-base pl-10"
            />
          </div>
          <select
            className="input-base w-full sm:w-56"
            value={domaineId}
            onChange={(e) => {
              setDomaineId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Tous les domaines</option>
            {domaines.map((d) => (
              <option key={d.id} value={d.id}>{d.nom}</option>
            ))}
          </select>
        </div>

        {erreur && <p className="mb-4 text-sm text-[#DC2626]">{erreur}</p>}

        <div className={`space-y-3 ${loading ? 'opacity-60' : ''}`}>
          {!loading && discussions.length === 0 && !erreur && (
            <div className="card text-center">
              <p className="text-body">
                {q || domaineId ? 'Aucune discussion ne correspond.' : 'Aucune discussion pour le moment. Lancez la première !'}
              </p>
            </div>
          )}

          {discussions.map((d) => (
            <Link
              key={d.id}
              to={`/forum/${d.id}`}
              className="card block transition-shadow hover:shadow-[0_4px_12px_rgba(0,0,0,0.10)]"
            >
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <h2 className="heading-3">{d.titre}</h2>
                {d.domaine_nom && <span className="badge-secondary">{d.domaine_nom}</span>}
              </div>
              <p className="text-body mb-3 line-clamp-2">{d.extrait}</p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption">
                <span>
                  Par {nomAuteur(d.auteur_nom, d.auteur_prenom)} · activité le{' '}
                  {formatDateHeure(d.derniere_activite)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MessageSquare className="w-3 h-3" /> {d.nb_reponses}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Heart className={`w-3 h-3 ${d.deja_like ? 'fill-[#611677] text-[#611677]' : ''}`} />
                  {d.nb_likes}
                </span>
                {d.nb_images > 0 && (
                  <span className="inline-flex items-center gap-1">
                    <ImageIcon className="w-3 h-3" /> {d.nb_images}
                  </span>
                )}
              </div>
            </Link>
          ))}
        </div>

        {nbPages > 1 && (
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              className="btn-secondary px-3 py-2"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-body">Page {page} / {nbPages}</span>
            <button
              className="btn-secondary px-3 py-2"
              disabled={page >= nbPages}
              onClick={() => setPage((p) => p + 1)}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}