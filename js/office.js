import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { CSS2DObject, CSS2DRenderer } from "three/addons/renderers/CSS2DRenderer.js";
import { AGENTS, STATUS_PILL, replyHref } from "./agents.js";

const GM = { x0: -8.05, x1: -3.95, z0: -5.7, z1: -2.12, door0: -6.45, door1: -4.95 };
const CORRIDOR_Z = 1.2;

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function start(container, hooks) {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  if (!renderer.getContext()) throw new Error("WebGL context missing");
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x07111f, 1);
  const pixelRatio = Math.min(window.devicePixelRatio || 1, container.clientWidth < 800 ? 1.5 : 2);
  renderer.setPixelRatio(pixelRatio);
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 80);
  const labelRenderer = new CSS2DRenderer();
  labelRenderer.domElement.style.position = "absolute";
  labelRenderer.domElement.style.inset = "0";
  labelRenderer.domElement.style.pointerEvents = "none";
  labelRenderer.domElement.style.zIndex = "3";
  container.appendChild(labelRenderer.domElement);

  scene.add(new THREE.HemisphereLight(0xd7e8ff, 0x14243f, 1.2));
  const key = new THREE.DirectionalLight(0xfff4e8, 1.15);
  key.position.set(-5, 14, 9);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x8ec7ff, 0.4);
  fill.position.set(7, 8, -4);
  scene.add(fill);

  const geos = new Map();
  function rbox(w, h, d, radius) {
    const r = Math.max(0.02, Math.min(radius, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01));
    const id = `${w}|${h}|${d}|${r}`;
    if (!geos.has(id)) geos.set(id, new RoundedBoxGeometry(w, h, d, 2, r));
    return geos.get(id);
  }
  function mesh(w, h, d, radius, material) {
    return new THREE.Mesh(rbox(w, h, d, radius), material);
  }

  const white = new THREE.MeshLambertMaterial({ color: 0xf7f9fc });
  const limb = new THREE.MeshLambertMaterial({ color: 0xe6edf5 });
  const visor = new THREE.MeshLambertMaterial({ color: 0x141a24 });
  const deskMat = new THREE.MeshLambertMaterial({ color: 0x1b4478 });
  const deskLeg = new THREE.MeshLambertMaterial({ color: 0x14345c });
  const frameMat = new THREE.MeshLambertMaterial({ color: 0x0c1626 });
  const chairMat = new THREE.MeshLambertMaterial({ color: 0x31558f });
  const wallMat = new THREE.MeshLambertMaterial({ color: 0x17345f });
  const trimMat = new THREE.MeshLambertMaterial({ color: 0x2f629c });
  const potMat = new THREE.MeshLambertMaterial({ color: 0xff5d8f });
  const leafMat = new THREE.MeshLambertMaterial({ color: 0x3ddc84 });
  const leafMat2 = new THREE.MeshLambertMaterial({ color: 0x169a62 });
  const sofaMat = new THREE.MeshLambertMaterial({ color: 0x4d73ff });
  const sofaDark = new THREE.MeshLambertMaterial({ color: 0x3456d4 });
  const sofaLite = new THREE.MeshLambertMaterial({ color: 0x89a4ff });
  const cabinetMat = new THREE.MeshLambertMaterial({ color: 0x1a406e });
  const glassMat = new THREE.MeshBasicMaterial({
    color: 0xc6ecff,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
  });
  const glassEdge = new THREE.MeshBasicMaterial({ color: 0x8fd4ff });
  const goldMat = new THREE.MeshBasicMaterial({ color: 0xffd76a });

  const shadowTex = makeShadowTexture();
  const glowTex = makeGlowTexture();
  const shadowGeo = new THREE.PlaneGeometry(0.78, 0.58);
  shadowGeo.rotateX(-Math.PI / 2);

  buildFloor();
  buildWalls();
  buildProps();

  const pickables = [];
  const robots = AGENTS.map((def, index) => buildAgent(def, index));

  const cam = {
    theta: 0.5,
    phi: 0.18,
    radius: 22,
    target: new THREE.Vector3(0.05, 0, 0.35),
  };
  let userMoved = false;

  function applyCamera() {
    const { theta, phi, radius, target } = cam;
    camera.position.set(
      target.x + radius * Math.sin(theta) * Math.sin(phi),
      target.y + radius * Math.cos(theta),
      target.z + radius * Math.sin(theta) * Math.cos(phi),
    );
    camera.lookAt(target);
  }

  function defaultRadius(aspect) {
    const fov = (camera.fov * Math.PI) / 180;
    const narrow = aspect < 1.15;
    const wantWidth = narrow ? 18.4 : 17.2;
    const dist = wantWidth / (2 * Math.tan(fov / 2) * Math.max(aspect, 0.72));
    return THREE.MathUtils.clamp(dist * (narrow ? 1.04 : 1.08), narrow ? 21 : 17, 64);
  }

  function resize() {
    const width = container.clientWidth || 1;
    const height = container.clientHeight || 1;
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    labelRenderer.setSize(width, height);
    if (!userMoved) {
      cam.radius = defaultRadius(camera.aspect);
      cam.phi = camera.aspect < 1.15 ? 0.06 : 0.18;
      applyCamera();
    }
  }

  const resizeObserver = new ResizeObserver(() => resize());
  resizeObserver.observe(container);
  resize();
  bindPointer(renderer.domElement);

  if (new URLSearchParams(location.search).has("debug")) {
    scene.add(new THREE.AxesHelper(2));
  }

  let running = true;
  let last = performance.now();
  requestAnimationFrame(tick);

  function tick(now) {
    requestAnimationFrame(tick);
    if (document.hidden) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const time = now / 1000;
    for (const agent of robots) stepAgent(agent, dt, time, now);
    if (running) {
      renderer.render(scene, camera);
      labelRenderer.render(scene, camera);
    }
  }

  let booted = false;

  return {
    setData(nextRecords, meta) {
      const first = !booted;
      booted = true;
      for (const agent of robots) applyRecord(agent, nextRecords[agent.id], { first, demo: !!meta?.demo });
    },
    setSelected(id) {
      for (const agent of robots) {
        const on = agent.id === id;
        agent.ring.visible = on;
        agent.nameEl.classList.toggle("is-selected", on);
      }
    },
  };

  function applyRecord(agent, rec, meta) {
    if (!rec) return;
    const status = rec.status;
    const prev = agent.prev;
    const changed = !prev || prev.status !== status || prev.updated_at !== rec.updated_at || prev.today_result !== rec.today_result;
    agent.nameFull.textContent = rec.name || agent.def.name;
    agent.nameMini.textContent = agent.def.short;
    const pill = STATUS_PILL[status] || STATUS_PILL["待命"];
    agent.pillEl.textContent = pill.text;
    agent.pillEl.className = `pill ${pill.cls}`;
    const botId = rec.agent_id || agent.def.agentId;
    agent.replyEl.href = replyHref(botId);
    agent.replyEl.hidden = status !== "等子安";

    if (agent.logical !== status) {
      agent.logical = status;
      moveAgent(agent, status, meta.first && !reduceMotion ? "stagger" : !reduceMotion);
    }

    if (status === "等子安") {
      clearTimeout(agent.doneTimer);
      setBubble(agent, "wait");
    } else if (wantDoneBubble(agent, rec, meta, changed)) {
      const delay = meta.first ? agent.index * 260 : 0;
      clearTimeout(agent.doneTimer);
      agent.doneTimer = setTimeout(() => popDone(agent), delay);
    } else if (changed && status === "待命") {
      clearTimeout(agent.doneTimer);
      setBubble(agent, "off");
    }
    agent.prev = { status, updated_at: rec.updated_at, today_result: rec.today_result };
  }

  function wantDoneBubble(agent, rec, meta, changed) {
    if (rec.status === "等子安") return false;
    const hasResult = rec.today_result.trim().length > 0;
    if (meta.first) {
      if (rec.status !== "工作中" || !hasResult) return false;
      if (meta.demo) return true;
      return taipeiDay(rec.updated_at) === taipeiDay(new Date().toISOString());
    }
    if (!changed) return false;
    return rec.status === "工作中" || hasResult;
  }

  function moveAgent(agent, status, animate) {
    const goal = status === "待命" ? agent.rest : agent.seat;
    const dist = Math.hypot(agent.root.position.x - goal.x, agent.root.position.z - goal.z);
    agent.arriveStatus = status;
    if (!animate || dist < 0.18) {
      agent.root.position.x = goal.x;
      agent.root.position.z = goal.z;
      agent.path = null;
      agent.pendingPath = null;
      agent.phase = phaseOf(status);
      return;
    }
    agent.pendingPath = route(agent, status);
    agent.path = null;
    agent.departAt = performance.now() + (animate === "stagger" ? agent.index * 170 : 0);
  }

  function route(agent, status) {
    const seat = agent.seat;
    const rest = agent.rest;
    let points;
    if (agent.gm) {
      points = [
        { x: seat.x, z: seat.z },
        { x: seat.x, z: -1.55 },
        { x: seat.x, z: CORRIDOR_Z },
        { x: rest.x, z: CORRIDOR_Z },
        { x: rest.x, z: rest.z },
      ];
    } else {
      const laneX = seat.x + agent.lane;
      points = [
        { x: seat.x, z: seat.z },
        { x: laneX, z: seat.z },
        { x: laneX, z: CORRIDOR_Z },
        { x: rest.x, z: CORRIDOR_Z },
        { x: rest.x, z: rest.z },
      ];
    }
    if (status !== "待命") points.reverse();
    const filtered = [];
    let prev = { x: agent.root.position.x, z: agent.root.position.z };
    for (const point of points) {
      if (Math.hypot(point.x - prev.x, point.z - prev.z) > 0.08) filtered.push(point);
      prev = point;
    }
    const goal = status === "待命" ? rest : seat;
    const last = filtered[filtered.length - 1];
    if (!last || Math.hypot(last.x - goal.x, last.z - goal.z) > 0.05) filtered.push({ x: goal.x, z: goal.z });
    return filtered;
  }

  function stepAgent(agent, dt, time, now) {
    if (agent.pendingPath && now >= agent.departAt) {
      agent.path = agent.pendingPath;
      agent.pendingPath = null;
      agent.phase = "walk";
    }
    if (agent.phase === "walk" && agent.path?.length) {
      const target = agent.path[0];
      const dx = target.x - agent.root.position.x;
      const dz = target.z - agent.root.position.z;
      const dist = Math.hypot(dx, dz);
      const step = 2.45 * dt;
      if (dist < 0.04) {
        agent.root.position.x = target.x;
        agent.root.position.z = target.z;
        agent.path.shift();
        if (!agent.path.length) {
          agent.phase = phaseOf(agent.arriveStatus);
          agent.path = null;
        }
      } else {
        const scale = Math.min(1, step / dist);
        agent.root.position.x += dx * scale;
        agent.root.position.z += dz * scale;
        agent.walkYaw = Math.atan2(dx, dz);
        agent.root.rotation.y = agent.walkYaw;
      }
    } else {
      turnToward(agent, 0, dt);
    }

    const sitTarget = agent.phase === "work" || agent.phase === "wait" ? 1 : 0;
    agent.sit += (sitTarget - agent.sit) * Math.min(1, dt * 6);
    const walking = agent.phase === "walk";
    const swing = walking ? Math.sin(time * 9 + agent.seed) : 0;
    agent.thighL.rotation.x = THREE.MathUtils.lerp(swing * 0.75, 1.2, agent.sit);
    agent.thighR.rotation.x = THREE.MathUtils.lerp(-swing * 0.75, 1.2, agent.sit);
    agent.shinL.rotation.x = THREE.MathUtils.lerp(0, -1.25, agent.sit);
    agent.shinR.rotation.x = THREE.MathUtils.lerp(0, -1.25, agent.sit);

    if (agent.phase === "work") {
      agent.armL.rotation.x = -1.15 + Math.sin(time * 14 + agent.seed) * 0.42;
      agent.armR.rotation.x = -1.15 + Math.sin(time * 14 + agent.seed + 1.3) * 0.42;
    } else if (walking) {
      agent.armL.rotation.x = -swing * 0.55;
      agent.armR.rotation.x = swing * 0.55;
    } else {
      const idle = Math.sin(time * 1.6 + agent.seed) * 0.08;
      agent.armL.rotation.x = idle;
      agent.armR.rotation.x = -idle;
    }

    const bob = walking ? Math.abs(Math.sin(time * 9 + agent.seed)) * 0.045 : Math.sin(time * 2.1 + agent.seed) * 0.012;
    agent.bob.position.y = bob - agent.sit * 0.22;
    agent.head.rotation.z = agent.phase === "wait" ? Math.sin(time * 1.4 + agent.seed) * 0.1 : 0;
    agent.head.rotation.x = agent.phase === "wait" ? -0.18 : agent.phase === "work" ? 0.12 : 0;
    const blink = Math.sin(time * 2.2 + agent.seed) > 0.985 ? 0.15 : 1;
    agent.eyeL.scale.y = blink;
    agent.eyeR.scale.y = blink;
    if (agent.ring.visible) agent.ring.rotation.z += dt * 1.4;

    const bright = agent.phase === "work" ? 1 : agent.phase === "wait" ? 0.72 : 0.3;
    agent.screenMat.color.setScalar(bright);
    agent.glow.material.opacity = agent.phase === "work"
      ? 0.22 + Math.sin(time * 3 + agent.seed) * 0.08
      : agent.phase === "wait" ? 0.12 : 0.025;
  }

  function turnToward(agent, yaw, dt) {
    let delta = yaw - agent.root.rotation.y;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    agent.root.rotation.y += delta * Math.min(1, dt * 7);
  }

  function buildAgent(def, index) {
    const root = new THREE.Group();
    root.position.set(def.rest.x, 0, def.rest.z);
    const bob = new THREE.Group();
    root.add(bob);

    const accent = new THREE.Color(def.accent);
    const eyeMat = new THREE.MeshBasicMaterial({ color: accent });
    const bodyMat = new THREE.MeshLambertMaterial({
      color: new THREE.Color(0xf3f6fb).lerp(accent, def.gm ? 0.28 : 0.16),
    });

    const body = mesh(0.5, 0.4, 0.34, 0.12, bodyMat);
    body.position.y = 0.62;
    bob.add(body);
    const badge = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), eyeMat);
    badge.position.set(0, 0.64, 0.18);
    bob.add(badge);

    const armL = limbPivot(0.34, limb);
    const armR = limbPivot(-0.34, limb);
    bob.add(armL, armR);
    const leftLeg = legPivot(0.13, limb);
    const rightLeg = legPivot(-0.13, limb);
    bob.add(leftLeg.hip, rightLeg.hip);

    const head = new THREE.Group();
    head.position.y = 1.02;
    const skull = mesh(0.68, 0.54, 0.56, 0.16, white);
    head.add(skull);
    const visorMesh = mesh(0.5, 0.18, 0.1, 0.06, visor);
    visorMesh.position.set(0, 0.02, 0.26);
    head.add(visorMesh);
    const eyeGeo = new THREE.SphereGeometry(0.048, 10, 8);
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.12, 0.03, 0.32);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(0.12, 0.03, 0.32);
    head.add(eyeL, eyeR);
    if (def.accessory === "headphones" && !def.gm) addHeadphones(head, eyeMat);
    else addAntenna(head, eyeMat, def.gm);
    bob.add(head);

    const shadow = new THREE.Mesh(shadowGeo, new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    }));
    shadow.position.y = 0.02;
    root.add(shadow);

    const ringHolder = new THREE.Group();
    ringHolder.position.y = 0.04;
    ringHolder.rotation.x = Math.PI / 2;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.4, 0.025, 8, 28),
      new THREE.MeshBasicMaterial({ color: accent }),
    );
    ringHolder.add(ring);
    ringHolder.visible = false;
    root.add(ringHolder);

    const hit = new THREE.Mesh(
      new THREE.BoxGeometry(1.25, 1.7, 1.05),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }),
    );
    hit.position.y = 0.7;
    hit.userData.id = def.id;
    bob.add(hit);
    pickables.push(hit);

    const nameAnchor = document.createElement("div");
    nameAnchor.className = "label-anchor";
    const nameEl = document.createElement("div");
    nameEl.className = "nametag";
    nameEl.innerHTML = `<span class="full"></span><span class="mini"></span>`;
    nameAnchor.appendChild(nameEl);
    nameEl.addEventListener("click", (event) => {
      event.stopPropagation();
      hooks.onSelect(def.id);
    });
    nameEl.title = def.name;
    const nameObj = new CSS2DObject(nameAnchor);
    nameObj.position.set(0, 0.5, 0);
    head.add(nameObj);

    const bubbleAnchor = document.createElement("div");
    bubbleAnchor.className = "label-anchor";
    const bubbleEl = document.createElement("div");
    bubbleEl.className = "bubble";
    bubbleAnchor.appendChild(bubbleEl);
    const bubbleObj = new CSS2DObject(bubbleAnchor);
    bubbleObj.position.set(0, 0.92, 0);
    head.add(bubbleObj);

    scene.add(root);
    const desk = buildDesk(def, accent, eyeMat);
    return {
      id: def.id,
      index,
      def,
      gm: def.gm,
      lane: def.lane,
      seat: def.seat,
      rest: def.rest,
      root,
      bob,
      head,
      armL,
      armR,
      thighL: leftLeg.thigh,
      thighR: rightLeg.thigh,
      shinL: leftLeg.shin,
      shinR: rightLeg.shin,
      eyeL,
      eyeR,
      ring: ringHolder,
      nameEl,
      nameFull: nameEl.querySelector(".full"),
      nameMini: nameEl.querySelector(".mini"),
      bubbleEl,
      pillEl: desk.pillEl,
      replyEl: desk.replyEl,
      screenMat: desk.screenMat,
      glow: desk.glow,
      phase: "rest",
      logical: null,
      sit: 0,
      seed: index * 1.7,
      path: null,
      pendingPath: null,
      prev: null,
      doneTimer: 0,
    };
  }

  function limbPivot(x, material) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.74, 0);
    const arm = mesh(0.12, 0.3, 0.12, 0.05, material);
    arm.position.y = -0.14;
    pivot.add(arm);
    return pivot;
  }

  function legPivot(x, material) {
    const hip = new THREE.Group();
    hip.position.set(x, 0.42, 0);
    const thigh = new THREE.Group();
    hip.add(thigh);
    const thighMesh = mesh(0.13, 0.22, 0.14, 0.05, material);
    thighMesh.position.y = -0.1;
    thigh.add(thighMesh);
    const shin = new THREE.Group();
    shin.position.y = -0.2;
    thigh.add(shin);
    const shinMesh = mesh(0.12, 0.18, 0.13, 0.05, material);
    shinMesh.position.y = -0.08;
    shin.add(shinMesh);
    return { hip, thigh, shin };
  }

  function addAntenna(head, eyeMat, gm) {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, gm ? 0.22 : 0.16, 6), limb);
    stick.position.y = gm ? 0.38 : 0.34;
    const bulb = new THREE.Mesh(gm ? new THREE.OctahedronGeometry(0.08, 0) : new THREE.SphereGeometry(0.05, 10, 8), gm ? goldMat : eyeMat);
    bulb.position.y = gm ? 0.52 : 0.46;
    head.add(stick, bulb);
  }

  function addHeadphones(head, eyeMat) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.028, 8, 18, Math.PI), limb);
    band.rotation.z = Math.PI;
    band.position.y = 0.08;
    const earGeo = new THREE.SphereGeometry(0.07, 10, 8);
    const earL = new THREE.Mesh(earGeo, eyeMat);
    earL.position.set(-0.28, 0.02, 0);
    const earR = new THREE.Mesh(earGeo, eyeMat);
    earR.position.set(0.28, 0.02, 0);
    head.add(band, earL, earR);
  }

  function buildDesk(def, accent, eyeMat) {
    const group = new THREE.Group();
    group.position.set(def.seat.x, 0, def.seat.z);
    const top = mesh(def.gm ? 1.35 : 1.16, 0.08, 0.52, 0.04, deskMat);
    top.position.set(0, 0.5, 0.58);
    group.add(top);
    for (const [x, z] of [[-0.46, 0.4], [0.46, 0.4], [-0.46, 0.74], [0.46, 0.74]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.06), deskLeg);
      leg.position.set(x, 0.25, z);
      group.add(leg);
    }
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.08), frameMat);
    stand.position.set(0, 0.66, 0.78);
    group.add(stand);
    const bezel = mesh(0.78, 0.5, 0.06, 0.03, frameMat);
    bezel.position.set(0, 0.96, 0.8);
    group.add(bezel);
    const screenMat = new THREE.MeshBasicMaterial({ map: makeScreenTexture(def, accent), color: 0x4c4c4c });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.38), screenMat);
    screen.position.set(0, 0.97, 0.84);
    group.add(screen);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.62), new THREE.MeshBasicMaterial({
      map: glowTex,
      color: accent,
      transparent: true,
      opacity: 0.02,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    glow.position.set(0, 0.97, 0.86);
    group.add(glow);
    if (def.gm) {
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.025, 0.02), goldMat);
      trim.position.set(0, 0.74, 0.84);
      group.add(trim);
    }
    const keys = mesh(0.42, 0.03, 0.14, 0.02, frameMat);
    keys.position.set(0, 0.55, 0.5);
    group.add(keys);
    const seat = mesh(0.46, 0.08, 0.42, 0.06, chairMat);
    seat.position.set(0, 0.28, -0.12);
    const back = mesh(0.46, 0.36, 0.08, 0.05, chairMat);
    back.position.set(0, 0.52, -0.3);
    group.add(seat, back);

    const anchor = document.createElement("div");
    anchor.className = "label-anchor";
    const row = document.createElement("div");
    row.className = "pill-row";
    const pillEl = document.createElement("button");
    pillEl.type = "button";
    pillEl.className = "pill idle";
    pillEl.textContent = "待命";
    pillEl.setAttribute("aria-label", `${def.name}的狀態`);
    pillEl.addEventListener("click", (event) => {
      event.stopPropagation();
      hooks.onSelect(def.id);
    });
    const replyEl = document.createElement("a");
    replyEl.className = "pill-reply";
    replyEl.textContent = "去回覆";
    replyEl.href = replyHref(def.agentId);
    replyEl.hidden = true;
    replyEl.addEventListener("click", (event) => {
      event.stopPropagation();
    });
    row.append(pillEl, replyEl);
    anchor.appendChild(row);
    const pillObj = new CSS2DObject(anchor);
    pillObj.position.set(0, 0.22, 1.02);
    group.add(pillObj);
    scene.add(group);
    return { screenMat, glow, pillEl, replyEl };
  }

  function buildFloor() {
    const minX = -8.4;
    const maxX = 8.4;
    const minZ = -6;
    const maxZ = 5.2;
    const tex = paintFloor(minX, maxX, minZ, maxZ);
    const geo = new THREE.PlaneGeometry(maxX - minX, maxZ - minZ);
    geo.rotateX(-Math.PI / 2);
    const floor = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex }));
    floor.position.set((minX + maxX) / 2, 0, (minZ + maxZ) / 2);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 90),
      new THREE.MeshBasicMaterial({ color: 0x07111f }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.03;
    scene.add(ground, floor);
  }

  function buildWalls() {
    const back = new THREE.Mesh(new THREE.BoxGeometry(16.5, 1.35, 0.18), wallMat);
    back.position.set(0, 0.68, -5.78);
    scene.add(back);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(16.5, 0.08, 0.22), trimMat);
    cap.position.set(0, 1.38, -5.78);
    scene.add(cap);
    const left = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.05, 10.6), wallMat);
    left.position.set(-8.15, 0.52, -0.4);
    const right = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.05, 10.6), wallMat);
    right.position.set(8.15, 0.52, -0.4);
    scene.add(left, right);

    addGlassPanel(GM.x1, (GM.z0 + GM.z1) / 2, 0.08, GM.z1 - GM.z0, true);
    addGlassPanel((GM.x0 + GM.door0) / 2, GM.z1, GM.door0 - GM.x0, 0.08, false);
    addGlassPanel((GM.door1 + GM.x1) / 2, GM.z1, GM.x1 - GM.door1, 0.08, false);

    addLabel("總經理室", -5.7, 1.22, GM.z1);
    addLabel("休息區", -6.55, 0.55, 2.15);
  }

  function addGlassPanel(x, z, w, d, alongZ) {
    const height = 0.92;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(alongZ ? 0.04 : w, height, alongZ ? d : 0.04), glassMat);
    panel.position.set(x, height / 2, z);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(alongZ ? 0.05 : w, 0.04, alongZ ? d : 0.05), glassEdge);
    edge.position.set(x, height, z);
    scene.add(panel, edge);
  }

  function addLabel(text, x, y, z) {
    const anchor = document.createElement("div");
    anchor.className = "label-anchor";
    const el = document.createElement("div");
    el.className = "room-tag";
    el.textContent = text;
    anchor.appendChild(el);
    const obj = new CSS2DObject(anchor);
    obj.position.set(x, y, z);
    scene.add(obj);
  }

  function buildProps() {
    addSofa(5.35, 4.35);
    addPlant(-7.35, -5.15, 1);
    addPlant(7.35, -5.15, 0.9);
    addPlant(-7.45, 4.25, 1.05);
    addPlant(7.45, 4.45, 0.85);
    addPlant(-7.2, -1.35, 0.75);
    addCabinet(7.55, -2.3, -Math.PI / 2);
    addCabinet(7.55, 0.9, -Math.PI / 2);
    addShelf(-0.2, 0.95, -5.58, 2.4);
    addShelf(3.3, 0.95, -5.58, 2.2);
    addWallChart(-1.5, 1.05, -5.6, 1.35, 0.78, 0);
    addWallChart(1.7, 1.05, -5.6, 1.35, 0.78, 1);
    addWallChart(4.8, 1.05, -5.6, 1.35, 0.78, 2);
    const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.22, 10), frameMat);
    bin.position.set(-7.55, 0.11, 0.4);
    scene.add(bin);
  }

  function addPlant(x, z, scale) {
    const group = new THREE.Group();
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * scale, 0.12 * scale, 0.18 * scale, 10), potMat);
    pot.position.y = 0.09 * scale;
    const a = new THREE.Mesh(new THREE.SphereGeometry(0.22 * scale, 12, 10), leafMat);
    a.position.y = 0.36 * scale;
    a.scale.y = 0.85;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.15 * scale, 10, 8), leafMat2);
    b.position.set(0.1 * scale, 0.46 * scale, 0.02 * scale);
    group.add(pot, a, b);
    group.position.set(x, 0, z);
    scene.add(group);
  }

  function addSofa(x, z) {
    const group = new THREE.Group();
    const seat = mesh(2.5, 0.28, 0.78, 0.08, sofaMat);
    seat.position.y = 0.28;
    const back = mesh(2.5, 0.55, 0.2, 0.08, sofaDark);
    back.position.set(0, 0.62, 0.28);
    const armL = mesh(0.2, 0.38, 0.78, 0.06, sofaDark);
    armL.position.set(-1.22, 0.4, 0);
    const armR = mesh(0.2, 0.38, 0.78, 0.06, sofaDark);
    armR.position.set(1.22, 0.4, 0);
    const c1 = mesh(1.0, 0.1, 0.58, 0.05, sofaLite);
    c1.position.set(-0.55, 0.46, -0.02);
    const c2 = mesh(1.0, 0.1, 0.58, 0.05, sofaLite);
    c2.position.set(0.55, 0.46, -0.02);
    group.add(seat, back, armL, armR, c1, c2);
    group.position.set(x, 0, z);
    scene.add(group);
  }

  function addCabinet(x, z, rot) {
    const group = new THREE.Group();
    const body = mesh(0.78, 0.72, 0.4, 0.04, cabinetMat);
    body.position.y = 0.36;
    group.add(body);
    for (let i = 0; i < 3; i += 1) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.015, 0.02), trimMat);
      line.position.set(0, 0.2 + i * 0.2, 0.21);
      group.add(line);
    }
    group.position.set(x, 0, z);
    group.rotation.y = rot;
    scene.add(group);
  }

  function addShelf(x, y, z, w) {
    const board = mesh(w, 0.06, 0.28, 0.02, trimMat);
    board.position.set(x, y, z);
    scene.add(board);
    const colors = [0xff4d8d, 0x3ce0ff, 0xffe14a, 0xb388ff, 0x3dffb0, 0xff8a4a];
    const count = Math.floor(w / 0.22);
    for (let i = 0; i < count; i += 1) {
      const h = 0.16 + (i % 3) * 0.07;
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, h, 0.16),
        new THREE.MeshLambertMaterial({ color: colors[i % colors.length] }),
      );
      book.position.set(x - w / 2 + 0.18 + i * 0.2, y + h / 2 + 0.03, z);
      scene.add(book);
    }
  }

  function addWallChart(x, y, z, w, h, variant) {
    const frame = mesh(w, h, 0.05, 0.04, frameMat);
    frame.position.set(x, y, z);
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 0.86, h * 0.74),
      new THREE.MeshBasicMaterial({ map: makeChartTexture(variant) }),
    );
    screen.position.set(x, y, z + 0.04);
    scene.add(frame, screen);
  }

  function bindPointer(dom) {
    const pointers = new Map();
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let moved = 0;
    let pinchDist = 0;

    dom.addEventListener("pointerdown", (event) => {
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (event.pointerType === "touch") {
        if (pointers.size === 2) pinchDist = pointerDistance();
        return;
      }
      if (event.button !== 0) return;
      dragging = true;
      moved = 0;
      lastX = event.clientX;
      lastY = event.clientY;
      dom.setPointerCapture(event.pointerId);
    });

    dom.addEventListener("pointermove", (event) => {
      if (pointers.has(event.pointerId)) {
        pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      }
      if (event.pointerType === "touch" && pointers.size >= 2) {
        event.preventDefault();
        const dist = pointerDistance();
        if (pinchDist > 0 && dist > 0) {
          cam.radius = THREE.MathUtils.clamp(cam.radius * (pinchDist / dist), 10, 34);
          userMoved = true;
          applyCamera();
        }
        pinchDist = dist;
        return;
      }
      if (event.pointerType === "mouse" && !dragging) {
        dom.style.cursor = hitTest(event.clientX, event.clientY) ? "pointer" : "grab";
      }
      if (!dragging) return;
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;
      moved += Math.abs(dx) + Math.abs(dy);
      if (moved > 4) userMoved = true;
      cam.phi -= dx * 0.005;
      cam.theta = THREE.MathUtils.clamp(cam.theta + dy * 0.0035, 0.4, 1.05);
      applyCamera();
    });

    const finish = (event) => {
      const start = pointers.get(event.pointerId);
      pointers.delete(event.pointerId);
      if (event.pointerType === "touch") {
        if (pointers.size < 2) pinchDist = 0;
        if (start && pointers.size === 0) {
          const dx = event.clientX - start.x;
          const dy = event.clientY - start.y;
          if (dx * dx + dy * dy < 64) selectAt(event.clientX, event.clientY);
        }
        return;
      }
      if (dragging && moved < 6) selectAt(event.clientX, event.clientY);
      dragging = false;
    };
    dom.addEventListener("pointerup", finish);
    dom.addEventListener("pointercancel", finish);
    dom.addEventListener("wheel", (event) => {
      event.preventDefault();
      userMoved = true;
      cam.radius = THREE.MathUtils.clamp(cam.radius * (event.deltaY > 0 ? 1.08 : 0.92), 10, 34);
      applyCamera();
    }, { passive: false });

    function pointerDistance() {
      const pts = [...pointers.values()];
      if (pts.length < 2) return 0;
      return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }
  }

  const pointer = new THREE.Vector2();
  const raycaster = new THREE.Raycaster();

  function hitTest(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(pickables, false);
    return hits[0]?.object.userData.id || null;
  }

  function selectAt(clientX, clientY) {
    const id = hitTest(clientX, clientY);
    if (id) hooks.onSelect(id);
  }

  function paintFloor(minX, maxX, minZ, maxZ) {
    const width = 1280;
    const height = 860;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    const X = (x) => ((x - minX) / (maxX - minX)) * width;
    const Y = (z) => ((z - minZ) / (maxZ - minZ)) * height;
    ctx.fillStyle = "#07111f";
    ctx.fillRect(0, 0, width, height);
    roundRect(ctx, X(-8.05), Y(-5.75), X(8.05) - X(-8.05), Y(4.95) - Y(-5.75), 36);
    ctx.fillStyle = "#0e2244";
    ctx.fill();
    for (let i = 0, x = -8; x <= 8.01; x += 0.5, i += 1) {
      ctx.strokeStyle = i % 4 === 0 ? "rgba(170,214,255,0.28)" : "rgba(130,180,230,0.12)";
      ctx.lineWidth = i % 4 === 0 ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(X(x), Y(-5.7));
      ctx.lineTo(X(x), Y(4.85));
      ctx.stroke();
    }
    for (let i = 0, z = -5.5; z <= 5.01; z += 0.5, i += 1) {
      ctx.strokeStyle = i % 4 === 0 ? "rgba(170,214,255,0.28)" : "rgba(130,180,230,0.12)";
      ctx.lineWidth = i % 4 === 0 ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(X(-8), Y(z));
      ctx.lineTo(X(8), Y(z));
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(120, 170, 255, 0.16)";
    ctx.fillRect(X(GM.x0), Y(GM.z0), X(GM.x1) - X(GM.x0), Y(GM.z1) - Y(GM.z0));
    roundRect(ctx, X(-7.3), Y(2.15), X(7.3) - X(-7.3), Y(4.85) - Y(2.15), 40);
    ctx.fillStyle = "rgba(70, 120, 200, 0.16)";
    ctx.fill();
    ctx.strokeStyle = "rgba(160, 205, 255, 0.35)";
    ctx.lineWidth = 3;
    ctx.stroke();
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy?.() || 4;
    return tex;
  }
}

function phaseOf(status) {
  if (status === "工作中") return "work";
  if (status === "等子安") return "wait";
  return "rest";
}

function setBubble(agent, mode) {
  const el = agent.bubbleEl;
  el.classList.remove("show", "wait", "done");
  if (mode === "off") {
    el.textContent = "";
    return;
  }
  el.textContent = mode === "wait" ? "等你" : "收到！";
  el.classList.add("show", mode);
}

function popDone(agent) {
  if (agent.logical === "等子安") return;
  setBubble(agent, "done");
  clearTimeout(agent.doneTimer);
  agent.doneTimer = setTimeout(() => {
    if (agent.logical !== "等子安") setBubble(agent, "off");
  }, 4200);
}

function taipeiDay(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function makeScreenTexture(def, accent) {
  const canvas = document.createElement("canvas");
  canvas.width = 168;
  canvas.height = 100;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#071018";
  ctx.fillRect(0, 0, 168, 100);
  ctx.fillStyle = `#${accent.getHexString()}`;
  ctx.fillRect(0, 0, 168, 8);
  const lines = ["#7ee0ff", "#ffd0e6", "#ffffff", "#c9b6ff"];
  for (let i = 0; i < 5; i += 1) {
    ctx.fillStyle = lines[(i + def.id.length) % lines.length];
    const w = 30 + ((i * 29 + def.id.length * 11) % 48);
    roundRect(ctx, 8, 16 + i * 15, w, 7, 3);
    ctx.fill();
  }
  const bars = ["#ff4d8d", "#3ce0ff", "#ffe14a", "#b388ff", "#3dffb0"];
  for (let i = 0; i < 5; i += 1) {
    const h = 18 + ((i * 19 + def.id.length * 7) % 46);
    const barIndex = Math.abs(i + Math.round(def.seat.x) + def.id.length) % bars.length;
    ctx.fillStyle = bars[barIndex];
    roundRect(ctx, 96 + i * 13, 88 - h, 9, h, 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeChartTexture(variant) {
  const canvas = document.createElement("canvas");
  canvas.width = 180;
  canvas.height = 100;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#0c1830";
  ctx.fillRect(0, 0, 180, 100);
  const palettes = [
    ["#ff4d8d", "#ff8ab4", "#ffd0e4"],
    ["#3dffb0", "#7dffe0", "#d8fff2"],
    ["#3ce0ff", "#ffe14a", "#b388ff"],
  ];
  const colors = palettes[variant % palettes.length];
  for (let i = 0; i < 9; i += 1) {
    const h = 16 + ((i * 23 + variant * 13) % 62);
    ctx.fillStyle = colors[i % colors.length];
    roundRect(ctx, 12 + i * 18, 86 - h, 12, h, 3);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeShadowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  const grd = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grd.addColorStop(0, "rgba(0,0,0,0.45)");
  grd.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

function makeGlowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  const grd = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grd.addColorStop(0, "rgba(255,255,255,0.9)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}
