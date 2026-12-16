import { initAppearance } from './components/appearance.js';
import { initDestinations } from './components/destinations.js';
import { initCountdown } from './components/countdown.js';
import { initSession } from './core/session.js';
import { initPwa } from './components/pwa.js';
import { loadPublicSettings } from './services/settings.js';
import * as workspace from './core/workspace.js';

// Initialisation explicite : composants publics, navigation, puis session.
initAppearance();
initDestinations();
initCountdown();
initPwa();
void loadPublicSettings();
workspace.initWorkspace();
export const ready = initSession(workspace);
