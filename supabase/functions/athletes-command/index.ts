// See ../_shared/worlds.ts
import { handleAthletes } from '../_shared/worlds.ts';

Deno.serve((req) => handleAthletes(req));
