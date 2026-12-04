// -------------------------------------------------------
// Réviz — Service de limite de scans hebdomadaire
// -------------------------------------------------------
// Free : FREE_LIMIT scans / semaine (lundi → dimanche) ; Réviz+ (offert ou payé) : illimité
// Premium : illimité
// -------------------------------------------------------

import { LANCEMENT_OFFERT, LANCEMENT_SCAN_LIMIT } from '../../api/_lancement.js'
import { FREE_LIMIT } from '../../api/_quota.js'

let _uid = null
let _isPremium = false
// Réviz+ offert à ce compte (lancement, puis grâce des fondateurs) : réglé
// par AuthContext, comme le statut premium.
let _offert = LANCEMENT_OFFERT

const limiteGratuite = () => (_offert ? LANCEMENT_SCAN_LIMIT : FREE_LIMIT)

export function setScanLimitUser(uid) { _uid = uid }
export function setPremiumStatus(isPremium) { _isPremium = isPremium }
export function setRevizPlusOffert(offert) { _offert = !!offert }

function getKey() {
  return _uid ? `reviz-scan-limit-${_uid}` : 'reviz-scan-limit'
}

function getMonday(d) {
  const date = new Date(d)
  const day = date.getDay()
  const diff = day === 0 ? -6 : 1 - day
  date.setDate(date.getDate() + diff)
  date.setHours(0, 0, 0, 0)
  return date.getTime()
}

function loadData() {
  try {
    return JSON.parse(localStorage.getItem(getKey()) || 'null')
  } catch {
    return null
  }
}

function saveData(data) {
  localStorage.setItem(getKey(), JSON.stringify(data))
}

/**
 * Retourne { canScan, remaining, used, limit, isPremium }
 */
export function getScanStatus() {
  if (_isPremium) {
    return { canScan: true, remaining: Infinity, used: 0, limit: limiteGratuite(), isPremium: true }
  }

  const now = Date.now()
  const currentWeek = getMonday(now)
  let data = loadData()

  if (!data || data.weekStart !== currentWeek) {
    data = { count: 0, weekStart: currentWeek }
    saveData(data)
  }

  const remaining = Math.max(0, limiteGratuite() - data.count)
  return {
    canScan: data.count < limiteGratuite(),
    // Réviz+ offert : illimité à l'affichage, le plafond n'est qu'un garde-fou.
    remaining: _offert ? Infinity : remaining,
    used: data.count,
    limit: limiteGratuite(),
    isPremium: false,
  }
}

/**
 * Incrémente le compteur de scans (appelé après un scan réussi)
 */
export function incrementScanCount() {
  if (_isPremium) return 0

  const now = Date.now()
  const currentWeek = getMonday(now)
  let data = loadData()

  if (!data || data.weekStart !== currentWeek) {
    data = { count: 0, weekStart: currentWeek }
  }

  data.count += 1
  saveData(data)
  return data.count
}
