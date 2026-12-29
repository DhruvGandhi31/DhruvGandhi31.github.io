/** Modelled on LunaFlow's m4_overflow run: the relay took 58 bundles of 50 kB, its receiver
 *  died on the next one, and all 32 sent after that were lost. */
export const CAPACITY = 58;

export class Relay {
  sent = 0;
  stored = 0;
  delivered = 0;
  lost = 0;
  receiverOn = true;

  sendOne() {
    this.sent++;
    if (this.receiverOn && this.stored < CAPACITY) {
      this.stored++;
      return;
    }
    this.receiverOn = false; // it never comes back on during a run
    this.lost++;
  }

  deliverOne() {
    if (!this.stored) return;
    this.stored--;
    this.delivered++;
  }
}
