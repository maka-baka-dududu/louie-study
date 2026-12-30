import { blocked, chiefChair, nearChiefChair, roomAt, viewpoints } from "./plan.mjs";
import {furnish} from "./interior.mjs";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

function createStudioEnv(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = new THREE.Scene();
  env.background = new THREE.Color(0xadbac2);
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
  panel([4, 7, 5], [8, 5], 0xfffdf9, 2.6);
  panel([-6, 5, 4], [6, 4], 0xe0ecff, 2.5);
  panel([0, 6, -7], [9, 4], 0xfffbf1, 2.2);
  panel([0, -4, 0], [14, 14], 0xafafaa, 0.92);
  const tex = pmrem.fromScene(env, 0.03, 0.1, 30).texture;
  env.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) o.material.dispose();
  });
  pmrem.dispose();
  return tex;
}

const STATUS_META = {
  stale: { label: "上报过期", color: "#efc584" },
  done: { label: "已完成", color: "#94d4ef" },
  offline: { label: "同步中断", color: "#efc584" },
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
    label: "待同步",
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
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = .99;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xebf3f9);
  scene.fog = new THREE.Fog(0xe8f3fb, 12, 76);
  const envTex = createStudioEnv(renderer);
  scene.environment = envTex;
  scene.environmentIntensity = 0.64;

  const camera = new THREE.PerspectiveCamera(40, 1, 0.035, 100);
  camera.position.set(0, 1.65, 8.08);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.075;
  controls.minDistance = 2.4;
  controls.maxDistance = 78.0;
  controls.maxPolarAngle = Math.PI * 0.47;
  controls.minPolarAngle = 0.22;
  controls.target.set(0, 0.85, 0.05);
  controls.autoRotate = false;
  controls.autoRotateSpeed = 0.65;

  // Neutral ceiling bounce and cool daylight from the curtain wall
  const hemi = new THREE.HemisphereLight(0xfffefc, 0xdbe5ee, .89);
  scene.add(hemi);
  const daylight = new THREE.DirectionalLight(0xe1eeff, .49);
  daylight.position.set(5,3,-3);
  scene.add(daylight);
  const wash = new THREE.PointLight(0xf6fbff,1.42,4,1.8);
  wash.position.set(0,2.68,-.93);
  scene.add(wash);
  const libraryLight = new THREE.PointLight(0xf9fbff, 2.6, 5, 1.8);
  libraryLight.position.set(2.68,2.52,-3.76);
  scene.add(libraryLight);

  const keyLight = new THREE.DirectionalLight(0xfffaf4, 1.61);
  keyLight.position.set(-10, 9, 4.5);
  keyLight.castShadow = true;
  const shadowSize=container.clientWidth<820?1024:2048;
  keyLight.shadow.mapSize.set(shadowSize, shadowSize);
  keyLight.shadow.radius=4;
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 30;
  const d = 12;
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
    mode = options.initialMode === "overview" ? "overview" : "patrol",
    focus = "",
    tween,
    yaw = 0,
    pitch = -0.095,
    drag,
    disposed = false,
    frame,
    previous = 0;
  const signals = [];
  // Only translate this standing eye from movement input. A screen view
  // leaves both the eye and look angles untouched until the user returns.
  const eye = new V(0, 1.65, 8.08);
  const ray = new THREE.Raycaster();
  const ui = document.createElement("div");
  ui.className = "hq-scene-actions";
  ui.style.cssText =
    "position:absolute;bottom:max(12%,82px);left:50%;transform:translateX(-50%);display:flex;gap:8px;white-space:nowrap;z-index:4";
  container.append(ui);
  function button(text, action, host = ui) {
    const el = document.createElement("button");
    el.type = "button";
    el.textContent = text;
    el.style.cssText =
      "background:#fffffff2;box-shadow:0 3px 16px #20323f24;border:1px solid #dee6e7;color:#20434b;padding:9px 14px;border-radius:12px;cursor:pointer;pointer-events:auto;font:600 13px system-ui";
    el.onclick = action;
    host.append(el);
    return el;
  }
  let room = "office", seated = false, sitAvailable = false;
  function canSit() {
    return !!model && !tween && mode === "patrol" && !focus && !seated && nearChiefChair(eye.x, eye.z);
  }
  // The chair is a collision obstacle for walkers. Approach from its clear left side.
  function sitDown() {
    if (!canSit()) return;
    seated = true;
    eye.set(chiefChair.x, 1.285, chiefChair.z);
    yaw = Math.PI;
    pitch = -.105;
    move();
  }
  function standUp() {
    if (!seated) return;
    seated = false;
    const [x,z,angle,tilt] = viewpoints.desk;
    eye.set(x,1.65,z);
    yaw = angle;
    pitch = tilt;
    move();
  }
  function updateRoom(force = false) {
    const next = roomAt(eye.x,eye.z);
    if (!force && room === next) {
      if (sitAvailable !== canSit()) tools();
      return;
    }
    room = next;
    options.onRoomChange?.(room);
    tools();
  }
  function goToRoom(id) {
    if (!Object.hasOwn(viewpoints, id)) return;
    seated = false;
    const [x,z,angle,tilt] = viewpoints[id];
    eye.set(x,1.65,z);
    yaw = angle;
    pitch = tilt;
    mode = "patrol";
    focus = "";
    // A direct room jump must not interpolate through a wall or desk.
    move(true);
    onModeChange(mode);
    updateRoom(true);
  }
  function tools() {
    sitAvailable = canSit();
    ui.replaceChildren();
    container.toggleAttribute("data-seated",seated && mode === "patrol");
    if (mode !== "patrol") {
      button("↩ 返回巡视", () => setMode("patrol"));
      if (focus && options.onDetails)
        button("员工详情", () => options.onDetails(focus));
    } else if (seated) {
      button("起身", standUp).title = "回到办公桌旁 (Esc)";
    } else if (sitAvailable) {
      button("坐下", sitDown).dataset.sit = "true";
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
    line(["stale", "offline"].includes(e.status) ? "上次任务" : "当前任务", 46, 145, 27, "#a6bfcb");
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
    r.label.style.borderBottom = "3px solid "+accent;
    const plate = r.plate.image.getContext("2d");
    plate.fillStyle = "#eff3f5";
    plate.fillRect(0, 0, 480, 144);
    plate.fillStyle = "#233b47";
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
  // A shared read-only summary for the boardroom and the president's desk.
  const summary = surface(1280,720);
  function updateSummary() {
    const g=summary.image.getContext("2d");
    const count=list.filter(e=>["working","orchestrating"].includes(e.status)).length;
    const reported=list.some(e=>["idle","reporting","paused","working","orchestrating","done"].includes(e.status));
    const label = list.some(e=>e.status==="offline") ? "同步中断" : count ? count+" 人上报工作中" : reported ? "暂无工作中上报" : "等待任务同步";
    g.fillStyle="#172d44"; g.fillRect(0,0,1280,720);
    function text(str,x,y,size,color,maxWidth){
      g.fillStyle=color;
      g.font="600 "+size+"px system-ui";
      g.fillText(str,x,y,maxWidth);
    }
    text("团队概览",58,97,62,"#f6faff",540);
    text(label,782,94,45,"#b4d8ff",438);
    g.fillStyle="#456789";g.fillRect(59,137,1162,2);
    const rows=Math.ceil(Math.min(8,list.length)/2);
    list.slice(0,8).forEach((e,i)=>{
      const x=63+Math.floor(i/rows)*598, y=233+i%rows*105;
      const meta=STATUS_META[e.status] || STATUS_META.unknown;
      g.fillStyle=meta.color;g.beginPath();g.arc(x+11,y-16,10,0,Math.PI*2);g.fill();
      text(e.name,x+42,y,46,"#edf5ff",319);
      text(meta.label,x+383,y,41,meta.color,166);
    });
    g.fillStyle="#214568";g.fillRect(0,600,1280,120);
    text(list.length+" 个工位",62,678,42,"#d1e8ff",420);
    text(options.onWatch?"点击查看工位监控":"点击查看监控墙",835,678,42,"#d1e8ff",385);
    summary.needsUpdate=true;
  }
  function rebuild() {
    if (!templates.size) return;
    updateSummary();
    model.getObjectByName("Supply").visible = list.length<8;
    const cols = Math.max(3, Math.ceil(Math.sqrt(list.length * 1.25))),
      rows = Math.ceil(list.length / cols);
    const width = Math.min(4.78 / cols, 3.89 / rows);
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
        z = list.length > 8 ? .3 + 2.7 * row : .8 + 3.36 * row;
      r.root.scale.x = list.length > 12 ? 0.88 : 1;
      r.root.position.set(x, 0, z);
      r.wall.position.set(
        3.6 +
          ((i % cols) -
            (Math.min(cols, list.length - Math.floor(i / cols) * cols) - 1) /
              2) *
            width,
        1.64 + ((rows - 1) / 2 - Math.floor(i / cols)) * width * 0.6,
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
    interior?.update(seats);
    renderer.shadowMap.needsUpdate = true;
    if (focus && !seats.has(focus)) setMode("patrol");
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
      return [new V(3.6, 1.78, -6.06 + 3.13), new V(3.6, 1.64, -6.06)];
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
    return [new V(0, 15 * k, 16.9 * k), new V(0, 0.36, 1.5)];
  }
  function move(instant = false) {
    const a = camera.aspect;
    camera.fov = mode === "overview" ? 40 :
      mode === "wall" ? Math.max(60, 2 * Math.atan(.74 / a) * 180 / Math.PI) :
      mode === "monitor" ? 54 :
      THREE.MathUtils.clamp(2 * Math.atan(.98 / a) * 180 / Math.PI, 60, 94);
    
    const [end, target] = pose();
    if (model) {
      model.getObjectByName("Envelope").visible = mode !== "overview";
      scene.fog.near=mode==="overview"?80:12
      scene.fog.far=mode==="overview"?100:76
      scene.background.set(mode==="overview"?0xc6d1d9:0xebf3f9)
      model.getObjectByName("CEO").visible = mode !== "wall";
      const consoleGroup = model.getObjectByName("Console");
      if (consoleGroup) consoleGroup.visible = mode !== "wall";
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
    if (instant || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      camera.position.copy(end);
      controls.target.copy(target);
      camera.lookAt(target);
      tween = null;
    }
    for (const [id, r] of seats) {
      r.worker.visible = id !== focus;
      r.label.hidden = mode !== "overview";
    }
    tools();
  }
  function setMode(m) {
    if (m === "patrol" && mode === "patrol") return;
    focus = "";
    mode = m === "wall" || m === "patrol" ? m : "overview";
    move();
    onModeChange(mode);

  }
  function inspect(id) {
    if (!seats.has(id)) return;
    focus = id;
    mode = "monitor";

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
    move(true);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  listen(window, "keydown", (e) => {
    if (feeds.length || e.target?.closest?.("input,textarea,[contenteditable]")) return;
    if (e.code === "Escape") {
      if (mode !== "patrol") return setMode("patrol");
      if (seated && mode === "patrol") return standUp();
    }
    if (mode === "patrol") {
      if (e.code.startsWith("Arrow")) e.preventDefault();
      keys.add(e.code);
    }
  });
  listen(window, "keyup", (e) => keys.delete(e.code));
  listen(window, "blur", () => keys.clear());
  listen(canvas, "pointerdown", (e) => {
    drag = { x: e.clientX, y: e.clientY, dist: 0 };
    if (!e.isPrimary) { drag=null; return; }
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
    const click = drag && drag.dist+Math.hypot(e.clientX-drag.x,e.clientY-drag.y) < 6 && e.button===0;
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
    // Ignore the cutaway ceiling, but never select somebody behind a solid wall.
    const hit = ray.intersectObjects(scene.children, true).find(({object})=>{
      for(let node=object;node;node=node.parent) if(!node.visible)return false;
      return object.isMesh && !object.material.transparent
    });
    let obj = hit?.object;
    while (obj && !obj.userData.emp && !obj.userData.room) obj = obj.parent;
    if (obj?.userData.room === "chair") return sitDown();
    if (obj?.userData.room === "watch") {
      if (options.onWatch) options.onWatch();
      else setMode("wall");
      return;
    }
    if (obj?.userData.room) return goToRoom(obj.userData.room);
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
    if (seated || (!f && !s)) {
      camera.position.copy(eye);
      camera.rotation.set(pitch, yaw, 0, "YXZ");
      return;
    }
    const x = eye.x + step * (s * Math.cos(yaw) - f * Math.sin(yaw)),
      z = eye.z - step * (f * Math.cos(yaw) + s * Math.sin(yaw));
    if (!blocked(x, eye.z, seats)) eye.x = x;
    if (!blocked(eye.x, z, seats)) eye.z = z;
    updateRoom();
    camera.position.copy(eye);
    camera.rotation.set(pitch, yaw, 0, "YXZ");
  }
  // Reuse one WebGL context. While the opaque board is open, render one
  // thumbnail per tick instead of rendering the hidden full-size office.
  let feeds = [], cursor = 0;
  const lens = new THREE.PerspectiveCamera(42, 16 / 9, 0.035, 100);
  function drawFeed() {
    const {id, target} = feeds[cursor++ % feeds.length];
    const seat = seats.get(id);
    if (id && !seat) return;
    const origin = seat?.root.position;
    if (seat) {
      const side = seat.index % 2 ? -1 : 1;
      lens.position.copy(origin).add(new V(side * 1.39, 1.88, 1.26));
      lens.lookAt(origin.clone().add(new V(0, 1.08, 0.18)));
      seat.worker.visible = true;
    } else {
      lens.position.set(0, 2.4, 8.15);
      lens.lookAt(0, 1.1, 1.7);
    }
    const w = Math.min(canvas.width, canvas.height * 16 / 9, target.width);
    const h = w * 9 / 16, ratio = renderer.getPixelRatio();
    renderer.setViewport(0, 0, w / ratio, h / ratio);
    renderer.render(scene, lens);
    target.getContext("2d").drawImage(canvas, 0, canvas.height - h, w, h, 0, 0, target.width, target.height);
    renderer.setViewport(0, 0, canvas.width / ratio, canvas.height / ratio);
    if (seat) seat.worker.visible = seat.e.id !== focus;
  }
  function animate(now) {
    frame = requestAnimationFrame(animate);
    if (document.hidden || now - previous < (feeds.length ? 65 : camera.aspect < 1 ? 31 : 14))
      return;
    const dt = Math.min(0.05, (now - previous) / 1000);
    previous = now;
    if (tween) {
      const u = THREE.MathUtils.clamp((now - tween.start) / 670, 0, 1),
        v = u * u * (3 - 2 * u);
      camera.position.lerpVectors(tween.p, tween.end, v);
      controls.target.lerpVectors(tween.t, tween.target, v);
      camera.lookAt(controls.target);
      if (u >= 1) {
        tween = null;
        if (sitAvailable !== canSit()) tools();
      }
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
      if (mode !== "overview") continue;
      const pt = r.root.position.clone().add(new V(0, 1.89, 0.5));

      pt.project(camera);
      r.label.hidden =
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
    if (feeds.length) drawFeed();
    else renderer.render(scene, camera);
  }
  function release(model) {
    model.traverse((o) => {
      o.material?.map?.dispose();
      o.geometry?.dispose();
      o.material?.dispose();
    });
  }
  let model,interior;
  resize();
  new GLTFLoader().load(
    modelUrl,
    (g) => {
      if (disposed) {
        release(g.scene);
        return;
      }
      model = g.scene;
      interior=furnish(model);
      model.traverse((o) => {
        if (o.isMesh) {
          o.castShadow =
            !o.material.transparent && !o.isInstancedMesh && o.parent.name !== "Envelope" && o.material.name!=="lamp" && o.material.name!=="down";
          o.receiveShadow = true;
        }
        if (o.name.startsWith("Station_")) {
          templates.set(o.name.slice(8), o);
          o.visible = false;
        }
      });
      scene.add(model);
      function plaque(primary, secondary, x,z,y,w,h, large=false) {
        const texture=surface(1024,384),g=texture.image.getContext("2d")
        if (!large) {
          g.fillStyle="#213649";g.fillRect(0,0,1024,384)
          g.fillStyle="#7fbbff";g.fillRect(0,0,9,384)
        }
        g.textAlign="center"
        g.fillStyle=large?"#233951":"#fbfdff"
        g.shadowColor="#2d364444"
        g.shadowOffsetY=large?9:0
        g.shadowBlur=large?9:0
        g.font=large?"600 205px Helvetica Neue,Arial":"600 149px system-ui"
        g.fillText(primary,512,216,970)
        g.shadowBlur=0;g.shadowOffsetY=0
        g.fillStyle=large?"#385673":"#bddefb"
        g.font=large?"600 48px Arial":"500 62px Arial"
        g.fillText(secondary,512,329,936)
        const badge=panel(w,h,x,y,z,model,texture)
        badge.material.transparent=large
        return badge
      }
      plaque("会 议 室","BOARDROOM",-2.23,-1.875,2.626,1.36,.36).userData.room = "meeting";
      plaque("总 裁 室","PRESIDENT",2.23,-1.875,2.626,1.36,.36).userData.room = "ceo";
      model.getObjectByName("CEO").userData.room = "chair";
      const consoleGroup = model.getObjectByName("Console");
      if (consoleGroup) {
        const deskPanel = panel(.872,.491,4.152,1.209,-3.853,consoleGroup,summary);
        deskPanel.rotation.y = Math.PI;
        deskPanel.userData.room = "watch";
        const meetingPanel = panel(2.234,1.257,-7.123,1.519,-4.19,model,summary);
        meetingPanel.rotation.y = Math.PI/2;
        meetingPanel.userData.room = "watch";
      }
      plaque("L O U I E","A I    H E A D Q U A R T E R S",0,-1.784,1.773,1.83,.745,true)
      plaque("L O U I E","A I    H E A D Q U A R T E R S",0,8.6,1.74,2.36,.883,true).rotation.y=Math.PI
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
    goToRoom,
    getMode: () => mode,
    watch(next) {
      keys.clear();
      drag = null;
      cursor = 0;
      feeds = next;
    },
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
      interior?.dispose();
      if (model) release(model);
      envTex.dispose();
      renderer.dispose();
      container.replaceChildren();
    },
  };
}
window.LouieAiHq3D = { mount };
window.LouieAiHq3DReady = true;
