export function readable(e){
  if(e?.code?.includes('INVITATION'))return 'Invitation invalide, expirée, épuisée ou révoquée.';
  if(e?.status===403||e?.code==='ACCESS_DENIED')return 'Accès refusé par le serveur.';
  if(e?.status===401||e?.status===400)return 'Connexion ou opération refusée. Vérifie les informations.';
  if(e?.status===429)return 'Trop de tentatives. Réessaie plus tard.';
  if(e?.status===404)return 'Module SQL introuvable. Vérifie que la migration v0.3.0 est installée.';
  return 'Service indisponible ou opération non validée. Réessaie.';
}
