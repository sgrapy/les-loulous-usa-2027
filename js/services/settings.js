import { Auth } from './auth.js?v=0.6.12';
import { $ } from '../utils/dom.js?v=0.6.12';

export const DEFAULTS = Object.freeze({
  title: 'Les loulous aux USA',
  intro: "Un road trip dans l'Ouest américain, des grands espaces aux villes mythiques. Suis nos aventures, de la première étape aux derniers souvenirs.",
  welcome: 'Les autres modules restent en cours de développement.',
  disabled: [], revision: 0
});
export const OPTIONAL_MODULES = Object.freeze({
  journal:'Journal et publications', photos:'Photos et médias', map:'Carte',
  stats:'Statistiques', interactions:'Interactions', planning:'Planning',
  trips:'Trajets', flights:'Vols', stays:'Hébergements', visits:'Activités',
  games:'Jeux', notes:'Notes privées', alerts:'Notifications', practical:'Infos pratiques'
});
export let settings = {...DEFAULTS};
export let settingsAvailable = false;
let publicGeneration = 0;
function validPublic(data) {
  return typeof data?.title === 'string' && data.title.length > 0 && data.title.length <= 60 &&
    typeof data.intro === 'string' && data.intro.length > 0 && data.intro.length <= 300;
}
function publicView(data) {
  if (!validPublic(data)) return;
  document.title = data.title + ' — Road trip 2027';
  $('site-name').textContent = data.title;
  $('site-intro').textContent = data.intro;
  $('site-brand').setAttribute('aria-label', data.title + ', accueil');
  $('custom-brand').textContent = data.title;
  $('custom-brand').hidden = data.title === DEFAULTS.title;
  $('original-brand').hidden = data.title !== DEFAULTS.title;
}
export async function loadPublicSettings() {
  const stamp = ++publicGeneration;
  try {
    const data = await Auth.publicSettings();
    if (stamp === publicGeneration) publicView(data);
  } catch { /* La page publique reste utilisable avec ses textes statiques. */ }
}
export function acceptSettings(data) {
  if (!validPublic(data) || typeof data.welcome !== 'string' ||
      !Number.isInteger(data.revision) || data.revision < 1 ||
      !Array.isArray(data.disabled) || data.disabled.some(x => !Object.hasOwn(OPTIONAL_MODULES,x))) {
    throw new Error('INVALID_SETTINGS');
  }
  if (settingsAvailable && data.revision < settings.revision) return;
  ++publicGeneration;
  settings = data;
  settingsAvailable = true;
  publicView(data);
  $('site-welcome').textContent = data.welcome;
}
export function resetMemberSettings() {
  settings = {...DEFAULTS};
  settingsAvailable = false;
  $('site-welcome').textContent = DEFAULTS.welcome;
  $('access-notice').textContent = '';
}
export async function fetchMemberSettings() {
  return Auth.rpc('loulous_member_settings');
}
export async function saveSettings(next, revision) {
  return Auth.rpc('loulous_save_settings', {
    p_title:next.title, p_intro:next.intro, p_welcome:next.welcome,
    p_disabled:next.disabled, p_revision:revision
  });
}
