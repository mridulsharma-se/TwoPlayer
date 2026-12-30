// The configured cap is a capacity limit, not a displayed presence number.
// Demand and a slowly changing availability profile determine actual seats.
const availability = [0.82, 0.93, 0.73, 0.88, 1, 0.78, 0.96, 0.84]
export const poolInterval = 8000
export const poolStep = 3

export function poolTarget(cap: number, onlineHumans: number, activeHumans: number, now: number) {
  if (!cap) return 0
  const phase = Math.floor(now / 45000) % availability.length
  const quietCapacity = Math.round(cap * availability[phase])
  const idle = Math.max(0, onlineHumans - activeHumans)
  // Active players are weighted more heavily than people merely browsing.
  const demand = Math.round(activeHumans * 1.4 + idle * 0.4)
  return Math.max(0, Math.min(cap, quietCapacity - demand))
}

export function humanSearchDelay(onlineHumans: number) {
  // Give a busier lobby more opportunity to find an eligible human.
  return 5000 + Math.min(7000, Math.max(0, onlineHumans - 1) * 1000)
}
