// Senja Circuit — keyboard input. Arrows and WASD drive; Space is the
// handbrake; R restarts; M mutes; P pauses; Enter starts from the title.

export function makeInput() {
  return {
    keys: new Set(),
    pressed: new Set(),
    attach() {
      window.addEventListener('keydown', (e) => {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
        if (!e.repeat) this.pressed.add(e.key.toLowerCase());
        this.keys.add(e.key.toLowerCase());
      });
      window.addEventListener('keyup', (e) => {
        this.keys.delete(e.key.toLowerCase());
      });
      window.addEventListener('blur', () => {
        this.keys.clear();
      });
    },
    down(...names) {
      return names.some((n) => this.keys.has(n));
    },
    wasPressed(...names) {
      return names.some((n) => this.pressed.has(n));
    },
    // Driving inputs for this frame, from the held keys.
    drive() {
      const throttle = this.down('arrowup', 'w') ? 1 : 0;
      const brake = this.down('arrowdown', 's') ? 1 : 0;
      const steer = (this.down('arrowleft', 'a') ? -1 : 0) + (this.down('arrowright', 'd') ? 1 : 0);
      return { throttle, brake, steer, handbrake: this.down(' ') };
    },
    endFrame() {
      this.pressed.clear();
    },
  };
}
