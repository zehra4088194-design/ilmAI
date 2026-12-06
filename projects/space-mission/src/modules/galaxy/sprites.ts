/** Pre-rendered radial-gradient sprites (built once, drawn with drawImage). */
export function makeSprite(size: number, stops: [number, string][]): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) grad.addColorStop(o, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}
export type Sprites = {
  white: HTMLCanvasElement;
  warm: HTMLCanvasElement;
  blue: HTMLCanvasElement;
  pink: HTMLCanvasElement;
  dust: HTMLCanvasElement;
  violet: HTMLCanvasElement;
  teal: HTMLCanvasElement;
  tinted: (color: string) => HTMLCanvasElement;
};
export function buildSprites(): Sprites {
  const white = makeSprite(64, [
    [0, "rgba(255,255,255,1)"],
    [0.18, "rgba(255,255,255,0.55)"],
    [0.5, "rgba(255,255,255,0.12)"],
    [1, "rgba(255,255,255,0)"],
  ]);
  const warm = makeSprite(128, [
    [0, "rgba(255,226,170,0.95)"],
    [0.2, "rgba(255,190,110,0.55)"],
    [0.55, "rgba(230,140,70,0.16)"],
    [1, "rgba(200,110,50,0)"],
  ]);
  const blue = makeSprite(64, [
    [0, "rgba(160,190,255,0.9)"],
    [0.4, "rgba(120,150,235,0.35)"],
    [1, "rgba(100,130,220,0)"],
  ]);
  const pink = makeSprite(64, [
    [0, "rgba(255,140,170,0.95)"],
    [0.35, "rgba(255,90,140,0.45)"],
    [1, "rgba(220,60,120,0)"],
  ]);
  const dust = makeSprite(64, [
    [0, "rgba(2,3,6,0.95)"],
    [0.5, "rgba(2,3,6,0.45)"],
    [1, "rgba(2,3,6,0)"],
  ]);
  const violet = makeSprite(128, [
    [0, "rgba(150,90,255,0.55)"],
    [0.5, "rgba(110,70,220,0.22)"],
    [1, "rgba(90,50,200,0)"],
  ]);
  const teal = makeSprite(64, [
    [0, "rgba(120,220,230,0.9)"],
    [0.4, "rgba(80,170,200,0.35)"],
    [1, "rgba(60,140,190,0)"],
  ]);
  const cache = new Map<string, HTMLCanvasElement>();
  const tinted = (color: string) => {
    let s = cache.get(color);
    if (!s) {
      s = makeSprite(64, [
        [0, "#fff"],
        [0.12, color],
        [0.45, color + "55"],
        [1, color + "00"],
      ]);
      cache.set(color, s);
    }
    return s;
  };
  return { white, warm, blue, pink, dust, violet, teal, tinted };
}
