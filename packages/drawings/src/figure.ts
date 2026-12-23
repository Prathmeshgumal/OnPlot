/** Draws one construction worker, standing with feet at (0, 0). One unit is u pixels; a worker is about 9 units tall. */
export type Job =
  | 'walk'
  | 'carry'
  | 'brick'
  | 'rake'
  | 'dig'
  | 'weld'
  | 'hammer'
  | 'signal'
  | 'phone';

export interface Pose {
  job: Job;
  /** Seconds, already offset per worker so nobody moves in step. */
  t: number;
  face: 1 | -1;
  /** No hat means a passer-by in everyday clothes. */
  hat?: string;
  vest: string;
  skin: string;
}

const INK = '#17171a';

export function drawFigure(g: CanvasRenderingContext2D, x: number, y: number, u: number, pose: Pose) {
  const { job, t, hat, vest, skin } = pose;
  const walking = job === 'walk' || job === 'carry';
  const step = walking ? Math.sin(t * 7) : 0;
  const beat = Math.sin(t * 3.2);

  const stroke = (color: string, w: number, ...pts: [number, number][]) => {
    g.strokeStyle = color;
    g.lineWidth = w;
    g.beginPath();
    for (const p of pts) g.lineTo(...p);
    g.stroke();
  };
  const block = (color: string, bx: number, by: number, w: number, h: number) => {
    g.fillStyle = color;
    g.fillRect(bx, by, w, h);
  };

  g.save();
  g.translate(x, y);
  g.scale(u * pose.face, u);
  g.lineCap = 'round';
  g.lineJoin = 'round';

  // Legs
  const kneel = job === 'weld' || job === 'brick' ? 1 : 0;
  const hip = -3.4 + kneel;
  if (kneel) {
    stroke('#26355e', 1.15, [-0.3, hip], [-1.4, -0.9], [-2.3, -0.2]);
    stroke('#33467a', 1.15, [0.3, hip], [1.4, -1.5], [1.2, -0.2]);
  } else {
    stroke('#26355e', 1.15, [-0.4, hip], [-0.6 - step * 1.1, -0.3]);
    stroke('#33467a', 1.15, [0.4, hip], [0.6 + step * 1.1, -0.3]);
  }
  stroke(INK, 0.7, [-0.7 - step * 1.1 - kneel * 1.4, -0.1], [0.1 - step * 1.1 - kneel * 1.4, -0.1]);
  stroke(INK, 0.7, [0.5 + step * 1.1 + kneel * 0.6, -0.1], [1.3 + step * 1.1 + kneel * 0.6, -0.1]);

  // Upper body leans from the hip
  const lean = { walk: 0.04, carry: 0, brick: 0.5 + beat * 0.08, rake: 0.32 + beat * 0.12, dig: 0.35 + beat * 0.25, weld: 0.38, hammer: 0.12, signal: 0, phone: 0.06 }[job];
  g.translate(0, hip);
  g.rotate(lean);

  const reach = (hx: number, hy: number, back = false) =>
    stroke(back ? '#c9671f' : skin, 0.85, [back ? -0.7 : 0.8, -2.7], [(hx + 0.8) / 2 + 0.3, (hy - 2.7) / 2 + 0.5], [hx, hy]);

  // Far arm, behind the body
  if (job === 'carry') reach(-1.2, -6.2, true);
  else if (job === 'walk') reach(-0.6 - step * 1.4, -0.6, true);
  else reach(1.6, -1.2, true);

  // Body with a hi-vis vest
  g.fillStyle = vest;
  g.beginPath();
  g.roundRect(-1.4, -3.4, 2.8, 3.7, 0.7);
  g.fill();
  if (hat) {
    block('#fff6d6', -1.4, -1.5, 2.8, 0.5);
    block('#fff6d6', -0.75, -3.35, 0.4, 1.9);
    block('#fff6d6', 0.45, -3.35, 0.4, 1.9);
  }

  // Head and hard hat
  g.fillStyle = skin;
  g.beginPath();
  g.arc(0.15, -4.5, 1.15, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = INK;
  g.beginPath();
  g.arc(0.75, -4.4, 0.17, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = hat ?? '#2a2024';
  g.beginPath();
  g.arc(hat ? 0.05 : -0.1, hat ? -4.75 : -4.7, hat ? 1.4 : 1.25, Math.PI, 0);
  g.fill();
  if (hat) {
    stroke(hat, 0.42, [-1.35, -4.75], [2.05, -4.75]);
    g.fillStyle = 'rgba(255,255,255,.45)';
    g.fillRect(-0.2, -6.1, 0.5, 1.2);
  }

  // Near arm and tool
  switch (job) {
    case 'carry':
      reach(1.3, -6.2);
      block('#6b4a3a', -1.9, -6.8, 3.9, 0.5);
      block('#d1562f', -1.5, -7.7, 1.4, 0.8);
      block('#e0693c', 0.1, -7.7, 1.4, 0.8);
      block('#d1562f', -0.7, -8.6, 1.4, 0.8);
      break;
    case 'walk':
      reach(0.6 + step * 1.4, -0.6);
      break;
    case 'brick': {
      const hx = 2.4 + beat * 0.7;
      reach(hx, -0.5);
      stroke('#dfe6ea', 0.5, [hx, -0.4], [hx + 1.3, 0]);
      break;
    }
    case 'rake': {
      const hx = 2 + beat * 0.8;
      reach(hx, -1.2);
      stroke('#c99a5b', 0.35, [hx - 1.4, -2.2], [hx + 3.6, 2]);
      stroke('#8d99a3', 0.45, [hx + 3.1, 2.4], [hx + 4.1, 1.6]);
      break;
    }
    case 'dig': {
      reach(2, -0.8);
      stroke('#c99a5b', 0.38, [0.9, -2.2], [3.4, 1.4]);
      g.fillStyle = '#9aa6b0';
      g.beginPath();
      g.moveTo(3, 1.2);
      g.lineTo(4, 0.7);
      g.lineTo(4.4, 2.5);
      g.closePath();
      g.fill();
      break;
    }
    case 'weld': {
      reach(2.3, -0.8);
      block('#3b434a', 0.4, -5.1, 1.2, 1.5);
      if (Math.sin(t * 2.1) > -0.35) {
        const flash = g.createRadialGradient(3, -0.2, 0, 3, -0.2, 3.4);
        flash.addColorStop(0, 'rgba(235,250,255,.95)');
        flash.addColorStop(0.25, 'rgba(150,220,255,.5)');
        flash.addColorStop(1, 'rgba(150,220,255,0)');
        g.fillStyle = flash;
        g.fillRect(-0.4, -3.6, 6.8, 6.8);
        for (let i = 0; i < 6; i++) {
          const k = (t * 2.3 + i * 0.37) % 1;
          const a = i * 1.9 + Math.floor(t * 2.3 + i * 0.37);
          const sx = 3 + Math.cos(a) * k * 2.8;
          const sy = -0.2 - Math.abs(Math.sin(a)) * k * 2 + k * k * 3;
          stroke(`rgba(255,214,110,${1 - k})`, 0.2, [sx, sy], [sx + Math.cos(a) * 0.35, sy + 0.2]);
        }
      }
      break;
    }
    case 'hammer': {
      const swing = Math.pow(Math.abs(Math.sin(t * 3.4)), 0.6);
      const hx = 2.3 - swing * 0.6;
      const hy = -1.2 - swing * 3;
      reach(hx, hy);
      stroke('#c99a5b', 0.35, [hx, hy], [hx + 1.3, hy - 1.2 + (1 - swing) * 1.6]);
      stroke('#59636c', 0.75, [hx + 1, hy - 1.5 + (1 - swing) * 1.6], [hx + 1.7, hy - 0.8 + (1 - swing) * 1.6]);
      break;
    }
    case 'signal': {
      const hx = 1.8 + beat * 0.9;
      reach(hx, -5.4);
      stroke('#e9e4d8', 0.25, [hx, -5.2], [hx + 0.4, -8]);
      g.fillStyle = '#ff5b14';
      g.beginPath();
      g.moveTo(hx + 0.4, -8);
      g.quadraticCurveTo(hx + 1.5, -8.5 + beat * 0.4, hx + 2.5, -7.8);
      g.lineTo(hx + 2.3, -6.3);
      g.quadraticCurveTo(hx + 1.3, -6.9 + beat * 0.4, hx + 0.25, -6.5);
      g.fill();
      break;
    }
    case 'phone':
      reach(1.9, -2.6);
      block(INK, 1.6, -4, 0.95, 1.7);
      block('#bdf5d1', 1.72, -3.85, 0.7, 1.35);
      break;
  }
  g.restore();
}
