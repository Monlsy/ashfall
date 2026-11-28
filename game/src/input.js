// Input: keyboard state, one-frame key presses, the mouse in page pixels and
// wheel/click edges. Nothing here knows about blocks or cameras.

export class Input {
  constructor() {
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { x: 0, y: 0, left: false, right: false };
    this.clicked = { left: false, right: false };
    this.wheel = 0;
    this.firstGesture = null;
  }

  attach(canvas) {
    const gesture = () => {
      if (this.firstGesture) this.firstGesture();
    };

    window.addEventListener('keydown', (event) => {
      const code = event.code;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyE', 'KeyR', 'Tab'].includes(code)) {
        event.preventDefault();
      }
      if (!this.keys.has(code)) this.pressed.add(code);
      this.keys.add(code);
      gesture();
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouse.left = false;
      this.mouse.right = false;
    });

    const updateMouse = (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = ((event.clientX - rect.left) / Math.max(1, rect.width)) * window.innerWidth;
      this.mouse.y = ((event.clientY - rect.top) / Math.max(1, rect.height)) * window.innerHeight;
    };
    window.addEventListener('mousemove', updateMouse);
    window.addEventListener('mousedown', (event) => {
      updateMouse(event);
      if (event.button === 0) {
        this.mouse.left = true;
        this.clicked.left = true;
      }
      if (event.button === 2) {
        this.mouse.right = true;
        this.clicked.right = true;
      }
      gesture();
    });
    window.addEventListener('mouseup', (event) => {
      if (event.button === 0) this.mouse.left = false;
      if (event.button === 2) this.mouse.right = false;
    });
    window.addEventListener('contextmenu', (event) => event.preventDefault());
    window.addEventListener('wheel', (event) => {
      this.wheel += Math.sign(event.deltaY);
      event.preventDefault();
    }, { passive: false });
  }

  down(code) {
    return this.keys.has(code);
  }

  hit(code) {
    return this.pressed.has(code);
  }

  endFrame() {
    this.pressed.clear();
    this.clicked.left = false;
    this.clicked.right = false;
    this.wheel = 0;
  }
}
