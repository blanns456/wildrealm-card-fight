import * as THREE from 'three';

export type SurfaceFinish = 'hide' | 'stone' | 'metal' | 'fabric' | 'wood' | 'crystal';

const FINISH: Record<SurfaceFinish, { roughness: number; metalness: number; bumpScale: number }> = {
  hide: { roughness: 0.73, metalness: 0.04, bumpScale: 0.027 },
  stone: { roughness: 0.89, metalness: 0.03, bumpScale: 0.055 },
  metal: { roughness: 0.37, metalness: 0.7, bumpScale: 0.014 },
  fabric: { roughness: 0.96, metalness: 0, bumpScale: 0.021 },
  wood: { roughness: 0.84, metalness: 0.02, bumpScale: 0.043 },
  crystal: { roughness: 0.27, metalness: 0.23, bumpScale: 0.008 }
};

function createSurface(finish: SurfaceFinish): THREE.DataTexture {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  let state = 782821;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = random();
      const u = x / size * Math.PI * 2;
      const v = y / size * Math.PI * 2;
      let grain = 0;
      switch (finish) {
        case 'wood': grain = Math.sin(u * 19 + Math.sin(v * 2) * 1.9) * 0.17 + Math.sin(u * 43 + v) * 0.06; break;
        case 'stone': grain = Math.sin(u * 5 + Math.sin(v * 7)) * Math.cos(v * 3) * 0.14 + (n - 0.5) * 0.15; break;
        case 'metal': grain = Math.sin(u * 34 + v * 2) * 0.035 + Math.cos(v * 7) * 0.025; break;
        case 'fabric': grain = Math.cos(u * 28) * Math.cos(v * 28) * 0.13; break;
        case 'crystal': grain = Math.sin(u * 3 + v * 5) * 0.07; break;
        default: grain = Math.sin(u * 24 + Math.sin(v * 3)) * 0.055 + Math.cos(v * 19) * 0.035;
      }
      const value = Math.round(THREE.MathUtils.clamp(0.76 + grain + (n - 0.5) * 0.10, 0.25, 0.98) * 255);
      const index = (y * size + x) * 4;
      data[index] = data[index + 1] = data[index + 2] = value;
      data[index + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export class SurfaceLibrary {
  private readonly maps = new Map<SurfaceFinish, THREE.DataTexture>();

  material(color: THREE.ColorRepresentation, finish: SurfaceFinish, glow: boolean, faceted: boolean): THREE.MeshStandardMaterial {
    let map = this.maps.get(finish);
    if (!map) {
      map = createSurface(finish);
      this.maps.set(finish, map);
    }
    return new THREE.MeshStandardMaterial({
      color, ...FINISH[finish], map, bumpMap: map, flatShading: faceted,
      ...(glow ? { emissive: color, emissiveIntensity: 1.15 } : {})
    });
  }

  dispose(): void { this.maps.forEach(texture => texture.dispose()); }
}
