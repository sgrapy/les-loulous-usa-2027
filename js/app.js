import {initPublicGeo} from './modules/geo-sharing/shared.js?v=0.7.1';
import {initPublicMap} from './components/public-map.js?v=0.7.1';
import { initAppearance } from './components/appearance.js?v=0.7.1';
import { initDestinations } from './components/destinations.js?v=0.7.1';
import { initCountdown } from './components/countdown.js?v=0.7.1';
import { initSession } from './core/session.js?v=0.7.1';
import { initPwa } from './components/pwa.js?v=0.7.1';
import { loadPublicSettings } from './services/settings.js?v=0.7.1';
import * as workspace from './core/workspace.js?v=0.7.1';

// Initialisation explicite : composants publics, navigation, puis session.
initAppearance();
initDestinations();
initPublicMap();
initPublicGeo();
initCountdown();
initPwa();
void loadPublicSettings();
workspace.initWorkspace();
export const ready = initSession(workspace);
