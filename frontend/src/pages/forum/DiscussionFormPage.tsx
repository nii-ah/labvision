import { type ChangeEvent, type FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Upload, X, Save } from 'lucide-react';
import { discussionService, type ImageDiscussion } from '../../services/discussion.service';
import { getDomaines, type Domaine } from '../../services/ressource.service';
import ForumImage from '../../components/ForumImage';
import { getCurrentUserId } from '../../utils/auth';

const MAX_IMAGES = 5;
const TAILLE_MAX = 5 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export default function DiscussionFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const edition = !!id;
  const discussionId = Number(id);

  const [titre, setTitre] = useState('');
  const [contenu, setContenu] = useState('');
  const [domaineId, setDomaineId] = useState('');
  const [domaines, setDomaines] = useState<Domaine[]>([]);
  const [imagesExistantes, setImagesExistantes] = useState<ImageDiscussion[]>([]);
  const [aSupprimer, setASupprimer] = useState<number[]>([]);
  const [nouvelles, setNouvelles] = useState<File[]>([]);

  const [loading, setLoading] = useState(edition);
  const [envoi, setEnvoi] = useState(false);
  const [erreurs, setErreurs] = useState<Record<string, string[]>>({});
  const [erreurGlobale, setErreurGlobale] = useState('');

  useEffect(() => {
    getDomaines().then(setDomaines).catch(() => {});
  }, []);

  useEffect(() => {
    if (!edition) return;
    (async () => {
      try {
        const d = await discussionService.getById(discussionId);
        if (d.auteur_id !== getCurrentUserId()) {
          setErreurGlobale('Vous ne pouvez modifier que vos propres sujets.');
          return;
        }
        setTitre(d.titre);
        setContenu(d.contenu);
        setDomaineId(d.domaine_id ? String(d.domaine_id) : '');
        setImagesExistantes(d.images);
      } catch {
        setErreurGlobale('Discussion introuvable.');
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const imagesConservees = imagesExistantes.filter((i) => !aSupprimer.includes(i.id));
  const total = imagesConservees.length + nouvelles.length;

  const ajouterFichiers = (e: ChangeEvent<HTMLInputElement>) => {
    const choisis = Array.from(e.target.files ?? []);
    e.target.value = '';
    setErreurGlobale('');

    const valides: File[] = [];
    for (const f of choisis) {
      if (!TYPES.includes(f.type)) {
        setErreurGlobale(`« ${f.name} » : seuls JPEG, PNG et WebP sont acceptés.`);
        continue;
      }
      if (f.size > TAILLE_MAX) {
        setErreurGlobale(`« ${f.name} » dépasse 5 Mo.`);
        continue;
      }
      valides.push(f);
    }

    const place = MAX_IMAGES - total;
    if (valides.length > place) {
      setErreurGlobale(`Maximum ${MAX_IMAGES} images par sujet.`);
    }
    setNouvelles((prev) => [...prev, ...valides.slice(0, Math.max(0, place))]);
  };

  const soumettre = async (e: FormEvent) => {
    e.preventDefault();
    setErreurs({});
    setErreurGlobale('');
    setEnvoi(true);

    const input = {
      titre,
      contenu,
      domaine_id: domaineId,
      nouvellesImages: nouvelles,
      supprimerImageIds: aSupprimer,
    };

    try {
      if (edition) {
        await discussionService.update(discussionId, input);
        navigate(`/forum/${discussionId}`, { replace: true });
      } else {
        const nouvelId = await discussionService.create(input);
        navigate(`/forum/${nouvelId}`, { replace: true });
      }
    } catch (err: any) {
      const data = err?.response?.data;
      if (data?.errors) setErreurs(data.errors);
      setErreurGlobale(data?.message || 'Une erreur est survenue.');
    } finally {
      setEnvoi(false);
    }
  };

  if (loading) return <p className="p-8 text-body">Chargement...</p>;

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10">
        <Link
          to={edition ? `/forum/${discussionId}` : '/forum'}
          className="flex items-center gap-2 text-label text-text-secondary hover:text-(--color-primary) mb-6 w-fit"
        >
          <ArrowLeft className="w-4 h-4" />
          {edition ? 'Retour au sujet' : 'Retour au forum'}
        </Link>

        <h1 className="heading-1 mb-6">{edition ? 'Modifier le sujet' : 'Nouveau sujet'}</h1>

        {erreurGlobale && <p className="mb-4 text-sm text-[#DC2626]">{erreurGlobale}</p>}

        <form onSubmit={soumettre} className="card space-y-5">
          <div>
            <label className="label-ui mb-1 block" htmlFor="titre">Titre *</label>
            <input
              id="titre"
              className="input-base"
              value={titre}
              onChange={(e) => setTitre(e.target.value)}
              maxLength={200}
              required
            />
            {erreurs.titre && <p className="mt-1 text-xs text-[#DC2626]">{erreurs.titre[0]}</p>}
          </div>

          <div>
            <label className="label-ui mb-1 block" htmlFor="domaine">Domaine (optionnel)</label>
            <select
              id="domaine"
              className="input-base"
              value={domaineId}
              onChange={(e) => setDomaineId(e.target.value)}
            >
              <option value="">Aucun domaine</option>
              {domaines.map((d) => (
                <option key={d.id} value={d.id}>{d.nom}</option>
              ))}
            </select>
            {erreurs.domaine_id && (
              <p className="mt-1 text-xs text-[#DC2626]">{erreurs.domaine_id[0]}</p>
            )}
          </div>

          <div>
            <label className="label-ui mb-1 block" htmlFor="contenu">Contenu *</label>
            <textarea
              id="contenu"
              className="input-base min-h-[160px]"
              value={contenu}
              onChange={(e) => setContenu(e.target.value)}
              maxLength={10000}
              required
            />
            {erreurs.contenu && <p className="mt-1 text-xs text-[#DC2626]">{erreurs.contenu[0]}</p>}
          </div>

          {/* Images */}
          <div>
            <p className="label-ui mb-2">Images (optionnel, {total}/{MAX_IMAGES})</p>

            {(imagesConservees.length > 0 || nouvelles.length > 0) && (
              <div className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {imagesConservees.map((img) => (
                  <div key={img.id} className="relative">
                    <ForumImage
                      discussionId={discussionId}
                      imageId={img.id}
                      className="h-28 w-full rounded-[8px]"
                    />
                    <button
                      type="button"
                      onClick={() => setASupprimer((p) => [...p, img.id])}
                      title="Retirer"
                      className="absolute right-1 top-1 rounded-full bg-white p-1 shadow"
                    >
                      <X className="w-4 h-4 text-[#DC2626]" />
                    </button>
                  </div>
                ))}

                {nouvelles.map((f, i) => (
                  <div key={`${f.name}-${i}`} className="relative">
                    <img
                      src={URL.createObjectURL(f)}
                      alt={f.name}
                      className="h-28 w-full rounded-[8px] object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setNouvelles((p) => p.filter((_, k) => k !== i))}
                      title="Retirer"
                      className="absolute right-1 top-1 rounded-full bg-white p-1 shadow"
                    >
                      <X className="w-4 h-4 text-[#DC2626]" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {erreurs.supprimer_image_ids && (
              <p className="mb-2 text-xs text-[#DC2626]">{erreurs.supprimer_image_ids[0]}</p>
            )}

            {total < MAX_IMAGES && (
              <label className="btn-teal inline-flex cursor-pointer items-center gap-2">
                <Upload className="w-4 h-4" /> Ajouter des images
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp"
                  multiple
                  className="hidden"
                  onChange={ajouterFichiers}
                />
              </label>
            )}
            <p className="mt-2 text-caption">JPEG, PNG ou WebP, 5 Mo maximum par image.</p>
          </div>

          <div className="flex gap-3">
            <button type="submit" className="btn-primary inline-flex items-center gap-2" disabled={envoi}>
              <Save className="w-4 h-4" />
              {envoi ? 'Enregistrement...' : edition ? 'Enregistrer' : 'Publier'}
            </button>
            <Link to={edition ? `/forum/${discussionId}` : '/forum'} className="btn-secondary">
              Annuler
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}