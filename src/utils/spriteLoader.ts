export interface NarutoFrame {
  h: number;
  x: number;
  y: number;
  w: number;
  h_px: number;
  ox: number;
  oy: number;
  ow: number;
  oh: number;
  rot: boolean;
}

export interface NarutoSheet {
  sheet: string;
  sheetW: number;
  sheetH: number;
  frames: NarutoFrame[];
  anims?: {
    walk: number[];
    idle: number[];
    attack: number[];
  };
}

type NarutoAtlasMap = Record<string, NarutoSheet>;

class SpriteLoader {
  private atlas: NarutoAtlasMap = {};
  private atlasPromise: Promise<NarutoAtlasMap> | null = null;
  private images: Map<string, HTMLImageElement> = new Map();
  private loadingImages: Map<string, Promise<HTMLImageElement | null>> = new Map();
  private charAnimCache: Map<string, { walk: number[]; attack: number[]; icon: number }> = new Map();

  async loadAtlas(): Promise<NarutoAtlasMap> {
    if (Object.keys(this.atlas).length > 0) return this.atlas;
    if (!this.atlasPromise) {
      this.atlasPromise = fetch('/assets/naruto/narutoAtlas.json')
        .then((r) => r.json())
        .then((data: NarutoAtlasMap) => {
          this.atlas = data;
          return data;
        })
        .catch(() => ({}));
    }
    return this.atlasPromise;
  }

  getSheet(sheetName: string): NarutoSheet | undefined {
    return this.atlas[sheetName];
  }

  getFrame(sheetName: string, index: number): NarutoFrame | undefined {
    const s = this.atlas[sheetName];
    if (!s || s.frames.length === 0) return undefined;
    return s.frames[index % s.frames.length];
  }

  getCharAnim(sheetName: string): { walk: number[]; attack: number[]; icon: number } {
    const cached = this.charAnimCache.get(sheetName);
    if (cached) return cached;

    const s = this.atlas[sheetName];
    if (!s || s.frames.length === 0) {
      return { walk: [0], attack: [0], icon: 0 };
    }

    if (s.anims && s.anims.walk.length > 0) {
      const res = {
        walk: s.anims.walk,
        attack: s.anims.attack.length > 0 ? s.anims.attack : s.anims.walk,
        icon: s.anims.idle[0] ?? s.anims.walk[0] ?? 0
      };
      this.charAnimCache.set(sheetName, res);
      return res;
    }

    const upright: number[] = [];
    const wide: number[] = [];
    s.frames.forEach((fr, idx) => {
      if (fr.h_px >= 42 && fr.w >= 24 && fr.w <= 85) {
        upright.push(idx);
      } else if (fr.w > 50 && fr.h_px >= 35) {
        wide.push(idx);
      }
    });

    const walk = upright.length >= 4 ? upright.slice(0, 6) : s.frames.map((_, i) => i).slice(0, 4);
    const attack =
      wide.length >= 3
        ? wide.slice(0, 5)
        : upright.length >= 8
        ? upright.slice(4, 9)
        : walk;
    const icon = walk[0] ?? 0;

    const res = { walk, attack, icon };
    this.charAnimCache.set(sheetName, res);
    return res;
  }

  loadImage(relPath: string): Promise<HTMLImageElement | null> {
    const existing = this.images.get(relPath);
    if (existing) return Promise.resolve(existing);

    const pending = this.loadingImages.get(relPath);
    if (pending) return pending;

    const p = new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.onload = () => {
        this.images.set(relPath, img);
        this.loadingImages.delete(relPath);
        resolve(img);
      };
      img.onerror = () => {
        this.loadingImages.delete(relPath);
        resolve(null);
      };
      img.src = `/assets/naruto/images/${relPath}`;
    });

    this.loadingImages.set(relPath, p);
    return p;
  }

  drawNarutoFrame(
    ctx: CanvasRenderingContext2D,
    sheetName: string,
    frameIdx: number,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
    flipX = false
  ): boolean {
    const sheet = this.atlas[sheetName];
    if (!sheet || sheet.frames.length === 0) return false;
    const frame = sheet.frames[frameIdx % sheet.frames.length];
    if (!frame) return false;

    const img = this.images.get(sheet.sheet);
    if (!img) {
      void this.loadImage(sheet.sheet);
      return false;
    }

    ctx.save();
    ctx.translate(dx + dw / 2, dy + dh / 2);
    if (flipX) {
      ctx.scale(-1, 1);
    }

    if (frame.rot) {
      ctx.rotate(-Math.PI / 2);
      ctx.drawImage(
        img,
        frame.x,
        frame.y,
        frame.h_px,
        frame.w,
        -dh / 2,
        -dw / 2,
        dh,
        dw
      );
    } else {
      ctx.drawImage(
        img,
        frame.x,
        frame.y,
        frame.w,
        frame.h_px,
        -dw / 2,
        -dh / 2,
        dw,
        dh
      );
    }

    ctx.restore();
    return true;
  }

  preloadSheets(sheetNames: string[]): void {
    for (const name of sheetNames) {
      const s = this.atlas[name];
      if (s) {
        void this.loadImage(s.sheet);
      } else if (name.endsWith('.png')) {
        void this.loadImage(name);
      }
    }
  }
}

export const spriteLoader = new SpriteLoader();
