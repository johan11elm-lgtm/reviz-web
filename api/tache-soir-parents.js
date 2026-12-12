// GET /api/tache-soir-parents : lot « parents » de la tâche du soir (api/_tacheSoir.js) :
// bilans au parent, puis limites au parent (cron 20 16 * * *, UTC).
import { tacheSoir } from './_tacheSoir.js'

export default tacheSoir('parents')
