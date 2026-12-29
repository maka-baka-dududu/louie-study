import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

function createStudioEnv(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = new THREE.Scene();
  env.background = new THREE.Color(0x16171d);
  const panel = (pos, size, color, intensity) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(size[0], size[1]),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(color).multiplyScalar(intensity),
        side: THREE.DoubleSide,
      }),
    );
    m.position.set(pos[0], pos[1], pos[2]);
    m.lookAt(0, 0, 0);
    env.add(m);
  };
  panel([4, 7, 5], [8, 5], 0xfff0d6, 2.8);
  panel([-6, 5, 4], [6, 4], 0xa8c8ff, 1.8);
  panel([0, 6, -7], [9, 4], 0xf2c97d, 2.1);
  panel([0, -4, 0], [14, 14], 0x24211e, 0.6);
  const tex = pmrem.fromScene(env, 0.03, 0.1, 30).texture;
  env.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) o.material.dispose();
  });
  pmrem.dispose();
  return tex;
}

const STATUS_META = {
  assigned: { label: "已派单", color: "#f5c869" },
  orchestrating: {
    label: "统筹中",
    color: "#f5c869",
    ringMult: 2.8,
    screenMult: 2.6,
  },
  working: {
    label: "干活中",
    color: "#3ce6a5",
    ringMult: 2.5,
    screenMult: 2.5,
  },
  reporting: {
    label: "待汇报",
    color: "#f5c869",
    ringMult: 2.4,
    screenMult: 2.2,
  },
  idle: { label: "待命", color: "#9aa3b2", ringMult: 0.9, screenMult: 1.0 },
  unknown: {
    label: "待查",
    color: "#94a3b8",
    ringMult: 0.75,
    screenMult: 0.85,
  },
  paused: {
    label: "休整中",
    color: "#6b7280",
    ringMult: 0.35,
    screenMult: 0.35,
  },
  exhausted: {
    label: "额度耗尽",
    color: "#6b7280",
    ringMult: 0.18,
    screenMult: 0.22,
  },
};

function mount(container, options = {}) {
  const onSelect =
    typeof options.onSelect === "function" ? options.onSelect : () => {};
  const onProximity =
    typeof options.onProximity === "function" ? options.onProximity : () => {};
  const onModeChange =
    typeof options.onModeChange === "function"
      ? options.onModeChange
      : () => {};
  const onReady =
    typeof options.onReady === "function" ? options.onReady : () => {};
  const onError =
    typeof options.onError === "function" ? options.onError : () => {};
  const modelUrl = options.modelUrl || "/ai-hq-assets/hq-office.glb";

  container.innerHTML = "";
  if (getComputedStyle(container).position === "static")
    container.style.position = "relative";
  container.style.overflow = "hidden";

  const canvas = document.createElement("canvas");
  canvas.className = "aihq-canvas";
  canvas.style.cssText =
    "display:block;width:100%;height:100%;touch-action:none;cursor:grab";
  const labelLayer = document.createElement("div");
  labelLayer.className = "aihq-labels";
  labelLayer.style.cssText =
    "position:absolute;inset:0;pointer-events:none;overflow:hidden";
  const loaderEl = document.createElement("div");
  loaderEl.className = "aihq-loader";
  loaderEl.innerHTML =
    '<div class="aihq-loader-ring"></div><span>正在进入 3D AI 总部…</span>';
  container.append(canvas, labelLayer, loaderEl);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
  } catch (err) {
    loaderEl.innerHTML =
      "<span>当前浏览器未开启 WebGL，无法显示 3D 办公室。</span>";
    onError(err);
    return {
      setEmployees() {},
      selectEmployee() {},
      focusView() {},
      setMode() {},
      getMode: () => "overview",
      fireDispatchBeams() {},
      resize() {},
      destroy() {},
    };
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x15212b);
  scene.fog = new THREE.FogExp2(0x15212b, 0.009);
  const envTex = createStudioEnv(renderer);
  scene.environment = envTex;
  scene.environmentIntensity = 0.84;

  const camera = new THREE.PerspectiveCamera(40, 1, 0.035, 100);
  camera.position.set(0, 8.9, 12.8);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.075;
  controls.minDistance = 2.4;
  controls.maxDistance = 58.0;
  controls.maxPolarAngle = Math.PI * 0.47;
  controls.minPolarAngle = 0.22;
  controls.target.set(0, 0.85, 0.05);
  controls.autoRotate = false;
  controls.autoRotateSpeed = 0.65;

  // Studio lighting
  const hemi = new THREE.HemisphereLight(0xdce8ff, 0x2a231c, 0.78);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.15);
  keyLight.position.set(5.5, 11.5, 8.5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 30;
  const d = 11;
  Object.assign(keyLight.shadow.camera, {
    left: -d,
    right: d,
    top: d,
    bottom: -d,
  });
  keyLight.shadow.normalBias = 0.016;
  keyLight.shadow.camera.updateProjectionMatrix();
  scene.add(keyLight);
  renderer.shadowMap.autoUpdate = false;
  const V = THREE.Vector3;
  const abort = new AbortController();
  const listen = (el, type, fn) =>
    el.addEventListener(type, fn, { signal: abort.signal });
  const templates = new Map(),
    seats = new Map(),
    keys = new Set();
  let list = options.employees || [],
    mode = "overview",
    focus = "",
    tween,
    yaw = 0,
    pitch = -0.17,
    drag,
    lastNear,
    disposed = false,
    frame,
    previous = 0;
  const signals = [];
  const eye = new V(0, 1.61, 5.98);
  const ray = new THREE.Raycaster();
  const ui = document.createElement("div");
  ui.style.cssText =
    "position:absolute;bottom:12%;left:50%;transform:translateX(-50%);display:flex;gap:8px;white-space:nowrap;z-index:4";
  container.append(ui);
  function button(text, action, host = ui) {
    const el = document.createElement("button");
    el.type = "button";
    el.textContent = text;
    el.style.cssText =
      "background:#12212ef5;border:1px solid #ceae7666;color:#ffdfa0;padding:9px 14px;border-radius:12px;cursor:pointer;pointer-events:auto;font:600 13px system-ui";
    el.onclick = action;
    host.append(el);
    return el;
  }
  function tools() {
    ui.replaceChildren();
    if (focus || mode === "wall") {
      button("↩ 返回巡视", () => setMode("patrol"));
      if (focus && options.onDetails)
        button("员工详情", () => options.onDetails(focus));
      if (focus) button("监控墙", () => setMode("wall"));
    } else if (!options.onDetails)
      button("总裁室 · 监控墙", () => setMode("wall"));
  }
  function panel(w, h, x, y, z, parent, texture) {
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({
        map: texture,
        toneMapped: false,
        fog: false,
      }),
    );
    plane.position.set(x, y, z);
    parent.add(plane);
    return plane;
  }
  function surface(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }
  function paint(r, e) {
    const ctx = r.tex.image.getContext("2d"),
      q = e.quota,
      meta = STATUS_META[e.status] || STATUS_META.unknown;
    const accent = e.status === "exhausted" ? "#a7adba" : e.accent || "#8de5d4";
    const name = e.id === "muse" ? "eggy · Muse" : e.name;
    const fill = (color, x, y, w, h) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    };
    function line(value, x, y, size, color = "#f7f4e8", width = 890) {
      ctx.font = "600 " + size + "px system-ui";
      ctx.fillStyle = color;
      let s = Array.from(String(value))
        .slice(0, 96)
        .join("")
        .replace(/\s+/g, " ");
      while (s.length > 1 && ctx.measureText(s).width > width)
        s = s.slice(0, -2) + "…";
      ctx.fillText(s, x, y);
    }
    fill("#10232f", 0, 0, 960, 540);
    fill(accent, 0, 0, 10, 540);
    line(name, 46, 72, 48, accent, 600);
    line("●  " + meta.label, 690, 70, 34, meta.color, 260);
    fill("#29414e", 46, 98, 862, 2);
    line("当前任务", 46, 145, 27, "#a6bfcb");
    line(e.currentTask || "待同步", 46, 200, 41);
    line("任务进度", 46, 263, 27, "#a6bfcb");
    line("剩余额度", 490, 263, 27, "#a6bfcb");
    line(
      e.progress != null ? e.progress + "%" : e.completion || "未上报",
      46,
      317,
      38,
      accent,
      405,
    );
    line(
      q?.remaining != null
        ? q.remaining + (q.total != null ? " / " + q.total : "")
        : e.status === "exhausted"
          ? "耗尽"
          : "待查",
      490,
      317,
      38,
      "#f4d7a0",
      405,
    );
    fill("#29414e", 46, 350, 862, 2);
    line("最近产出", 46, 399, 27, "#a6bfcb");
    line(e.output || "暂无上报", 46, 455, 36);
    line(
      "任务更新  " +
        (e.stamp || "待同步") +
        "     /     额度更新  " +
        (e.quotaStamp || "待同步"),
      46,
      514,
      24,
      "#95b2c0",
    );
    r.tex.needsUpdate = true;
    r.label.textContent = name + " · " + meta.label;
    r.label.style.borderColor = accent;
    const plate = r.plate.image.getContext("2d");
    plate.fillStyle = "#172634";
    plate.fillRect(0, 0, 480, 144);
    plate.fillStyle = accent;
    plate.font = "bold 62px system-ui";
    plate.textAlign = "center";
    plate.fillText(name, 240, 94, 440);
    r.plate.needsUpdate = true;
    r.screen.material.color.setScalar(e.status === "exhausted" ? 0.38 : 1);
  }
  function freeSeat(r) {
    r.label.remove();
    r.root.removeFromParent();
    r.wall.removeFromParent();
    for (const m of [r.wall, r.screen, r.sign]) {
      m.geometry.dispose();
      m.material.dispose();
    }
    r.tex.dispose();
    r.plate.dispose();
  }
  function rebuild() {
    if (!templates.size) return;
    const cols = Math.max(3, Math.ceil(Math.sqrt(list.length * 1.25))),
      rows = Math.ceil(list.length / cols);
    const width = Math.min(4.92 / cols, 4.45 / rows);
    for (const [id, r] of seats)
      if (!list.some((e) => e.id === id)) {
        freeSeat(r);
        seats.delete(id);
      }
    list.forEach((e, i) => {
      let r = seats.get(e.id);
      if (!r) {
        const key = templates.has(e.id) ? e.id : "codex";
        const root = templates.get(key).clone();
        const joint = (n) => root.getObjectByName("Emp_" + key + "_" + n);
        const tex = surface(960, 540),
          plate = surface(480, 144);
        const screen = panel(0.966, 0.543, 0, 1.19, -0.304, root, tex);
        const sign = panel(0.49, 0.147, -0.77, 0.859, -0.298, root, plate);
        const wall = panel(1, 0.5625, 0, 0, -6.06, scene, tex);
        root.userData.emp = wall.userData.emp = e.id;
        const label = button("", () => inspect(e.id), labelLayer);
        label.style.cssText +=
          ";position:absolute;transform:translate(-50%,-100%);font-size:12px;padding:5px 9px;white-space:nowrap";
        r = {
          root,
          screen,
          sign,
          wall,
          tex,
          plate,
          label,
          worker: root.getObjectByName("Worker_" + key),
          head: joint("Head"),
          torso: joint("Torso"),
          left: joint("ArmL"),
          right: joint("ArmR"),
        };
        seats.set(e.id, r);
        scene.add(root);
      }
      r.e = e;
      r.index = i;
      const columns =
        list.length > 12
          ? [-5.9, -3.75, -1.6, 1.6, 3.75, 5.9]
          : [-5.1, -1.95, 1.95, 5.1];
      const row = Math.floor(i / columns.length);
      const x = columns[i % columns.length],
        z = list.length > 8 ? -0.48 + 2.55 * row : 0.45 + 3.28 * row;
      r.root.scale.x = list.length > 12 ? 0.88 : 1;
      r.root.position.set(x, 0, z);
      r.wall.position.set(
        3.6 +
          ((i % cols) -
            (Math.min(cols, list.length - Math.floor(i / cols) * cols) - 1) /
              2) *
            width,
        1.72 + ((rows - 1) / 2 - Math.floor(i / cols)) * width * 0.6,
        -6.06,
      );
      r.wall.scale.setScalar(width * 0.96);
      const signature = JSON.stringify([
        e.status,
        e.quota,
        e.currentTask,
        e.progress,
        e.completion,
        e.output,
        e.name,
        e.accent,
        e.stamp,
        e.quotaStamp,
      ]);
      if (signature !== r.signature) {
        paint(r, e);
        r.signature = signature;
      }
    });
    renderer.shadowMap.needsUpdate = true;
    if (focus && !seats.has(focus)) setMode("overview");
  }
  function pose() {
    const a = camera.aspect;
    if (focus) {
      const p = seats.get(focus).screen.getWorldPosition(new V());
      return [
        p
          .clone()
          .add(
            new V(
              0,
              0,
              Math.max(0.445, 0.525 / a) /
                Math.tan((camera.fov * Math.PI) / 360),
            ),
          ),
        p,
      ];
    }
    if (mode === "wall")
      return [new V(3.6, 1.62, -6.06 + 3.66), new V(3.6, 1.62, -6.06)];
    if (mode === "patrol")
      return [
        eye.clone(),
        eye
          .clone()
          .add(
            new V(0, 0, -2).applyEuler(new THREE.Euler(pitch, yaw, 0, "YXZ")),
          ),
      ];
    const k = Math.max(1, 1.37 / a);
    return [new V(0, 13 * k, 14 * k), new V(0, 0.36, 0.32)];
  }
  function move(instant = false) {
    const [end, target] = pose();
    if (model) {
      model.getObjectByName("Envelope").visible = mode !== "overview";
      model.getObjectByName("CEO").visible = mode !== "wall";
    }
    controls.enabled = mode === "overview";
    controls.autoRotate = false;
    keys.clear();
    drag = null;
    camera.updateProjectionMatrix();
    tween = {
      start: performance.now(),
      p: camera.position.clone(),
      t: camera.position
        .clone()
        .add(camera.getWorldDirection(new V()).multiplyScalar(3)),
      end,
      target,
    };
    if (instant) {
      camera.position.copy(end);
      controls.target.copy(target);
      camera.lookAt(target);
      tween = null;
    }
    for (const [id, r] of seats) {
      r.worker.visible = id !== focus;
      r.label.hidden = !!focus || mode === "wall";
    }
    tools();
  }
  function setMode(m) {
    focus = "";
    mode = m === "wall" || m === "patrol" ? m : "overview";
    camera.fov =
      mode === "overview"
        ? 40
        : mode === "wall"
          ? Math.max(60, (2 * Math.atan(0.74 / camera.aspect) * 180) / Math.PI)
          : 58;
    move();
    onModeChange(mode);
    onProximity(null);
  }
  function inspect(id) {
    if (!seats.has(id)) return;
    focus = id;
    mode = "monitor";
    camera.fov = 54;
    move();
    onModeChange(mode);
    onSelect(id);
  }
  function focusView(m) {
    if (seats.has(m)) inspect(m);
    else {
      setMode(m);
      controls.autoRotate = m === "orbit";
    }
  }
  function resize() {
    const w = container.clientWidth || 1,
      h = container.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    if (mode === "wall")
      camera.fov = Math.max(
        60,
        (2 * Math.atan(0.74 / camera.aspect) * 180) / Math.PI,
      );
    move(true);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  listen(window, "keydown", (e) => {
    if (e.target?.closest?.("input,textarea,[contenteditable]")) return;
    if (e.code === "Escape" && (mode === "wall" || focus)) setMode("patrol");
    if (mode === "patrol") keys.add(e.code);
  });
  listen(window, "keyup", (e) => keys.delete(e.code));
  listen(window, "blur", () => keys.clear());
  listen(canvas, "pointerdown", (e) => {
    drag = { x: e.clientX, y: e.clientY, dist: 0 };
    if (mode === "overview" && tween) tween = null;
    if (mode === "patrol") canvas.setPointerCapture(e.pointerId);
  });
  listen(canvas, "pointermove", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    drag.dist += Math.hypot(dx, dy);
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (mode === "patrol") {
      yaw -= dx * 0.005;
      pitch = THREE.MathUtils.clamp(pitch - dy * 0.005, -0.95, 0.85);
    }
  });
  listen(canvas, "pointercancel", () => (drag = null));
  listen(canvas, "pointerup", (e) => {
    const click = drag && drag.dist < 7;
    drag = null;
    if (!click || focus) return;
    const rect = canvas.getBoundingClientRect();
    ray.setFromCamera(
      {
        x: (2 * (e.clientX - rect.left)) / rect.width - 1,
        y: 1 - (2 * (e.clientY - rect.top)) / rect.height,
      },
      camera,
    );
    const hit = ray.intersectObjects(
      [...seats.values()].flatMap((r) => [r.root, r.wall]),
      true,
    )[0];
    let obj = hit?.object;
    while (obj && !obj.userData.emp) obj = obj.parent;
    if (obj) inspect(obj.userData.emp);
  });
  function walk(dt) {
    const held = (...codes) => Number(codes.some((k) => keys.has(k)));
    yaw += (held("KeyQ") - held("KeyE")) * dt * 1.7;
    const f = held("KeyW", "ArrowUp") - held("KeyS", "ArrowDown"),
      s = held("KeyD", "ArrowRight") - held("KeyA", "ArrowLeft");
    const step =
      (dt * (held("ShiftLeft", "ShiftRight") ? 4.3 : 2.65)) /
      Math.max(1, Math.hypot(f, s));
    function blocked(x, z) {
      if (Math.abs(x) > 7.62 || z < -5.86 || z > 6.18) return true;
      if (
        (Math.abs(z + 2) < 0.21 && Math.abs(x) > 1.7) ||
        (z < -1.8 && Math.abs(x) < 0.26)
      )
        return true;
      if (
        z < -2.37 &&
        (x > 5.56 ||
          (x > 1.69 && x < 5.44 && z > -4.85 && z < -2.69) ||
          (x < -1.56 && x > -6.46 && z > -5.68 && z < -2.58))
      )
        return true;
      for (const { root } of seats.values()) {
        const p = root.position;
        if (
          (Math.abs(p.x - x) < 1.24 && z > p.z - 0.83 && z < p.z + 0.58) ||
          (Math.abs(p.x - x) < 0.52 && Math.abs(p.z + 0.56 - z) < 0.58)
        )
          return true;
      }
      return false;
    }
    const x = eye.x + step * (s * Math.cos(yaw) - f * Math.sin(yaw)),
      z = eye.z - step * (f * Math.cos(yaw) + s * Math.sin(yaw));
    if (!blocked(x, eye.z)) eye.x = x;
    if (!blocked(eye.x, z)) eye.z = z;
    camera.position.copy(eye);
    camera.rotation.set(pitch, yaw, 0, "YXZ");
    let near = null,
      d = 1.38;
    for (const [id, r] of seats) {
      const p = r.root.position,
        dist = Math.hypot(p.x - eye.x, p.z + 0.47 - eye.z);
      if (dist < d && eye.z > p.z) {
        near = id;
        d = dist;
      }
    }
    if (near !== lastNear) {
      lastNear = near;
      if (near && (f || s)) inspect(near);
    }
  }
  function animate(now) {
    frame = requestAnimationFrame(animate);
    if (document.hidden || now - previous < (camera.aspect < 1 ? 31 : 14))
      return;
    const dt = Math.min(0.05, (now - previous) / 1000);
    previous = now;
    if (tween) {
      const u = THREE.MathUtils.clamp((now - tween.start) / 670, 0, 1),
        v = u * u * (3 - 2 * u);
      camera.position.lerpVectors(tween.p, tween.end, v);
      controls.target.lerpVectors(tween.t, tween.target, v);
      camera.lookAt(controls.target);
      if (u >= 1) tween = null;
    } else if (mode === "overview") controls.update();
    else if (mode === "patrol") walk(dt);
    camera.updateMatrixWorld();
    for (const r of seats.values()) {
      const t = now * 0.001 + r.index * 2.3,
        busy = ["working", "orchestrating"].includes(r.e.status),
        off = r.e.status === "exhausted";
      r.torso.rotation.x = off
        ? 0.97
        : busy
          ? 0.067 + Math.sin(t * 3) * 0.012
          : Math.sin(t * 1.55) * 0.012;
      r.head.rotation.x = off
        ? 0.34
        : busy
          ? 0.095 + Math.sin(t * 4) * 0.028
          : Math.sin(t) * 0.045;
      r.head.rotation.y = Math.sin(t * 1.37) * (busy ? 0.075 : 0.18);
      const typing = busy
        ? 0.034 * Math.sin(14 * t) * Math.cos(t * 1.3)
        : 0.009 * Math.sin(t * 1.55);
      r.left.rotation.x = (off ? -1.56 : busy ? -0.225 : -0.14) + typing;
      r.right.rotation.x = (off ? -1.56 : busy ? -0.225 : -0.14) - typing;
      if (focus || mode === "wall") continue;
      const pt = r.root.position.clone().add(new V(0, 1.89, 0.5));
      const far = mode === "patrol" && pt.distanceTo(camera.position) > 5;
      pt.project(camera);
      r.label.hidden =
        far ||
        Math.abs(pt.z) > 1 ||
        (camera.aspect < 0.8 && mode === "overview");
      if (!r.label.hidden) {
        r.label.style.left = (1 + pt.x) * 50 + "%";
        r.label.style.top = (1 - pt.y) * 50 + "%";
      }
    }
    for (let i = signals.length - 1; i >= 0; i--) {
      const beam = signals[i],
        elapsed = now - beam.userData.start;
      beam.material.opacity = Math.max(0, 1 - elapsed / 1450);
      if (elapsed > 1450) {
        release(beam);
        beam.removeFromParent();
        signals.splice(i, 1);
      }
    }
    renderer.render(scene, camera);
  }
  function release(model) {
    model.traverse((o) => {
      o.material?.map?.dispose();
      o.geometry?.dispose();
      o.material?.dispose();
    });
  }
  let model;
  resize();
  new GLTFLoader().load(
    modelUrl,
    (g) => {
      if (disposed) {
        release(g.scene);
        return;
      }
      model = g.scene;
      model.traverse((o) => {
        if (o.isMesh) {
          o.castShadow =
            !o.material.transparent && o.parent.name !== "Envelope";
          o.receiveShadow = true;
        }
        if (o.name.startsWith("Station_")) {
          templates.set(o.name.slice(8), o);
          o.visible = false;
        }
      });
      scene.add(model);
      const signText = (title, x, z, y, w, h) => {
        const texture = surface(1024, 160),
          ctx = texture.image.getContext("2d");
        ctx.fillStyle = "#182e37";
        ctx.fillRect(0, 0, 1024, 160);
        ctx.fillStyle = "#e5c48c";
        ctx.fillRect(0, 0, 14, 160);
        ctx.font = "600 70px system-ui";
        ctx.textAlign = "center";
        ctx.fillText(title, 512, 106, 954);
        return panel(w, h, x, y, z, model, texture);
      };
      signText(
        "01     /     BOARDROOM     会议室",
        -4.94,
        -1.956,
        2.25,
        2.62,
        0.41,
      );
      signText(
        "02     /     PRESIDENT     总裁室",
        4.94,
        -1.956,
        2.25,
        2.62,
        0.41,
      );
      signText(
        "LOUIE      /      AI   HEADQUARTERS",
        0,
        6.49,
        1.68,
        5.25,
        0.82,
      ).rotation.y = Math.PI;

      for (const o of templates.values()) {
        o.removeFromParent();
        o.visible = true;
      }
      rebuild();
      move(true);
      loaderEl.remove();
      onReady();
      frame = requestAnimationFrame(animate);
    },
    undefined,
    (err) => {
      loaderEl.textContent = "楼层加载失败，请刷新重试";
      onError(err);
    },
  );
  return {
    resize,
    setMode,
    getMode: () => mode,
    focusView,
    selectEmployee(id, fly) {
      if (fly) inspect(id);
      else if (!id && focus) setMode("patrol");
    },
    setEmployees(next) {
      list = next;
      rebuild();
    },
    fireDispatchBeams(ids) {
      const from = seats.get("muse")?.root.position;
      for (const id of ids) {
        const to = seats.get(id)?.root.position;
        if (!from || !to || from === to) continue;
        const curve = new THREE.QuadraticBezierCurve3(
          from.clone().setY(1.3),
          from.clone().lerp(to, 0.5).setY(4),
          to.clone().setY(1.3),
        );
        const beam = new THREE.Mesh(
          new THREE.TubeGeometry(curve, 24, 0.014, 5, false),
          new THREE.MeshBasicMaterial({
            color: 0xffcd71,
            transparent: true,
            depthWrite: false,
          }),
        );
        beam.userData.start = performance.now();
        signals.push(beam);
        scene.add(beam);
      }
      for (const id of ids)
        seats
          .get(id)
          ?.label.animate(
            [{ boxShadow: "0 0 26px #ffca75" }, { boxShadow: "none" }],
            { duration: 750, iterations: 3 },
          );
    },
    destroy() {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      abort.abort();
      controls.dispose();
      signals.forEach(release);
      for (const r of seats.values()) freeSeat(r);
      for (const o of templates.values()) release(o);
      if (model) release(model);
      envTex.dispose();
      renderer.dispose();
      container.replaceChildren();
    },
  };
}
window.LouieAiHq3D = { mount };
window.LouieAiHq3DReady = true;
