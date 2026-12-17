import { Auth } from './auth.js?v=0.6.12';
import { normalizePlan } from '../modules/preparation/model.js?v=0.6.12';
function validate(response){
 if(!response||!Number.isInteger(response.revision)||response.revision<1||typeof response.updated_at!=='string')throw new Error('Réponse de planning incorrecte.');
 return {...response,document:normalizePlan(response.document)};
}
export const loadPlan=async()=>validate(await Auth.rpc('loulous_plan_get'));
export const savePlan=async(document,revision)=>validate(await Auth.rpc('loulous_plan_save',{p_document:normalizePlan(document),p_revision:revision}));
export function planError(e){
 if(e?.code==='PLAN_CONFLICT')return 'Une autre personne a enregistré une modification. Recharge le carnet avant de réessayer ; aucune donnée n’a été écrasée.';
 if(e?.status===403||e?.status===401)return 'Accès refusé ou session expirée.';
 if(e?.status===404)return 'Migration SQL v0.5.0 manquante.';
 if(e?.status)return 'Enregistrement ou lecture non validé par le serveur ('+e.status+(e.code?' · '+e.code:'')+').';
 return e?.message||'Connexion indisponible.';
}
