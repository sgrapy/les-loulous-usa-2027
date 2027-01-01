import {initPublicJournal} from './modules/journal/ui.js?v=0.8.30';
import {initPublicPublications} from './modules/publications/ui.js?v=0.8.30';
import {initPublicGeo} from './modules/geo-sharing/shared.js?v=0.8.30';
import {initPublicMap} from './components/public-map.js?v=0.8.30';
import { initAppearance } from './components/appearance.js?v=0.8.30';
import { initDestinations } from './components/destinations.js?v=0.8.30';
import { initCountdown } from './components/countdown.js?v=0.8.30';
import { initSession } from './core/session.js?v=0.8.30';
import { initPwa } from './components/pwa.js?v=0.8.30';
import { loadPublicSettings } from './services/settings.js?v=0.8.30';
import * as workspace from './core/workspace.js?v=0.8.30';

// Initialisation explicite : composants publics, navigation, puis session.
initAppearance();
initDestinations();
initPublicMap();
initPublicGeo();
initPublicPublications();
initPublicJournal();
initCountdown();
initPwa();
void loadPublicSettings();
workspace.initWorkspace();
export const ready = initSession(workspace);
