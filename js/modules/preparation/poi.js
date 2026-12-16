// Les 26 catégories du cahier des charges et les 5 anciennes conservées.
export const POI_CATEGORIES=Object.freeze({
 monument:'Monuments et patrimoine',musee:'Musées',parc_national:'Parcs nationaux',nature:'Paysages naturels',plage:'Plages',point_vue:'Points de vue',hebergement:'Hébergements',fast_food:'Fast-foods',supermarche:'Supermarchés',shopping:'Shopping et outlets',station_service:'Stations-service',parking:'Parkings',aeroport:'Aéroports',gare:'Gares et transports',toilettes:'Toilettes publiques',sante:'Pharmacies et hôpitaux',tournage:'Lieux de tournage',gta_v:'Lieux GTA V',twilight:'Lieux Twilight',route_66:'Route 66',insolite:'Curiosités insolites',historique:'Lieux historiques',photo:'Spots photo et golden hour',loisir:'Activités et parcs de loisirs',souvenir:'Souvenirs personnels',autre:'Autres lieux personnalisés'
});
export const LEGACY_CATEGORIES=Object.freeze({visite:'Visite (ancienne catégorie)',culture:'Culture (ancienne catégorie)',restaurant:'Restaurant (ancienne catégorie)',transport:'Transport (ancienne catégorie)',pratique:'Pratique (ancienne catégorie)'});
export const ALL_CATEGORIES=Object.freeze({...POI_CATEGORIES,...LEGACY_CATEGORIES});
export const VISIT_STATUSES=Object.freeze({a_etudier:'À étudier',planifie:'Planifié',reserve:'Réservé',visite:'Visité',annule:'Annulé'});
export const MARKER_SYMBOLS=Object.freeze({auto:'Automatique',star:'★ Étoile',pin:'⌖ Repère',heart:'♥ Cœur',camera:'▣ Photo',flag:'⚑ Drapeau',diamond:'◆ Losange'});
export const MARKER_COLORS=Object.freeze({auto:'Automatique',teal:'Turquoise',blue:'Bleu',green:'Vert',orange:'Orange',purple:'Violet',red:'Rouge'});
export const POI_DEFAULTS=Object.freeze({description:'',history:'',anecdotes:'',practical:'',opening_hours:'',price:'',visit_duration:'',reservation_url:'',source:'',verified_at:'',visit_status:'a_etudier',favorite:'non',marker_symbol:'auto',marker_color:'auto'});
export const POI_LIMITS=Object.freeze({description:2000,history:3000,anecdotes:2000,practical:1500,opening_hours:500,price:250,visit_duration:120,reservation_url:500,source:500,verified_at:10,visit_status:20,favorite:3,marker_symbol:20,marker_color:20});
export const POI_GLYPHS=Object.freeze({monument:'🏛',musee:'▣',parc_national:'▲',nature:'▲',plage:'☀',point_vue:'◉',hebergement:'⌂',fast_food:'●',supermarche:'▤',shopping:'■',station_service:'⛽',parking:'P',aeroport:'✈',gare:'↔',toilettes:'WC',sante:'+',tournage:'▶',gta_v:'G',twilight:'☾',route_66:'66',insolite:'?',historique:'◈',photo:'▣',loisir:'★',souvenir:'♥',autre:'•',visite:'⌖',culture:'▣',restaurant:'●',transport:'↔',pratique:'+'});
export const customGlyph=p=>p.marker_symbol&&p.marker_symbol!=='auto'?MARKER_SYMBOLS[p.marker_symbol]?.split(' ')[0]:null;
export function isDate(value){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||value.startsWith('0000-'))return false;
 const d=new Date(value+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value;
}
export function normalizedSearch(s){return String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase()}
export function matchesPlace(p,q){return normalizedSearch([p.name,p.city,p.state,p.address,p.notes,p.description,p.history,p.anecdotes,ALL_CATEGORIES[p.category]].filter(Boolean).join(' ')).includes(normalizedSearch(q))}
