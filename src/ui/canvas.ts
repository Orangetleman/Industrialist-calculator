// Déplacement et zoom d'un SVG dans un cadre, comme le canevas de recherche du jeu :
// glisser pour se déplacer, molette (ou boutons, ou touches + / − / 0) pour zoomer ; deux doigts : pincer.

export type Box = { x: number; y: number; w: number; h: number };

export type PanZoomOptions = {
  /** Largeur visible minimale, en unités SVG (zoom maximal). 200 par défaut. */
  minWidth?: number;
  /** Largeur visible maximale (zoom minimal) ; par défaut 1,6 × le contenu. */
  maxWidth?: () => number;
  /** La vue de départ montre tout le contenu (au lieu de la taille réelle calée à gauche). */
  fitOnReset?: boolean;
  /** Vue de départ calculée (cadre et contenu en pixels / unités SVG) ; prioritaire sur fitOnReset. */
  initialView?: (frame: { w: number; h: number }, content: { w: number; h: number }) => Box;
  /** Appelé à chaque changement de vue, avec l'échelle (pixels écran par unité SVG). */
  onView?: (pxPerUnit: number) => void;
  /** Éléments sur lesquels un appui n'entame pas le déplacement (les nœuds de l'éditeur de graphe, qui se glissent eux-mêmes). */
  noPan?: string;
  /** Deux doigts posés : le geste à un doigt en cours (nœud, liaison) est abandonné, le zoom prend la main. */
  onPinch?: () => void;
};

export type Pt = { x: number; y: number };
/** Pincement : facteur de zoom et déplacement (pixels) entre deux positions de deux doigts (fonction pure, testée). */
export function pinchStep(a0: Pt, b0: Pt, a1: Pt, b1: Pt): { factor: number; from: Pt; dx: number; dy: number } {
  const d0 = Math.hypot(a0.x - b0.x, a0.y - b0.y);
  const d1 = Math.hypot(a1.x - b1.x, a1.y - b1.y);
  const from = { x: (a0.x + b0.x) / 2, y: (a0.y + b0.y) / 2 };
  return { factor: d0 > 0 && d1 > 0 ? d1 / d0 : 1, from, dx: (a1.x + b1.x) / 2 - from.x, dy: (a1.y + b1.y) / 2 - from.y };
}

/** Marge peinte de chaque côté du cadre, en part de sa taille. */
const MARGIN = 0.5;

/** Partie du contenu à peindre pour une vue : la vue et sa marge (`mx`, `my` en pixels entiers, pour un dessin net). */
export function paintedArea(view: Box, width: number, height: number): { box: Box; mx: number; my: number } {
  const [mx, my] = [Math.round(MARGIN * width), Math.round(MARGIN * height)];
  const u = view.w / Math.max(1, width);
  return { box: { x: view.x - mx * u, y: view.y - my * u, w: (width + 2 * mx) * u, h: (height + 2 * my) * u }, mx, my };
}

/**
 * Le dessin peint suffit-il à montrer la vue ? Non si une partie du contenu y manque, ou s'il serait trop agrandi
 * (flou) ou trop réduit. `ratio` : unités par pixel de la vue, rapportées à celles du dessin peint.
 */
export function coversView(painted: Box, view: Box, content: Box, ratio: number): boolean {
  if (ratio < 0.4 || ratio > 4) return false;
  const pad = 40; // flèches et étiquettes qui débordent un peu du contenu
  const inside = (a: number, b: number, pa: number, pb: number, ca: number, cb: number) => {
    const [lo, hi] = [Math.max(a, ca - pad), Math.min(b, cb + pad)];
    return lo >= hi || (lo >= pa - 1e-6 && hi <= pb + 1e-6);
  };
  // Vue entièrement hors du contenu sur un axe : rien à montrer.
  if (view.x > content.x + content.w + pad || view.x + view.w < content.x - pad || view.y > content.y + content.h + pad || view.y + view.h < content.y - pad) return true;
  return inside(view.x, view.x + view.w, painted.x, painted.x + painted.w, content.x, content.x + content.w) && inside(view.y, view.y + view.h, painted.y, painted.y + painted.h, content.y, content.y + content.h);
}

/** Transformation (pixels) du SVG peint à l'échelle `k`, posé avec sa marge, pour montrer `view` dans un cadre large de `w` pixels. */
export function slideMatrix(painted: Box, k: number, mx: number, my: number, view: Box, w: number): { x: number; y: number; s: number } {
  const now = w / view.w;
  return { x: (painted.x - view.x) * now + mx, y: (painted.y - view.y) * now + my, s: now / k };
}

/** Le déplacement d'un cadre, pour qui n'en est pas propriétaire (panneaux mobiles). */
const frames = new WeakMap<HTMLElement, PanZoom>();
export const panZoomOf = (frame: HTMLElement): PanZoom | undefined => frames.get(frame);

export class PanZoom {
  private readonly frame: HTMLElement;
  private readonly opts: PanZoomOptions;
  /** En pause, le cadre laisse la molette, le glisser et les touches à un autre gestionnaire. */
  paused = false;
  private svg: SVGSVGElement | null = null;
  /** Monde HTML (éditeur de graphe) : déplacé et zoomé par une transformation CSS au lieu d'un viewBox. */
  private world: HTMLElement | null = null;
  private content = { x: 0, y: 0, w: 1, h: 1 };
  /** Point à montrer au départ (ex. la racine de l'arbre), calé à gauche et centré en hauteur. */
  private home: { x: number; y: number } | null = null;
  private vb: Box = { x: 0, y: 0, w: 1, h: 1 };
  private drag: { id: number; x: number; y: number; vb: Box; moved: boolean } | null = null;
  /** Vrai juste après un glisser : le clic qui suit ne doit pas sélectionner un nœud. */
  suppressClick = false;
  private measuredWidth = 0;
  /**
   * Partie du contenu peinte dans le SVG, et échelle à laquelle elle l'a été. Pendant un geste, le SVG déjà peint est
   * déplacé par une transformation (l'écran s'en charge, rien n'est redessiné) ; il est repeint à l'arrêt du geste,
   * ou dès que la marge autour du cadre est dépassée.
   */
  private painted: { box: Box; k: number; w: number; h: number; mx: number; my: number } | null = null;
  private frameReq = 0;
  private settle: ReturnType<typeof setTimeout> | undefined;
  /** Doigts posés sur le cadre. */
  private readonly touches = new Map<number, Pt>();
  private pinching = false;

  constructor(frame: HTMLElement, opts: PanZoomOptions = {}) {
    this.frame = frame;
    frames.set(frame, this);
    this.opts = opts;
    frame.addEventListener("wheel", (e) => this.onWheel(e), { passive: false });
    // En capture, avant les gestes propres au cadre : un second doigt fait un pincement, même posé sur un nœud.
    frame.addEventListener("pointerdown", (e) => this.touchDown(e), true);
    frame.addEventListener("pointermove", (e) => this.touchMove(e), true);
    frame.addEventListener("pointerup", (e) => this.touchUp(e), true);
    frame.addEventListener("pointercancel", (e) => this.touchUp(e), true);
    frame.addEventListener("pointerdown", (e) => this.onDown(e));
    frame.addEventListener("pointermove", (e) => this.onMove(e));
    frame.addEventListener("pointerup", (e) => this.onUp(e));
    frame.addEventListener("pointercancel", (e) => this.onUp(e));
    frame.addEventListener("keydown", (e) => this.onKey(e));
    new ResizeObserver(() => {
      // Cadre caché (onglet inactif) puis affiché : la vue de départ est recalculée à la bonne taille.
      const w = frame.getBoundingClientRect().width;
      // Idem si la vue de départ a été calculée dans un cadre presque sans largeur (page en arrière-plan).
      if (w > 0 && this.measuredWidth < 50) this.reset();
      else this.apply();
      this.measuredWidth = w;
    }).observe(frame);
  }

  /** Branche un nouveau SVG ; `keepView` conserve la position actuelle (re-rendu après un clic). */
  attach(svg: SVGSVGElement, width: number, height: number, keepView: boolean, home?: { x: number; y: number }): void {
    this.svg = svg;
    this.painted = null;
    this.world = null;
    this.home = home ?? null;
    const changed = this.content.w !== width || this.content.h !== height;
    this.content = { x: 0, y: 0, w: width, h: height };
    if (!keepView || changed) this.reset();
    else this.apply();
  }

  /**
   * Branche un monde HTML (nœuds HTML, arêtes SVG) : 1 unité = 1 pixel au zoom 100 %. `box` est le
   * rectangle occupé par le contenu (il peut commencer ailleurs qu'en 0, 0). `keepView` garde la vue.
   */
  attachWorld(world: HTMLElement, box: Box, keepView: boolean): void {
    this.world = world;
    this.svg = null;
    this.painted = null;
    this.home = null;
    this.content = { ...box };
    if (!keepView) this.reset();
    else this.apply();
  }

  /** Contenu agrandi ou déplacé (un nœud glissé hors du cadre) : la vue ne bouge pas. */
  setContent(box: Box): void {
    this.content = { ...box };
  }

  /** Vue courante (en unités du contenu). */
  view(): Box {
    return { ...this.vb };
  }

  /** Point de l'écran → coordonnées du contenu. */
  toContent(clientX: number, clientY: number): { x: number; y: number } {
    const r = this.frame.getBoundingClientRect();
    const s = this.scale();
    return { x: this.vb.x + (clientX - r.left) * s, y: this.vb.y + (clientY - r.top) * s };
  }

  private scale(): number {
    // unités SVG par pixel écran
    const r = this.frame.getBoundingClientRect();
    return Math.max(this.vb.w / Math.max(1, r.width), this.vb.h / Math.max(1, r.height));
  }

  /** Unités SVG par pixel écran (pour convertir un glisser). */
  unitsPerPixel(): number {
    return this.scale();
  }

  /** Vue de départ : taille réelle, calée à gauche sur la racine, comme en jeu (ou tout le contenu). */
  reset(): void {
    const r = this.frame.getBoundingClientRect();
    this.measuredWidth = r.width;
    const w = r.width > 0 ? r.width : 800;
    const h = r.height > 0 ? r.height : 500;
    if (this.opts.initialView) {
      const v = this.opts.initialView({ w, h }, { w: this.content.w, h: this.content.h });
      this.vb = { ...v, x: v.x + this.content.x, y: v.y + this.content.y };
      return this.apply();
    }
    if (this.opts.fitOnReset) return this.fit();
    this.vb = { x: 0, y: this.home ? Math.max(0, Math.min(this.home.y - h / 2, this.content.h - h)) : 0, w, h };
    this.apply();
  }

  /** Tout voir. */
  fit(): void {
    this.fitBox({ ...this.content });
  }

  /** Cadre la vue sur un rectangle (en unités SVG), centré. */
  fitBox(b: Box): void {
    const r = this.frame.getBoundingClientRect();
    const ratio = Math.max(1, r.width) / Math.max(1, r.height);
    let w = b.w;
    let h = w / ratio;
    if (h < b.h) {
      h = b.h;
      w = h * ratio;
    }
    this.vb = { x: b.x + (b.w - w) / 2, y: b.y + (b.h - h) / 2, w, h };
    this.apply();
  }

  zoom(factor: number, clientX?: number, clientY?: number, gesture = false): void {
    const r = this.frame.getBoundingClientRect();
    const cx = clientX ?? r.left + r.width / 2;
    const cy = clientY ?? r.top + r.height / 2;
    const s = this.scale();
    const px = this.vb.x + (cx - r.left) * s;
    const py = this.vb.y + (cy - r.top) * s;
    const minW = this.opts.minWidth ?? 200;
    const maxW = this.opts.maxWidth?.() ?? Math.max(this.content.w, this.content.h * (r.width / Math.max(1, r.height))) * 1.6;
    const w = Math.min(maxW, Math.max(minW, this.vb.w / factor));
    const k = w / this.vb.w;
    this.vb = { x: px - (px - this.vb.x) * k, y: py - (py - this.vb.y) * k, w, h: this.vb.h * k };
    this.apply(gesture);
  }

  /** Glisse le dessin de `dx`, `dy` pixels d'écran. */
  panBy(dx: number, dy: number): void {
    const s = this.scale();
    this.vb = { ...this.vb, x: this.vb.x - dx * s, y: this.vb.y - dy * s };
    this.apply();
  }

  /** Amène un rectangle (en unités SVG) dans la vue si besoin. */
  reveal(x: number, y: number, w: number, h: number): void {
    const m = 30;
    let { x: vx, y: vy } = this.vb;
    if (x - m < vx) vx = x - m;
    else if (x + w + m > vx + this.vb.w) vx = x + w + m - this.vb.w;
    if (y - m < vy) vy = y - m;
    else if (y + h + m > vy + this.vb.h) vy = y + h + m - this.vb.h;
    if (vx !== this.vb.x || vy !== this.vb.y) {
      this.vb = { ...this.vb, x: vx, y: vy };
      this.apply();
    }
  }

  /** `gesture` : un geste est en cours ; l'affichage suit une fois par image, en glissant ce qui est déjà peint. */
  private apply(gesture = false): void {
    if (!this.svg && !this.world) return;
    const r = this.frame.getBoundingClientRect();
    // Garde le rapport du cadre pour que 1 unité = 1 pixel au zoom 100 %.
    if (r.width && r.height) this.vb.h = this.vb.w * (r.height / r.width);
    if (gesture && r.width) {
      // Deux doigts donnent deux événements par image : une seule mise à jour.
      this.frameReq ||= requestAnimationFrame(() => this.slide());
      clearTimeout(this.settle);
      this.settle = setTimeout(() => this.rest(), 140);
      return;
    }
    cancelAnimationFrame(this.frameReq);
    this.frameReq = 0;
    clearTimeout(this.settle);
    if (this.svg) this.paint(r);
    else if (r.width) this.moveWorld(r.width, false);
    this.notify(r.width);
  }

  private notify(width: number): void {
    const zoom = String(Math.round((width / this.vb.w) * 100));
    if (this.frame.dataset.zoom !== zoom) this.frame.dataset.zoom = zoom;
    if (width) this.opts.onView?.(width / this.vb.w);
  }

  /** Place le monde HTML. Pendant un geste (`live`), l'écran l'agrandit tel quel ; il est repeint net à l'arrêt. */
  private moveWorld(width: number, live: boolean): void {
    const k = width / this.vb.w;
    const s = this.world!.style;
    s.willChange = live ? "transform" : "";
    s.transform = `translate(${-this.vb.x * k}px, ${-this.vb.y * k}px) scale(${k})`;
  }

  /** Peint le SVG à la vue courante, avec une marge autour du cadre pour les gestes à venir. */
  private paint(r: { width: number; height: number }): void {
    const svg = this.svg!;
    const { box, mx, my } = paintedArea(this.vb, r.width, r.height);
    svg.setAttribute("viewBox", `${box.x} ${box.y} ${box.w} ${box.h}`);
    Object.assign(svg.style, { position: "absolute", left: `${-mx}px`, top: `${-my}px`, width: `${r.width + 2 * mx}px`, height: `${r.height + 2 * my}px`, maxWidth: "none", transformOrigin: "0 0", transform: "none", willChange: "transform" });
    this.painted = r.width ? { box, k: r.width / this.vb.w, w: r.width, h: r.height, mx, my } : null;
  }

  /** Une image d'un geste : glisse et agrandit le dessin déjà peint ; le repeint s'il ne suffit plus à la vue. */
  private slide(): void {
    this.frameReq = 0;
    const r = this.frame.getBoundingClientRect();
    if (!r.width) return;
    if (this.world) this.moveWorld(r.width, true);
    else if (this.svg) {
      const p = this.painted;
      if (!p || p.w !== r.width || p.h !== r.height || !coversView(p.box, this.vb, this.content, (this.vb.w / p.w) * p.k)) this.paint(r);
      else {
        const m = slideMatrix(p.box, p.k, p.mx, p.my, this.vb, p.w);
        // Au pixel de l'écran près : le dessin glissé reste aussi net que le dessin peint.
        const px = (v: number) => Math.round(v * devicePixelRatio) / devicePixelRatio;
        this.svg.style.transform = `translate(${px(m.x)}px, ${px(m.y)}px) scale(${m.s})`;
      }
    }
    this.notify(r.width);
  }

  /** Geste arrêté : dessin repeint net, sauf s'il l'est déjà et qu'il reste de la marge pour le geste suivant. */
  private rest(): void {
    if (this.frameReq) {
      cancelAnimationFrame(this.frameReq);
      this.slide();
    }
    const p = this.painted;
    if (this.svg && p) {
      const { x, y, w, h } = this.vb;
      const wide = { x: x - w * 0.2, y: y - h * 0.2, w: w * 1.4, h: h * 1.4 };
      const sharp = Math.abs(p.w / w / p.k - 1) < 1e-3;
      if (sharp && coversView(p.box, wide, this.content, 1)) return;
    }
    this.apply();
  }

  private onWheel(e: WheelEvent): void {
    if (this.paused) return;
    e.preventDefault();
    this.zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY, true);
  }

  private touchDown(e: PointerEvent): void {
    if (e.pointerType !== "touch" || this.paused) return;
    if (e.isPrimary) this.touches.clear(); // nouveau geste : un doigt perdu (levé hors de la page) ne reste pas compté
    if ((e.target as Element).closest?.("button, input, select, a")) return;
    this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.touches.size < 2) return;
    e.stopImmediatePropagation();
    if (!this.pinching) {
      this.pinching = true;
      this.drag = null;
      this.frame.classList.remove("dragging");
      document.body.classList.remove("panning");
      this.opts.onPinch?.();
    }
    // Le cadre reçoit la suite du geste, même si l'élément touché est redessiné entre-temps.
    for (const id of this.touches.keys()) {
      try {
        this.frame.setPointerCapture(id);
      } catch {
        // doigt déjà levé
      }
    }
  }

  private touchMove(e: PointerEvent): void {
    const old = this.touches.get(e.pointerId);
    if (!old) return;
    const now = { x: e.clientX, y: e.clientY };
    this.touches.set(e.pointerId, now);
    if (!this.pinching) return;
    e.stopImmediatePropagation();
    const ids = [...this.touches.keys()].slice(0, 2);
    if (this.touches.size < 2 || !ids.includes(e.pointerId)) return;
    const other = this.touches.get(ids.find((i) => i !== e.pointerId)!)!;
    const s = pinchStep(old, other, now, other);
    this.zoom(s.factor, s.from.x, s.from.y, true);
    const u = this.scale();
    this.vb = { ...this.vb, x: this.vb.x - s.dx * u, y: this.vb.y - s.dy * u };
    this.apply(true);
  }

  private touchUp(e: PointerEvent): void {
    if (!this.touches.delete(e.pointerId) || !this.pinching) return;
    e.stopImmediatePropagation();
    if (this.touches.size) return; // le doigt qui reste ne déplace rien : pas de saut
    this.pinching = false;
    this.suppressClick = true;
    setTimeout(() => (this.suppressClick = false), 0);
  }

  private onDown(e: PointerEvent): void {
    if (e.button !== 0 || this.paused) return;
    // Un bouton du cadre (zoom, ⤢) n'entame pas un glisser : son clic agit sur le dessin, rien d'autre.
    if ((e.target as Element).closest?.("button, input, select, a")) return;
    if (this.opts.noPan && (e.target as Element).closest?.(this.opts.noPan)) return;
    this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, vb: { ...this.vb }, moved: false };
  }

  private onMove(e: PointerEvent): void {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 5) return;
    if (!d.moved) {
      d.moved = true;
      this.frame.setPointerCapture(e.pointerId);
      this.frame.classList.add("dragging");
      // Pas de texte sélectionné pendant le glisser, même si le pointeur sort du cadre.
      // Au doigt, rien ne se sélectionne : la classe, posée sur la page entière, ferait recalculer tous ses styles.
      if (e.pointerType !== "touch") document.body.classList.add("panning");
      window.getSelection()?.removeAllRanges();
    }
    const s = this.scale();
    this.vb = { ...this.vb, x: d.vb.x - dx * s, y: d.vb.y - dy * s };
    this.apply(true);
  }

  private onUp(e: PointerEvent): void {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    this.drag = null;
    this.frame.classList.remove("dragging");
    document.body.classList.remove("panning");
    if (d.moved) {
      this.suppressClick = true;
      setTimeout(() => (this.suppressClick = false), 0);
    }
  }

  private onKey(e: KeyboardEvent): void {
    if (e.target !== this.frame || this.paused) return; // les nœuds gèrent leurs propres touches
    const step = 60 * this.scale();
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (e.key === "+" || e.key === "=") this.zoom(1.2);
    else if (e.key === "-") this.zoom(1 / 1.2);
    else if (e.key === "0") this.reset();
    else if (moves[e.key]) {
      this.vb = { ...this.vb, x: this.vb.x + moves[e.key]![0], y: this.vb.y + moves[e.key]![1] };
      this.apply();
    } else return;
    e.preventDefault();
  }
}
