// <can-3d> — WebGL Red Bull can with swappable flavors.
//  • Classic "Original" = the Sketchfab FBX (moonlightwalker, CC-BY-4.0).
//  • Editions = the flavored OBJ (2 materials: Brushed_metal + body label),
//    where only the body label texture is swapped per flavor.
// Attributes:
//   model-url    classic .fbx
//   label-url    classic base-colour atlas (its own UVs)
//   normal-url   classic normal map
//   flavor-model flavored .obj (shared body for all editions)
//   flavor-url   current edition label texture ("" or absent = classic)
//   accent       fallback colour
//   crack-token  change to fire the open/squash animation
(() => {
  let libs = null;
  const loadLibs = () =>
    (libs ||= Promise.all([
      import("three"),
      import("three/addons/loaders/FBXLoader.js"),
    ]).then(([THREE, fbx]) => ({ THREE, FBXLoader: fbx.FBXLoader })));

  const TARGET_H = 6.2;

  class Can3D extends HTMLElement {
    static get observedAttributes() {
      return ["accent", "model-url", "label-url", "normal-url", "flavor-model", "flavor-url", "crack-token",
              "modelurl", "labelurl", "normalurl", "flavormodel", "flavorurl", "cracktoken"];
    }

    _attr(kebab) {
      return this.getAttribute(kebab) || this.getAttribute(kebab.replace(/-/g, "")) || "";
    }

    connectedCallback() {
      if (this._booted) return;
      this._booted = true;
      this.style.display = "block";
      this.style.width = this.style.width || "100%";
      this.style.height = this.style.height || "100%";
      this.style.pointerEvents = "none";
      this._boot().catch((e) => console.warn("can-3d", e));
    }

    disconnectedCallback() {
      cancelAnimationFrame(this._raf);
      this._ro && this._ro.disconnect();
      if (this._renderer) { this._renderer.dispose(); this._renderer.forceContextLoss?.(); }
    }

    attributeChangedCallback(name, oldV, newV) {
      if (!this._ready || oldV === newV) return;
      if (name === "crack-token" || name === "cracktoken") { if (oldV !== null) this.pop(); return; }
      if (name === "flavor-url" || name === "flavorurl") { this._applyFlavor(); }
    }

    async _boot() {
      const { THREE, FBXLoader } = await loadLibs();
      this.THREE = THREE; this.FBXLoader = FBXLoader;

      const scene = new THREE.Scene();
      this._scene = scene;

      const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
      camera.position.set(0, 0.4, 19);
      camera.lookAt(0, 0, 0);
      this._camera = camera;

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.domElement.style.cssText = "display:block;width:100%;height:100%";
      this.appendChild(renderer.domElement);
      this._renderer = renderer;

      // soft studio environment for metal reflections
      const envCanvas = document.createElement("canvas");
      envCanvas.width = 128; envCanvas.height = 128;
      const ec = envCanvas.getContext("2d");
      const eg = ec.createLinearGradient(0, 0, 0, 128);
      eg.addColorStop(0, "#f6f8fa"); eg.addColorStop(0.5, "#cfd3d8"); eg.addColorStop(1, "#8f949a");
      ec.fillStyle = eg; ec.fillRect(0, 0, 128, 128);
      ec.globalAlpha = 0.5; ec.fillStyle = "#ffffff";
      ec.fillRect(18, 20, 15, 72); ec.fillRect(92, 30, 10, 56);
      ec.globalAlpha = 1;
      const envTex = new THREE.CanvasTexture(envCanvas);
      envTex.mapping = THREE.EquirectangularReflectionMapping;
      envTex.colorSpace = THREE.SRGBColorSpace;
      scene.environment = envTex;

      scene.add(new THREE.AmbientLight(0xffffff, 0.65));
      const key = new THREE.DirectionalLight(0xffffff, 1.7); key.position.set(-4, 6, 7); scene.add(key);
      const fill = new THREE.DirectionalLight(0xffffff, 0.6); fill.position.set(5, -1, 3); scene.add(fill);
      const rim = new THREE.DirectionalLight(0xe6ecff, 1.0); rim.position.set(2, 3, -6); scene.add(rim);

      const group = new THREE.Group();
      this._group = group;
      scene.add(group);

      // contact shadow
      const shadowCanvas = document.createElement("canvas");
      shadowCanvas.width = shadowCanvas.height = 128;
      const sc = shadowCanvas.getContext("2d");
      const sg = sc.createRadialGradient(64, 64, 4, 64, 64, 62);
      sg.addColorStop(0, "rgba(0,0,0,.4)"); sg.addColorStop(1, "rgba(0,0,0,0)");
      sc.fillStyle = sg; sc.fillRect(0, 0, 128, 128);
      const shadow = new THREE.Mesh(
        new THREE.PlaneGeometry(3.6, 1.3),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false })
      );
      shadow.rotation.x = -Math.PI / 2; shadow.position.y = -TARGET_H / 2 - 0.05;
      this._shadow = shadow; scene.add(shadow);

      this._t = 0; this._crack = null; this._paused = false;
      this._texLoader = new THREE.TextureLoader();
      this._flavorTexCache = {};

      // ---- shared brushed-metal material for the flavored can ----
      this._metalMat = new THREE.MeshPhysicalMaterial({
        color: 0xcfd2d6, metalness: 1, roughness: 0.3, envMapIntensity: 0.7,
      });

      // ---- classic model (Sketchfab FBX) ----
      const [colorMap, normalMap] = await Promise.all([
        this._loadTex(this._attr("label-url"), true),
        this._loadTex(this._attr("normal-url"), false),
      ]);
      const classicMat = new THREE.MeshPhysicalMaterial({
        map: colorMap || null, normalMap: normalMap || null,
        normalScale: new THREE.Vector2(0.4, 0.4),
        color: colorMap ? 0xffffff : (this._attr("accent") || "#e8001c"),
        metalness: 0.9, roughness: 0.33, envMapIntensity: 0.9,
        clearcoat: 0.25, clearcoatRoughness: 0.3,
      });
      try {
        const obj = await new FBXLoader().loadAsync(this._attr("model-url"));
        obj.traverse((c) => { if (c.isMesh) c.material = classicMat; });
        // match the flavored editions' size, then user tweak: a touch thinner + taller
        this._fit(obj, 1.07, 1.0167, 1.07);
        this._classic = obj; group.add(obj);
      } catch (e) { console.warn("can-3d: classic FBX failed", e); }

      group.rotation.y = 0.35;
      this._ready = true;
      this._applyFlavor();          // pick classic or an edition from flavor-url
      // preload the flavored model in the background so switching is instant
      if (this._attr("flavor-model")) setTimeout(() => this._ensureFlavorModel(), 500);

      this._ro = new ResizeObserver(() => this._resize());
      this._ro.observe(this);
      this._resize();

      const loop = () => {
        if (this._paused) return;
        this._raf = requestAnimationFrame(loop);
        this._tick();
        renderer.render(scene, camera);
      };
      loop();
      if (!window.__can3d) window.__can3d = this;
    }

    _loadTex(url, srgb) {
      const THREE = this.THREE;
      return new Promise((res) => {
        if (!url) return res(null);
        this._texLoader.load(url, (t) => {
          t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          t.wrapS = t.wrapT = THREE.RepeatWrapping;
          t.flipY = true;
          t.anisotropy = this._renderer.capabilities.getMaxAnisotropy();
          t.needsUpdate = true; res(t);
        }, undefined, () => res(null));
      });
    }

    // show either the classic model or the flavored edition (per flavor-url)
    async _applyFlavor() {
      const url = this._attr("flavor-url");
      this.dispatchEvent(new CustomEvent("flavor-loading"));
      const done = () => this.dispatchEvent(new CustomEvent("flavor-ready", { detail: { url } }));
      if (!url) {                                   // classic
        if (this._classic) this._classic.visible = true;
        if (this._flavor) this._flavor.visible = false;
        done(); return;
      }
      await this._ensureFlavorModel();
      if (!this._flavor) {                           // load failed → keep classic, surface error
        this.dispatchEvent(new CustomEvent("flavor-error", { detail: { error: this._flavorError || "model did not load" } }));
        done(); return;
      }
      await this._setFlavorTexture(url);
      if (this._classic) this._classic.visible = false;
      this._flavor.visible = true;
      done();
    }

    async _ensureFlavorModel() {
      if (this._flavor || this._flavorLoading) { return this._flavorLoading; }
      const THREE = this.THREE;
      const modelUrl = this._attr("flavor-model");
      if (!modelUrl) return;
      this._flavorLoading = (async () => {
        try {
          const obj = await new this.FBXLoader().loadAsync(modelUrl);
          this._flavorLabelMat = new THREE.MeshPhysicalMaterial({
            color: 0xffffff, metalness: 0.35, roughness: 0.5, envMapIntensity: 0.4,
          });
          // the flavored can is one mesh with a [label, metal] material array
          obj.traverse((c) => {
            if (!c.isMesh) return;
            const mats = Array.isArray(c.material) ? c.material : [c.material];
            const mapped = mats.map((m) => {
              const n = (m && m.name || "").toLowerCase();
              return /brush|metal/.test(n) ? this._metalMat : this._flavorLabelMat;
            });
            c.material = mapped.length === 1 ? mapped[0] : mapped;
          });
          this._fit(obj);
          obj.rotation.y = -1.3;          // orient the front label toward camera (tuned)
          obj.visible = false;
          this._flavor = obj;
          this._group.add(obj);
        } catch (e) { console.warn("can-3d: flavor FBX failed", e); this._flavorError = String(e); }
      })();
      return this._flavorLoading;
    }

    async _setFlavorTexture(url) {
      const THREE = this.THREE;
      if (!this._flavorLabelMat) return;
      let tex = this._flavorTexCache[url];
      if (!tex) {
        tex = await new Promise((res) => this._texLoader.load(url, (t) => {
          t.colorSpace = THREE.SRGBColorSpace;
          t.wrapS = t.wrapT = THREE.RepeatWrapping;
          t.flipY = true;
          t.anisotropy = this._renderer.capabilities.getMaxAnisotropy();
          res(t);
        }, undefined, () => res(null)));
        if (tex) this._flavorTexCache[url] = tex;
      }
      if (tex) { this._flavorLabelMat.map = tex; this._flavorLabelMat.needsUpdate = true; }
    }

    // centre at origin and scale so height == TARGET_H
    _fit(obj, sx = 1, sy = 1, sz = 1) {
      const THREE = this.THREE;
      const box = new THREE.Box3().setFromObject(obj);
      const size = new THREE.Vector3(); box.getSize(size);
      const h = Math.max(size.x, size.y, size.z) || 1;
      const s = TARGET_H / h;
      obj.scale.set(s * sx, s * sy, s * sz);   // per-axis tweak, centering applied after
      const box2 = new THREE.Box3().setFromObject(obj);
      const c2 = new THREE.Vector3(); box2.getCenter(c2);
      obj.position.sub(c2);
    }

    pop() { this._crack = 0; }

    freeze() { this._paused = true; cancelAnimationFrame(this._raf); this._renderer.render(this._scene, this._camera); }
    thaw() {
      if (!this._paused) return; this._paused = false;
      const loop = () => { if (this._paused) return; this._raf = requestAnimationFrame(loop); this._tick(); this._renderer.render(this._scene, this._camera); };
      loop();
    }

    _resize() {
      const w = this.clientWidth || 220, h = this.clientHeight || 310;
      this._renderer.setSize(w, h, false);
      this._camera.aspect = w / h;
      this._camera.updateProjectionMatrix();
    }

    _tick() {
      this._t += 0.016;
      const g = this._group;
      g.rotation.y = 0.35 + Math.sin(this._t * 0.42) * 0.28;

      let squash = 1, lift = 0, tilt = 0;
      if (this._crack !== null) {
        this._crack += 0.016;
        const p = this._crack / 0.55;
        if (p >= 1) { this._crack = null; }
        else {
          const e = Math.sin(p * Math.PI);
          squash = 1 - 0.1 * Math.sin(p * Math.PI * 2) * (1 - p);
          lift = e * 0.3;
          tilt = Math.sin(p * Math.PI * 3) * 0.08 * (1 - p);
        }
      }
      g.scale.set(2 - squash, squash, 2 - squash);
      g.position.y = lift + Math.sin(this._t * 0.9) * 0.06;
      g.rotation.z = tilt;
      if (this._shadow) {
        this._shadow.material.opacity = 1 - lift * 0.9;
        this._shadow.scale.setScalar(1 - lift * 0.22);
      }
    }
  }

  if (!customElements.get("can-3d")) customElements.define("can-3d", Can3D);
})();
