import { initAppearance } from './components/appearance.js';
import { initDestinations } from './components/destinations.js';
import { initCountdown } from './components/countdown.js';
import { initSession } from './core/session.js';
import * as workspace from './core/workspace.js';

// Initialisation explicite : composants publics, navigation, puis session.
initAppearance();
initDestinations();
initCountdown();
workspace.initWorkspace();
export const ready = initSession(workspace);
