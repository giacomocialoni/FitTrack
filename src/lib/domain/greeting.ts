/** Saluto in base all'ora locale (specifica §7.10). */
export function greetingFor(hour: number): string {
  if (hour < 5) {
    return "Buonanotte";
  }
  if (hour < 13) {
    return "Buongiorno";
  }
  if (hour < 18) {
    return "Buon pomeriggio";
  }
  return "Buonasera";
}
