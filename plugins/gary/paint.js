// Draws the pet, dot by dot. One drawing is WIDE by HIGH dots, and a dot is DOT pixels on the screen.
export const DOT = 2;
export const WIDE = 28;
export const HIGH = 34;
/** The body is a square of 20 dots, with room around it for hands, feet and a hat. */
const BODY = 20;
const LEFT = 4;
const TOP = 10;

const round = (x, y, radius) => x * x + y * y <= radius * radius;
const oval = (x, y, wide, high) => (x / wide) ** 2 + (y / high) ** 2 <= 1;

/** 1 is the body, 2 a part in a second tone, 0 nothing. `x` and `y` count dots from the middle. */
const SHAPES = {
  planet(x, y) {
    const tilted = y - 2.6 + x * 0.22;
    const ring = oval(x, tilted, 9.9, 2.5) && !oval(x, tilted, 8, 1.1);
    if (ring && (tilted > 0 || !round(x, y, 7.2))) return 2;
    return round(x, y, 7.2) ? 1 : 0;
  },
  moon(x, y) {
    if (!round(x, y, 8.6)) return 0;
    return round(x - 4.5, y - 5, 2) || round(x + 5.5, y - 3.6, 1.6) || round(x + 1.5, y + 7, 1.5) ? 2 : 1;
  },
  rover(x, y) {
    const side = Math.abs(x);
    if (side < 0.9 && y < -6 && y > -9) return 2;
    if (side > 7.4 && side < 9.6 && Math.abs(y - 1) < 3) return 2;
    return side < 7.6 && y > -6.6 && y < 8 && side + Math.abs(y - 0.7) < 13.4 ? 1 : 0;
  },
  alien(x, y) {
    const side = Math.abs(x);
    if (round(side - 5.4, y + 8.4, 1.3)) return 2;
    if (y < -5 && y > -8.4 && Math.abs(side - 3.6 + (y + 5) * 0.5) < 0.8) return 2;
    return oval(x, y - 1.4, y < 1.4 ? 8.4 : 8.4 - (y - 1.4) * 0.28, 7.9) ? 1 : 0;
  },
  star(x, y) {
    const point = Math.cos(Math.atan2(x, -y) * 5) * 0.5 + 0.5;
    return round(x, y - 0.6, 6.9 + point ** 1.4 * 3) ? 1 : 0;
  },
  saucer(x, y) {
    if (oval(x, y - 4, 9.9, 3.2)) return Math.abs(y - 4) < 1 && Math.abs(x) % 4 < 1.1 ? 2 : 1;
    return oval(x, y, 6.6, 8.2) && y < 4 ? 1 : 0;
  },
};

const partAt = (shape, column, row) =>
  column < 0 || row < 0 || column >= BODY || row >= BODY
    ? 0
    : shape(column - (BODY - 1) / 2, row - (BODY - 1) / 2);

/** Where the head begins and the body ends, so feet and hats fit every shape. */
function measure(shape) {
  const rows = [...Array(BODY).keys()];
  const filled = (row, from, to) => {
    for (let column = from; column <= to; column++) if (partAt(shape, column, row) === 1) return true;
    return false;
  };
  const top = rows.find((row) => filled(row, 8, 11)) ?? 0;
  const bottom = rows.findLast((row) => filled(row, 6, 13)) ?? BODY - 1;
  return { top, bottom };
}

// Which dots turn to the next tone first, so that shadow goes over into light.
const bayer = (x, y) => {
  let value = 0;
  for (let bit = 2; bit >= 0; bit--) {
    const a = (x >> (2 - bit)) & 1;
    const b = (y >> (2 - bit)) & 1;
    value += ((a ^ b) * 2 + b) * 4 ** bit;
  }
  return (value + 0.5) / 64;
};

const WHITE = [255, 255, 255];
const NIGHT = [14, 14, 26];
const mix = (from, to, part) => from.map((value, index) => Math.round(value + (to[index] - value) * part));
function readColor(text) {
  const hex = /^#?([0-9a-f]{6})$/i.exec(String(text).trim())?.[1] ?? "22b3c4";
  return [0, 2, 4].map((at) => parseInt(hex.slice(at, at + 2), 16));
}

const INKS = { r: [229, 72, 77], R: [171, 42, 52], y: [255, 201, 58], Y: [214, 142, 20], k: [30, 30, 46], K: [58, 58, 82], w: [245, 245, 250], g: [75, 196, 120], p: [146, 100, 255], t: [92, 88, 150], T: [132, 128, 196], b: [150, 98, 52], B: [110, 68, 34] };
/** Hats stand with their last line on the first line of the head. */
export const HATS = {
  none: [],
  headband: null, // Goes around the head, see below.
  party: ["    w", "    p", "   ppp", "   ypy", "  ppppp", "  pypyp", " ppppppp"],
  crown: [" y  y  y", " yy yy yy", " yyyyyyyy", " yrYyyYgy", " YYYYYYYY"].map((line) => line.slice(1)),
  top: ["  tttttt", "  tTtttt", "  tTtttt", "  tTtttt", "  yyyyyy", "tttttttttt"],
  cowboy: ["   bb bb", "  bbbbbbb", "  bbbbbbb", "  BBBBBBB", "b bbbbbbb b", "bbbbbbbbbbb"],
  builder: ["   yyyyyy", "  yyyYYyyy", "  yyyYYyyy", " yyyyYYyyyy", "YYYYYYYYYYYY"],
};
const LID = ["wwwwwwwwwww", "wwwwwwwwwww", "wwwwwkwwwww", "wwwwwkwwwww", "wwwwwwwwwww", "KKKKKKKKKKK"];

const EYES = {
  blink: ["...", "...", "kkk", "..."],
  asleep: ["...", "...", "kkk", "..."],
  happy: ["...", ".k.", "k.k", "..."],
  cross: ["k.k", ".k.", "k.k", "..."],
};

/**
 * eyes: open, wide, blink, asleep, happy or cross. lookX, lookY: -1, 0 or 1. light: 0 to 1 goes around the body, null rests.
 * step: 0 to 3, which foot is up, or null. dangle: the feet hang. hands: how high the left and the right are, 0 to 8.
 */
export function makePainter(canvas, { shape: shapeName, color: colorText }) {
  const shape = SHAPES[shapeName] ?? SHAPES.planet;
  const size = measure(shape);
  const color = readColor(colorText);
  const tones = [mix(color, NIGHT, 0.62), mix(color, NIGHT, 0.32), color, mix(color, WHITE, 0.42)];
  const middle = shapeName === "saucer" ? 7 : 9;
  canvas.width = WIDE;
  canvas.height = HIGH;
  const context = canvas.getContext("2d");
  const picture = context.createImageData(WIDE, HIGH);
  const pixels = picture.data;
  let drawn = "";

  const put = (column, row, ink) => {
    if (column < 0 || row < 0 || column >= WIDE || row >= HIGH) return;
    const at = (row * WIDE + column) * 4;
    pixels[at] = ink[0];
    pixels[at + 1] = ink[1];
    pixels[at + 2] = ink[2];
    pixels[at + 3] = 255;
  };
  const block = (column, row, wide, high, ink) => {
    for (let y = 0; y < high; y++) for (let x = 0; x < wide; x++) put(column + x, row + y, ink);
  };
  const stamp = (lines, column, row) =>
    lines.forEach((line, y) => [...line].forEach((letter, x) => INKS[letter] && put(column + x, row + y, INKS[letter])));

  function body(light, dark) {
    const angle = -Math.PI * 0.75 + (light ?? 0) * Math.PI * 2;
    const lightX = Math.cos(angle) * 5.5;
    const lightY = Math.sin(angle) * 5.5;
    for (let row = 0; row < BODY; row++) {
      for (let column = 0; column < BODY; column++) {
        const part = partAt(shape, column, row);
        if (part === 0) continue;
        const x = column - (BODY - 1) / 2;
        const y = row - (BODY - 1) / 2;
        const near = 1 - Math.hypot(x - lightX, y - lightY) / 16;
        const level = Math.max(0, Math.min(0.999, near * 1.12 - (dark ? 0.24 : 0))) * 3;
        const whole = Math.floor(level);
        const tone = whole + (level - whole > bayer(column & 7, row & 7) ? 1 : 0);
        put(LEFT + column, TOP + row, tones[part === 2 ? (tone + 2) % 4 : tone]);
      }
    }
  }
  function eyes(kind, lookX, lookY) {
    for (const [left, first] of [[5, true], [12, false]]) {
      const x = LEFT + left;
      const y = TOP + middle;
      if (EYES[kind]) {
        EYES[kind].forEach((line, row) => [...line].forEach((dot, column) => dot === "k" && put(x + column, y - 1 + row, NIGHT)));
        continue;
      }
      const top = kind === "wide" ? -2 : -1;
      block(x, y + top, 3, 3 - top, WHITE);
      // Two dots of three. Looking straight ahead, the eyes look at each other a little.
      const pupil = lookX === 0 ? (first ? 1 : 0) : lookX < 0 ? 0 : 1;
      block(x + pupil, y + (kind === "wide" ? 0 : lookY), 2, 2, NIGHT);
    }
  }
  function feet(step, dangle) {
    const row = TOP + size.bottom + 1;
    for (const [index, column] of [[0, LEFT + 5], [1, LEFT + 11]]) {
      const up = step !== null && step === index * 2 ? 1 : 0;
      const along = step === null ? 0 : step === index * 2 + 1 ? -1 : up;
      block(column + along, row + (dangle ? 1 : 0) - up, 4, 2, tones[0]);
      if (dangle) block(column + 1, row, 2, 1, tones[0]);
    }
  }
  function hands([left, right], typing) {
    const row = TOP + 12;
    const light = tones[3];
    if (typing) {
      block(LEFT + 2, TOP + size.bottom - 1 - left, 3, 2, light);
      block(LEFT + 15, TOP + size.bottom - 1 - right, 3, 2, light);
    } else {
      block(LEFT - 3, row - left, 2, 3, light);
      block(LEFT + BODY + 1, row - right, 2, 3, light);
    }
  }
  function hat(name) {
    const first = TOP + size.top;
    if (name === "headband") {
      for (let column = 0; column < BODY; column++) {
        for (const row of [size.top + 2, size.top + 3]) {
          if (partAt(shape, column, row) === 1) put(LEFT + column, TOP + row, row === size.top + 2 ? INKS.r : INKS.R);
        }
      }
      return stamp(["rr", " rr", "RR"], LEFT + 15, first + 2);
    }
    const lines = HATS[name];
    if (!lines?.length) return;
    const wide = Math.max(...lines.map((line) => line.length));
    stamp(lines, LEFT + Math.ceil((BODY - wide) / 2), first - lines.length + 2);
  }

  return {
    /** How many dots there are above the ground the pet stands on. */
    ground: TOP + size.bottom + 3,
    /** The first line of the head, for what stands above it. */
    head: TOP + size.top,
    draw({ eyes: kind = "open", lookX = 0, lookY = 0, light = null, step = null, dangle = false, hands: up = [0, 0], hat: on = "none", laptop = false, limbs = true }) {
      const key = [kind, lookX, lookY, light, step, dangle, up, on, laptop, limbs].join();
      if (key === drawn) return;
      drawn = key;
      pixels.fill(0);
      if (limbs) feet(step, dangle);
      body(light, kind === "asleep");
      eyes(kind, lookX, lookY);
      hat(on);
      if (laptop) stamp(LID, LEFT + 5, TOP + size.bottom - 3);
      if (limbs) hands(up, laptop);
      context.putImageData(picture, 0, 0);
    },
  };
}
