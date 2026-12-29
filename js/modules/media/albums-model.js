export const THEMES=['Seattle et Washington','Las Vegas et Nevada','Los Angeles et Hollywood','San Francisco et la baie','Route 66','Déserts','Forêts et montagnes','Plages et Pacifique','Parcs nationaux','GTA V','Twilight','Lieux de tournage','Architecture américaine','Voitures américaines','Plaques d’immatriculation','Gastronomie','France / USA','Insolite','Golden hour','Lever de soleil','Faune et flore','Famille','Hébergements','Shopping'];
export const PAGE_SIZE=24;
export function queryData(filters,offset=0){return {...filters,offset:Math.max(0,Math.floor(offset/PAGE_SIZE)*PAGE_SIZE)};}
export function metadataData(item,values){return {media:item.id,revision:item.revision,caption:values.caption.trim(),city:values.city.trim(),region:values.region.trim(),photographer:values.photographer.trim(),shot_day:values.shot_day,theme:values.theme,favorite:!!values.favorite,rating:Number(values.rating)};}
export function nextOffset(offset,total){return offset+PAGE_SIZE<total?offset+PAGE_SIZE:offset;}
export function selectionData(album,ids){return {album,ids:[...new Set(ids)].slice(0,PAGE_SIZE)};}
