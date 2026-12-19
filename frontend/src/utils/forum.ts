export const nomAuteur = (nom?: string | null, prenom?: string | null): string =>
  nom || prenom ? `${prenom ?? ''} ${nom ?? ''}`.trim() : 'Utilisateur supprimé';

export const formatDateHeure = (s: string): string =>
  new Date(s).toLocaleString('fr-FR', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });