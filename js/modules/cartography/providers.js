// Adaptateur unique : aucun secret ni jeton de compte n'est transmis au fournisseur.
export const styles=Object.freeze({
 topographic:{label:'Topographique (à venir)',actual:'Routière — Liberty',url:'https://tiles.openfreemap.org/styles/liberty'},
 road:{label:'Routière — Liberty',actual:'Routière — Liberty',url:'https://tiles.openfreemap.org/styles/liberty'},
 minimal:{label:'Minimaliste — Positron',actual:'Minimaliste — Positron',url:'https://tiles.openfreemap.org/styles/positron'},
 bright:{label:'Claire — Bright',actual:'Claire — Bright',url:'https://tiles.openfreemap.org/styles/bright'},
 dark:{label:'Sombre — Dark',actual:'Sombre — Dark',url:'https://tiles.openfreemap.org/styles/dark'}
});
export const styleChoices=Object.entries(styles).map(([k,v])=>[k,v.label]);
export const MAPLIBRE_VERSION='5.6.0';
let loading;
function resource(tag,props){
 return new Promise((resolve,reject)=>{
  const el=document.createElement(tag);Object.assign(el,props);
  const timeout=setTimeout(()=>{el.remove();reject(new Error('Délai de chargement dépassé.'));},15000);
  el.onload=()=>{clearTimeout(timeout);resolve(el)};
  el.onerror=()=>{clearTimeout(timeout);el.remove();reject(new Error('MapLibre local absent ou inaccessible.'))};
  document.head.append(el);
 });
}
export function loadEngine() {
  if (!loading) loading = (async () => {

    const cssUrl = new URL(
      '../../../assets/vendor/maplibre/maplibre-gl.css',
      import.meta.url
    ).href;

    const jsUrl = new URL(
      '../../../assets/vendor/maplibre/maplibre-gl.js',
      import.meta.url
    ).href;

    const css = await resource('link', {
      rel: 'stylesheet',
      href: cssUrl
    });

    try {
      if (!globalThis.maplibregl) {
        await resource('script', {
          src: jsUrl
        });
      }

      if (!globalThis.maplibregl?.Map) {
        throw new Error('Moteur non disponible.');
      }

      return globalThis.maplibregl;

    } catch (e) {
      css.remove();
      throw e;
    }

  })().catch(e => {
    loading = null;
    throw e;
  });

  return loading;
}
