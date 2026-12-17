import { $ } from '../utils/dom.js?v=0.6.12';

const root = document.documentElement;
const colorQuery = matchMedia('(prefers-color-scheme: dark)');
const themes = ['road','pnw','neon','coast','desert','paper','museum'];
const defaults = {mode:'auto',theme:'road',motion:false};
let preferences = {...defaults};
try {
  const saved = JSON.parse(localStorage.getItem('loulous.appearance.v1') || '{}');
  if (['auto','light','dark'].includes(saved.mode)) preferences.mode = saved.mode;
  if (themes.includes(saved.theme)) preferences.theme = saved.theme;
  if (typeof saved.motion === 'boolean') preferences.motion = saved.motion;
} catch {}
function applyAppearance(save = true) {
  root.dataset.theme = preferences.theme;
  root.dataset.mode = preferences.mode === 'auto' ? (colorQuery.matches?'dark':'light') : preferences.mode;
  root.dataset.reduceMotion = String(preferences.motion);
  for (const radio of document.querySelectorAll('input[name=mode]')) radio.checked = radio.value === preferences.mode;
  $('theme').value = preferences.theme;
  $('reduce-motion').checked = preferences.motion;
  if (save) try {localStorage.setItem('loulous.appearance.v1', JSON.stringify(preferences));} catch {}
}
export function initAppearance() {
  applyAppearance(false);
  colorQuery.addEventListener('change',()=>applyAppearance(false));
  $('appearance-toggle').onclick = () => $('appearance').showModal();
  $('side-settings').onclick = () => $('appearance').showModal();
  for (const el of document.querySelectorAll('[data-close]')) el.onclick=()=>$(el.dataset.close).close();
  document.querySelectorAll('input[name=mode]').forEach(el=>el.onchange=()=>{preferences.mode=el.value;applyAppearance();});
  $('theme').onchange=()=>{preferences.theme=$('theme').value;applyAppearance();};
  $('reduce-motion').onchange=()=>{preferences.motion=$('reduce-motion').checked;applyAppearance();};
  $('reset-appearance').onclick=()=>{preferences={...defaults};applyAppearance();};
}

export function setTheme(theme) {
  if (!themes.includes(theme)) return;
  preferences.theme = theme;
  applyAppearance();
}
