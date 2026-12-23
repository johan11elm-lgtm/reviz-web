// GET /api/tache-soir-relances : lot « relances » de la tâche du soir (api/_tacheSoir.js) :
// relances des parents, relances des élèves, rappel du lendemain (cron 10 16 * * *, UTC).
import { tacheSoir } from './_tacheSoir.js'

export default tacheSoir('relances')
