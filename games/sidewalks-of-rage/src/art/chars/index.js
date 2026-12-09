// Character registry: key -> character spec. Static imports only (Vite bundles them).
// To add a character: write chars/<key>.js (see specs/007-v3-curve-heroes-skill/character-kit.md),
// import it here and add it to CHARS. Keys without an entry render as the grey mannequin.
import fauci from './fauci.js';
import biden from './biden.js';
import gates from './gates.js';
import birx from './birx.js';
import newsom from './newsom.js';
import cuomo from './cuomo.js';
import nye from './nye.js';
import trudeau from './trudeau.js';
import hank from './hank.js';
import walensky from './walensky.js';
import rogan from './rogan.js';
import trump from './trump.js';
import rfk from './rfk.js';
import rodgers from './rodgers.js';
import musk from './musk.js';
import jones from './jones.js';
import rand from './rand.js';
import desantis from './desantis.js';
import bret from './bret.js';
import malone from './malone.js';
import f_checker from './f_checker.js';
import f_enforcer from './f_enforcer.js';
import f_reviewer from './f_reviewer.js';
import f_dashboard from './f_dashboard.js';
import r_substack from './r_substack.js';
import r_carnivore from './r_carnivore.js';
import r_plunger from './r_plunger.js';
import r_promo from './r_promo.js';

export const CHARS = { fauci, biden, gates, birx, newsom, cuomo, nye, trudeau, hank, walensky, rogan, trump, rfk, rodgers, musk, jones, rand, desantis, bret, malone, f_checker, f_enforcer, f_reviewer, f_dashboard, r_substack, r_carnivore, r_plunger, r_promo };
