import { $ } from '../utils/dom.js?v=0.6.12';
import { setTheme } from './appearance.js?v=0.6.12';

const destinations = {
  seattle:{title:'Seattle',theme:'pnw',description:'Direction le Nord-Ouest américain : les forêts de conifères, la baie, les cafés et les paysages verdoyants de l’État de Washington.'},
  vegas:{title:'Las Vegas',theme:'neon',description:'Au cœur du Nevada, les enseignes lumineuses contrastent avec les paysages désertiques qui entourent la ville.'},
  la:{title:'Los Angeles',theme:'coast',description:'Une escale californienne entre plages du Pacifique, cinéma, palmiers et collines de Hollywood.'},
  sf:{title:'San Francisco',theme:'coast',description:'Une ville de collines et de rues en pente, au bord de la baie et du Golden Gate.'}
};
let selectedDestination = null;
export function initDestinations() {
  document.querySelectorAll('[data-destination]').forEach(el => el.onclick = ()=>{
    selectedDestination=destinations[el.dataset.destination];
    $('destination-title').textContent=selectedDestination.title;
    $('destination-text').textContent=selectedDestination.description;
    $('destination-dialog').showModal();
  });
  $('destination-theme').onclick=()=>{if(selectedDestination){setTheme(selectedDestination.theme);} $('destination-dialog').close();};
}
