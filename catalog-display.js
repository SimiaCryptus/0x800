/**
 * games/0x800/catalog-display.js
 * Custom 3D catalog backdrop for 0x800:
 * Hexagonal power-of-two tiles (0x2..0x800) sliding along 6-way hexagonal axes.
 */

function makeHexTileSprite(THREE, label, fillHex) {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 160;
  const ctx = c.getContext('2d', { willReadFrequently: true });

  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const x = 80 + Math.cos(a) * 68;
    const y = 80 + Math.sin(a) * 68;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = fillHex;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.stroke();

  ctx.fillStyle = '#0a0f1e';
  ctx.font = '800 36px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 80, 82);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.88, depthWrite: false })
  );
}

export function createCatalogDisplay({ THREE, group }) {
  const tiers = [
    { label: '0x2', color: '#8ecae6' },
    { label: '0x4', color: '#4cc9f0' },
    { label: '0x8', color: '#3ee69a' },
    { label: '0x10', color: '#ffd166' },
    { label: '0x20', color: '#ff9f1c' },
    { label: '0x40', color: '#ff6b4a' },
    { label: '0x80', color: '#ff4d94' },
    { label: '0x100', color: '#c77dff' },
    { label: '0x400', color: '#ffd166' },
    { label: '0x800', color: '#ffffff' },
  ];

  // Six hexagonal unit directions
  const axes = Array.from({ length: 6 }, (_, k) => {
    const a = (k * Math.PI) / 3;
    return { x: Math.cos(a), y: Math.sin(a) };
  });

  const tiles = [];
  for (let i = 0; i < 20; i++) {
    const tier = tiers[i % tiers.length];
    const sp = makeHexTileSprite(THREE, tier.label, tier.color);
    const side = i % 2 === 0 ? -1 : 1;
    const baseX = side * (3.6 + (i % 4) * 1.85);
    const baseY = 0.8 + ((i * 1.25) % 5.6);
    const z = -4.0 - (i % 4) * 1.4;
    sp.position.set(baseX, baseY, z);
    const sz = tier.label === '0x800' ? 1.5 : 1.15;
    sp.scale.set(sz, sz, 1);
    sp.userData = {
      baseX,
      baseY,
      axis: axes[i % 6],
      phase: i * 0.65,
      speed: 0.8 + (i % 3) * 0.25,
      sz,
    };
    group.add(sp);
    tiles.push(sp);
  }

  return {
    update(dt, t) {
      for (const tile of tiles) {
        const u = tile.userData;
        const slide = Math.sin(t * u.speed + u.phase) * 0.9;
        tile.position.x = u.baseX + u.axis.x * slide;
        tile.position.y = u.baseY + u.axis.y * slide;
        const pulse = u.sz * (1 + Math.max(0, Math.sin(t * 2.2 + u.phase)) * 0.08);
        tile.scale.set(pulse, pulse, 1);
      }
    },
  };
}
