// GET /api/tache-soir-debut : lot « debut » de la tâche du soir (api/_tacheSoir.js) :
// Pass arrivés à leur fin, notifications push, fins d'essai (cron 0 16 * * *, UTC).
import { tacheSoir } from './_tacheSoir.js'

export default tacheSoir('debut')
