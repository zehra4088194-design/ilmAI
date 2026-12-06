/** A close-up of another galaxy may rest at the inner limit. Continued zooming returns home. */
export class InwardLimitGate {
  private events = 0;
  private pressure = 0;
  private last = -Infinity;

  reset() {
    this.events = 0;
    this.pressure = 0;
    this.last = -Infinity;
  }

  /** True means hand over to the Milky Way scene; timing is supplied so this stays pure. */
  push(delta: number, awayFromHome: boolean, now: number): boolean {
    if (delta >= 0) {
      this.reset();
      return false;
    }
    if (!awayFromHome) {
      this.reset();
      return true;
    }
    if (now - this.last > 900) this.reset();
    this.last = now;
    this.events++;
    this.pressure += Math.abs(delta);
    return this.events >= 4 && this.pressure >= 0.45;
  }
}
