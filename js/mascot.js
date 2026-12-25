/**
 * Interactive 3D WebGL Pokemon Mascot System (Three.js)
 * Supports instant switching between:
 *  - Jigglypuff: Pastel 3D vinyl/clay figure with glossy eyes, raised green microphone & live audio lip-sync singing
 *  - Haunter (Horror Ghost): Dark shadow-violet 3D horror ghost with glowing vertical-slit eyes,
 *    sawtooth fang grin, hovering disembodied clawed hands, and bottom-up crimson horror lighting
 */

class ApexMascot3D {
  constructor() {
    this.dock = document.getElementById('jiggly-mascot-dock');
    this.stage = document.getElementById('jiggly-stage');
    this.canvas = document.getElementById('jiggly-3d-canvas');
    this.speechEl = document.getElementById('jiggly-speech');
    this.notesEl = document.getElementById('jiggly-notes');
    this.switchBtn = document.getElementById('mascot-switch-btn');
    this.pauseBtn = document.getElementById('jiggly-pause-btn');
    this.hideBtn = document.getElementById('jiggly-hide-btn');
    this.restoreBtn = document.getElementById('jiggly-restore-btn');

    if (!this.dock || !this.stage || !this.canvas) return;

    this.motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.isReducedMotion = this.motionQuery.matches;
    this.isPaused = localStorage.getItem('apex_mascot_paused') === 'true';
    this.isHidden = localStorage.getItem('apex_mascot_hidden') === 'true';
    const savedChar = localStorage.getItem('apex_mascot_character');
    this.activeCharacter = savedChar === 'haunter' ? 'haunter' : 'jigglypuff';
    this.isTabVisible = !document.hidden;

    // Pointer tracking state
    this.pointerX = window.innerWidth * 0.45;
    this.pointerY = window.innerHeight * 0.45;
    this.lastPointerMoveAt = performance.now();

    // Smooth 3D physics state
    this.curHead = { rx: 0, ry: 0, rz: 0 };
    this.curEye = { rx: 0, ry: 0 };
    this.idleGlance = { rx: 0, ry: 0, activeUntil: 0, nextAt: performance.now() + 3000 };
    this.blinkProgress = 0;
    this.isBlinking = false;
    this.isHappy = false;
    this.hopTime = -1;

    // Singing / Music Sync state
    this.isSinging = false;
    this.singBlend = 0;
    this.lastNoteSpawnAt = 0;
    this.singEyesClosedUntil = 0;
    this.nextSingEyesAt = performance.now() + 3500;

    // Drag offset state
    this.dragOffset = { x: 0, y: 0 };
    this.isDragging = false;
    this.dragMoved = false;

    this.rafId = null;
    this.blinkTimer = null;
    this.speechTimer = null;
    this.happyTimer = null;

    this.jigglyLines = [
      'Puff~ ♪',
      'Eyes on your goals! ♪',
      'You got this! ♫',
      'Focus mode ON! ♪',
      'Jigglypuff is watching~ ♪',
      'No falling asleep! ♫'
    ];

    this.haunterLines = [
      'BOO! Did I scare you? 👻',
      'Lurking in the shadows... 👁️',
      'Khehehe... keep working in the dark! 👻',
      'Something haunts your backlog... 🕯️',
      'Ghost-type focus activated! 👁️',
      'I never blink for long... 👻'
    ];

    this.init();
  }

  init() {
    this.restorePosition();
    this.applyVisibilityState();
    this.setupThreeScene();
    this.setCharacter(this.activeCharacter, { silent: true });
    this.applyPauseState();
    this.bindEvents();
    this.scheduleNextBlink();
    this.startLoop();
  }

  setupThreeScene() {
    if (typeof THREE === 'undefined') {
      console.warn('Three.js not loaded; 3D mascot inactive.');
      return;
    }

    const size = this.stage.clientWidth || 146;
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance'
      });
    } catch (err) {
      console.warn('WebGL unavailable for 3D mascot:', err);
      return;
    }
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(size, size, false);
    this.renderer.outputEncoding = THREE.sRGBEncoding;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
    this.camera.position.set(0, 0.08, 5.25);

    this.addLights();

    this.rootGroup = new THREE.Group();
    this.scene.add(this.rootGroup);
    this.headGroup = new THREE.Group();
    this.rootGroup.add(this.headGroup);

    this.jigglyGroup = new THREE.Group();
    this.haunterGroup = new THREE.Group();
    this.headGroup.add(this.jigglyGroup);
    this.headGroup.add(this.haunterGroup);

    this.buildJigglypuffModel();
    this.buildHaunterModel();
  }

  addLights() {
    this.hemiLight = new THREE.HemisphereLight(0xfff2f9, 0x4b1d45, 1.08);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff7ef, 1.28);
    this.keyLight.position.set(-2.6, 3.8, 4.6);
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight(0xcce4ff, 0.45);
    this.fillLight.position.set(3.5, 0.8, 3.0);
    this.scene.add(this.fillLight);

    this.rimLight = new THREE.PointLight(0xf472b6, 1.85, 14);
    this.rimLight.position.set(1.2, 1.8, -2.9);
    this.scene.add(this.rimLight);

    // Chilling bottom-up crimson horror light (enabled only for Haunter)
    this.horrorUnderLight = new THREE.PointLight(0xdc2626, 0, 10);
    this.horrorUnderLight.position.set(0, -1.8, 2.1);
    this.scene.add(this.horrorUnderLight);
  }

  updateThemeLighting() {
    if (!this.rimLight || !this.hemiLight || !this.keyLight) return;

    if (this.activeCharacter === 'haunter') {
      // Dramatic dark horror ghost lighting: cold twilight top + abyssal shadow floor + eerie violet/crimson glow
      this.hemiLight.color.setHex(0xa78bfa);
      this.hemiLight.groundColor.setHex(0x120324);
      this.hemiLight.intensity = 1.05;

      this.keyLight.color.setHex(0xdce8ff);
      this.keyLight.intensity = 1.38;
      this.keyLight.position.set(-2.6, 4.2, 4.0);

      this.fillLight.color.setHex(0x8b5cf6);
      this.fillLight.intensity = 0.68;

      this.rimLight.color.setHex(0xc084fc);
      this.rimLight.intensity = 2.95;

      if (this.horrorUnderLight) this.horrorUnderLight.intensity = 0.95;
      if (this.renderer) this.renderer.toneMappingExposure = 1.12;
      return;
    }

    // Jigglypuff warm pastel clay studio lighting
    this.hemiLight.color.setHex(0xfff2f9);
    this.hemiLight.groundColor.setHex(0x4b1d45);
    this.hemiLight.intensity = 1.08;

    this.keyLight.color.setHex(0xfff7ef);
    this.keyLight.intensity = 1.28;
    this.keyLight.position.set(-2.6, 3.8, 4.6);

    this.fillLight.color.setHex(0xcce4ff);
    this.fillLight.intensity = 0.45;

    const theme = document.documentElement.getAttribute('data-theme') || 'obsidian';
    const rimColors = {
      obsidian: 0xa5c8ff,
      gold: 0xfbbf24,
      lavender: 0xf472b6
    };
    this.rimLight.color.setHex(rimColors[theme] || 0xf472b6);
    this.rimLight.intensity = 1.85;

    if (this.horrorUnderLight) this.horrorUnderLight.intensity = 0;
    if (this.renderer) this.renderer.toneMappingExposure = 1.08;
  }

  /* ========================================================================
     1. JIGGLYPUFF 3D MODEL
     ======================================================================== */
  createJigglyEyeTexture() {
    const texCanvas = document.createElement('canvas');
    texCanvas.width = 512;
    texCanvas.height = 512;
    const ctx = texCanvas.getContext('2d');

    ctx.fillStyle = '#fbfbfd';
    ctx.fillRect(0, 0, 512, 512);

    const scleraGrad = ctx.createRadialGradient(256, 256, 130, 256, 256, 250);
    scleraGrad.addColorStop(0, 'rgba(255,255,255,0)');
    scleraGrad.addColorStop(1, 'rgba(180,195,215,0.28)');
    ctx.fillStyle = scleraGrad;
    ctx.fillRect(0, 0, 512, 512);

    const cx = 256;
    const cy = 256;
    const irisRx = 96;
    const irisRy = 108;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, irisRy / irisRx);

    const irisGrad = ctx.createRadialGradient(0, -10, 18, 0, 0, irisRx);
    irisGrad.addColorStop(0, '#092228');
    irisGrad.addColorStop(0.55, '#124852');
    irisGrad.addColorStop(0.86, '#277a86');
    irisGrad.addColorStop(1, '#0d3138');
    ctx.beginPath();
    ctx.arc(0, 0, irisRx, 0, Math.PI * 2);
    ctx.fillStyle = irisGrad;
    ctx.fill();

    const bounceGrad = ctx.createLinearGradient(0, 15, 0, irisRx);
    bounceGrad.addColorStop(0, 'rgba(85, 215, 225, 0)');
    bounceGrad.addColorStop(0.6, 'rgba(85, 215, 225, 0.58)');
    bounceGrad.addColorStop(1, 'rgba(140, 240, 245, 0.82)');
    ctx.beginPath();
    ctx.arc(0, 0, irisRx - 7, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.fillStyle = bounceGrad;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, -2, 50, 0, Math.PI * 2);
    ctx.fillStyle = '#061519';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(-34, -36, 26, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(36, 38, 10, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fill();

    ctx.restore();

    const texture = new THREE.CanvasTexture(texCanvas);
    texture.encoding = THREE.sRGBEncoding;
    texture.anisotropy = 4;
    return texture;
  }

  buildJigglypuffModel() {
    const pinkMat = new THREE.MeshPhysicalMaterial({
      color: 0xf7b7d8,
      roughness: 0.45,
      metalness: 0.0,
      clearcoat: 0.15,
      clearcoatRoughness: 0.55
    });

    const cheekMat = new THREE.MeshStandardMaterial({
      color: 0xff7da8,
      emissive: 0x5c112a,
      emissiveIntensity: 0.22,
      roughness: 0.62
    });

    const darkEarMat = new THREE.MeshStandardMaterial({
      color: 0x1c1525,
      roughness: 0.72
    });

    const bodyGeo = new THREE.SphereGeometry(0.98, 56, 48);
    this.bodyMesh = new THREE.Mesh(bodyGeo, pinkMat);
    this.bodyMesh.scale.set(1.06, 0.99, 0.96);
    this.jigglyGroup.add(this.bodyMesh);

    const cheekGeo = new THREE.SphereGeometry(0.17, 28, 20);
    const leftCheek = new THREE.Mesh(cheekGeo, cheekMat);
    leftCheek.position.set(-0.56, -0.14, 0.75);
    leftCheek.scale.set(1.15, 0.75, 0.42);
    leftCheek.rotation.y = -0.45;
    this.jigglyGroup.add(leftCheek);

    const rightCheek = new THREE.Mesh(cheekGeo, cheekMat);
    rightCheek.position.set(0.56, -0.14, 0.75);
    rightCheek.scale.set(1.15, 0.75, 0.42);
    rightCheek.rotation.y = 0.45;
    this.jigglyGroup.add(rightCheek);

    this.leftEarGroup = this.createJigglyEarMesh(pinkMat, darkEarMat, -1);
    this.jigglyGroup.add(this.leftEarGroup);

    this.rightEarGroup = this.createJigglyEarMesh(pinkMat, darkEarMat, 1);
    this.jigglyGroup.add(this.rightEarGroup);

    this.buildSwirlCurl(pinkMat);

    const eyeTex = this.createJigglyEyeTexture();
    const eyeMat = new THREE.MeshPhysicalMaterial({
      map: eyeTex,
      roughness: 0.08,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04
    });

    const leftEyeObj = this.createJigglyEye(eyeMat, pinkMat, -0.355, 0.10, 0.76, -0.2);
    this.leftEyePivot = leftEyeObj.pivot;
    this.leftLidPivot = leftEyeObj.lidPivot;
    this.jigglyGroup.add(leftEyeObj.socket);

    const rightEyeObj = this.createJigglyEye(eyeMat, pinkMat, 0.355, 0.10, 0.76, 0.2);
    this.rightEyePivot = rightEyeObj.pivot;
    this.rightLidPivot = rightEyeObj.lidPivot;
    this.jigglyGroup.add(rightEyeObj.socket);

    this.buildJigglyMouth();
    this.buildJigglyArmsAndMic(pinkMat);

    const footGeo = new THREE.SphereGeometry(0.24, 28, 20);
    const leftFoot = new THREE.Mesh(footGeo, pinkMat);
    leftFoot.position.set(-0.42, -0.94, 0.22);
    leftFoot.scale.set(1.15, 0.56, 1.48);
    leftFoot.rotation.y = 0.24;
    this.jigglyGroup.add(leftFoot);

    const rightFoot = new THREE.Mesh(footGeo, pinkMat);
    rightFoot.position.set(0.42, -0.94, 0.22);
    rightFoot.scale.set(1.15, 0.56, 1.48);
    rightFoot.rotation.y = -0.24;
    this.jigglyGroup.add(rightFoot);
  }

  createJigglyEarMesh(pinkMat, darkMat, side) {
    const earGroup = new THREE.Group();
    earGroup.position.set(side * 0.68, 0.78, -0.06);
    earGroup.rotation.z = -side * 0.56;
    earGroup.rotation.x = 0.1;

    const outerCone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.68, 32), pinkMat);
    outerCone.position.y = 0.22;
    outerCone.scale.set(1.0, 1.0, 0.65);
    earGroup.add(outerCone);

    const tipBall = new THREE.Mesh(new THREE.SphereGeometry(0.055, 20, 16), pinkMat);
    tipBall.position.y = 0.53;
    earGroup.add(tipBall);

    const innerCone = new THREE.Mesh(new THREE.ConeGeometry(0.20, 0.46, 24), darkMat);
    innerCone.position.set(0, 0.18, 0.10);
    innerCone.scale.set(0.95, 0.95, 0.35);
    earGroup.add(innerCone);

    return earGroup;
  }

  buildSwirlCurl(pinkMat) {
    const curlGroup = new THREE.Group();

    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.33, 32, 24), pinkMat);
    puff.position.set(0.02, 0.80, 0.45);
    puff.scale.set(1.15, 0.92, 0.95);
    curlGroup.add(puff);

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.08, 0.96, 0.42),
      new THREE.Vector3(0.22, 0.92, 0.66),
      new THREE.Vector3(0.26, 0.66, 0.86),
      new THREE.Vector3(0.02, 0.52, 0.92),
      new THREE.Vector3(-0.14, 0.62, 0.88),
      new THREE.Vector3(-0.04, 0.72, 0.88)
    ]);

    const tubeGeo = new THREE.TubeGeometry(curve, 44, 0.14, 20, false);
    const tubeMesh = new THREE.Mesh(tubeGeo, pinkMat);
    curlGroup.add(tubeMesh);

    const tipCap = new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 18), pinkMat);
    tipCap.position.set(-0.04, 0.72, 0.88);
    curlGroup.add(tipCap);

    this.jigglyGroup.add(curlGroup);
  }

  createJigglyEye(eyeMat, pinkMat, x, y, z, yawOffset) {
    const socket = new THREE.Group();
    socket.position.set(x, y, z);
    socket.rotation.y = yawOffset;

    const pivot = new THREE.Group();
    socket.add(pivot);

    const eyeSphere = new THREE.Mesh(new THREE.SphereGeometry(0.295, 36, 36), eyeMat);
    eyeSphere.rotation.y = -Math.PI / 2;
    eyeSphere.scale.set(0.95, 1.05, 0.98);
    pivot.add(eyeSphere);

    const lidPivot = new THREE.Group();
    socket.add(lidPivot);

    const lidGeo = new THREE.SphereGeometry(0.312, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.54);
    const lidMesh = new THREE.Mesh(lidGeo, pinkMat);
    lidMesh.scale.set(0.98, 1.06, 1.01);
    lidPivot.add(lidMesh);

    const rimCurve = new THREE.TorusGeometry(0.312, 0.015, 10, 32, Math.PI);
    const rimMesh = new THREE.Mesh(
      rimCurve,
      new THREE.MeshStandardMaterial({ color: 0x2a1423, roughness: 0.5 })
    );
    rimMesh.rotation.x = Math.PI / 2;
    rimMesh.rotation.z = Math.PI;
    lidPivot.add(rimMesh);

    lidPivot.rotation.x = -Math.PI * 0.58;

    return { socket, pivot, lidPivot };
  }

  buildJigglyMouth() {
    this.smileMouthGroup = new THREE.Group();
    const smileCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.14, -0.19, 0.93),
      new THREE.Vector3(0.0, -0.27, 0.96),
      new THREE.Vector3(0.14, -0.19, 0.93)
    );
    const smileMat = new THREE.MeshStandardMaterial({ color: 0x3b1829, roughness: 0.4 });
    this.mouthMesh = new THREE.Mesh(new THREE.TubeGeometry(smileCurve, 20, 0.025, 12, false), smileMat);
    this.smileMouthGroup.add(this.mouthMesh);

    const cGeo = new THREE.SphereGeometry(0.025, 12, 12);
    const cL = new THREE.Mesh(cGeo, smileMat);
    cL.position.set(-0.14, -0.19, 0.93);
    const cR = new THREE.Mesh(cGeo, smileMat);
    cR.position.set(0.14, -0.19, 0.93);
    this.smileMouthGroup.add(cL, cR);
    this.jigglyGroup.add(this.smileMouthGroup);

    this.singMouthGroup = new THREE.Group();
    this.singMouthGroup.position.set(0, -0.23, 0.92);
    this.singMouthGroup.visible = false;

    const cavityMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.135, 28, 22),
      new THREE.MeshStandardMaterial({ color: 0x300e20, roughness: 0.75 })
    );
    cavityMesh.scale.set(0.95, 1.24, 0.42);
    this.singMouthGroup.add(cavityMesh);

    const tongueMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.095, 22, 16),
      new THREE.MeshStandardMaterial({ color: 0xf48fb1, roughness: 0.48 })
    );
    tongueMesh.position.set(0, -0.048, 0.032);
    tongueMesh.scale.set(1.06, 0.70, 0.48);
    this.singMouthGroup.add(tongueMesh);

    const lipRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.132, 0.017, 12, 28),
      new THREE.MeshStandardMaterial({ color: 0x5c233f, roughness: 0.45 })
    );
    lipRim.scale.set(0.96, 1.24, 0.55);
    lipRim.position.z = 0.022;
    this.singMouthGroup.add(lipRim);

    this.jigglyGroup.add(this.singMouthGroup);
  }

  buildJigglyArmsAndMic(pinkMat) {
    const rightArm = new THREE.Mesh(new THREE.SphereGeometry(0.19, 24, 20), pinkMat);
    rightArm.position.set(0.95, -0.22, 0.25);
    rightArm.scale.set(1.45, 0.78, 0.85);
    rightArm.rotation.z = -0.45;
    rightArm.rotation.y = -0.3;
    this.jigglyGroup.add(rightArm);

    this.micArmGroup = new THREE.Group();
    this.micArmGroup.position.set(-0.90, -0.22, 0.30);
    this.jigglyGroup.add(this.micArmGroup);

    const leftArm = new THREE.Mesh(new THREE.SphereGeometry(0.19, 24, 20), pinkMat);
    leftArm.scale.set(1.42, 0.80, 0.86);
    leftArm.rotation.z = 0.55;
    leftArm.rotation.y = 0.35;
    this.micArmGroup.add(leftArm);

    const micGroup = new THREE.Group();
    micGroup.position.set(-0.18, 0.06, 0.14);
    micGroup.rotation.z = -0.58;
    micGroup.rotation.x = 0.35;

    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.062, 0.26, 24),
      new THREE.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.45 })
    );
    micGroup.add(handle);

    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.070, 0.070, 0.055, 24),
      new THREE.MeshStandardMaterial({ color: 0xf4f4f5, roughness: 0.35 })
    );
    band.position.y = -0.02;
    micGroup.add(band);

    this.micCapMat = new THREE.MeshPhysicalMaterial({
      color: 0x2b857c,
      emissive: 0x165e56,
      emissiveIntensity: 0,
      roughness: 0.25,
      clearcoat: 0.65,
      clearcoatRoughness: 0.2
    });

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.084, 0.17, 24), this.micCapMat);
    cap.position.y = 0.19;
    micGroup.add(cap);

    const capDome = new THREE.Mesh(new THREE.SphereGeometry(0.088, 24, 16), this.micCapMat);
    capDome.position.y = 0.27;
    micGroup.add(capDome);

    this.micArmGroup.add(micGroup);
  }

  /* ========================================================================
     2. HORROR GHOST-TYPE HAUNTER 3D MODEL (True Volumetric Sculpted Mesh)
     ======================================================================== */
  createHaunterEyeTexture() {
    const texCanvas = document.createElement('canvas');
    texCanvas.width = 512;
    texCanvas.height = 512;
    const ctx = texCanvas.getContext('2d');

    ctx.fillStyle = '#f5f7ff';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle 3D socket ambient shadow around outer perimeter
    const rimShade = ctx.createRadialGradient(256, 256, 110, 256, 256, 255);
    rimShade.addColorStop(0, 'rgba(255,255,255,0)');
    rimShade.addColorStop(0.75, 'rgba(76, 29, 149, 0.14)');
    rimShade.addColorStop(1, 'rgba(24, 6, 48, 0.52)');
    ctx.fillStyle = rimShade;
    ctx.fillRect(0, 0, 512, 512);

    const cx = 256;
    const cy = 256;

    // Eerie faint crimson-violet aura behind demon slit
    const pupilAura = ctx.createRadialGradient(cx, cy, 8, cx, cy, 58);
    pupilAura.addColorStop(0, 'rgba(147, 51, 234, 0.36)');
    pupilAura.addColorStop(0.6, 'rgba(220, 38, 38, 0.14)');
    pupilAura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = pupilAura;
    ctx.fillRect(cx - 64, cy - 80, 128, 160);

    // Razor-sharp demon vertical slit pupil
    ctx.beginPath();
    ctx.ellipse(cx, cy, 13, 56, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#06010c';
    ctx.fill();

    // Crisp pinpoint specular highlight speck
    ctx.beginPath();
    ctx.arc(cx - 8, cy - 22, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    const tex = new THREE.CanvasTexture(texCanvas);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }

  decodeHaunterChunk(view, offset, vCount, fCount, mirrorX = false) {
    const pos = new Float32Array(vCount * 3);
    const nrm = new Float32Array(vCount * 3);
    const col = new Float32Array(vCount * 3);
    const idx = new Uint16Array(fCount * 3);

    const xSign = mirrorX ? -1 : 1;
    let p = offset;
    for (let i = 0; i < vCount * 3; i++) {
      const val = view.getInt16(p, true) / 10000.0;
      pos[i] = (i % 3 === 0) ? val * xSign : val;
      p += 2;
    }
    for (let i = 0; i < vCount * 3; i++) {
      const val = view.getInt8(p) / 127.0;
      nrm[i] = (i % 3 === 0) ? val * xSign : val;
      p += 1;
    }
    for (let i = 0; i < vCount * 3; i++) {
      // Convert sRGB baked vertex colors to approximate linear space for PBR shading
      const srgb = view.getUint8(p) / 255.0;
      col[i] = Math.pow(srgb, 2.2);
      p += 1;
    }
    for (let f = 0; f < fCount; f++) {
      const a = view.getUint16(p, true);
      const b = view.getUint16(p + 2, true);
      const c = view.getUint16(p + 4, true);
      p += 6;
      const base = f * 3;
      idx[base] = a;
      // Preserve outward CCW triangle winding when mirroring across X
      idx[base + 1] = mirrorX ? c : b;
      idx[base + 2] = mirrorX ? b : c;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geom.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    geom.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geom.setIndex(new THREE.BufferAttribute(idx, 1));
    return { geom, nextOffset: p };
  }

  createHaunter3DEye(eyeMat, lidMat, side) {
    const socket = new THREE.Group();
    socket.position.set(side * 0.325, 0.225, 0.455);

    const pivot = new THREE.Group();
    socket.add(pivot);

    const eyeBall = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 30), eyeMat);
    eyeBall.rotation.y = -Math.PI / 2;
    eyeBall.scale.set(0.245, 0.215, 0.275);
    pivot.add(eyeBall);

    const lidPivot = new THREE.Group();
    socket.add(lidPivot);
    const lidDome = new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56),
      lidMat
    );
    lidDome.scale.set(0.285, 0.224, 0.254);
    lidPivot.add(lidDome);
    lidPivot.rotation.x = -Math.PI * 0.56;

    return { socket, pivot, lidPivot };
  }

  buildHaunterModel() {
    this.haunterSkullGroup = new THREE.Group();
    this.haunterSkullGroup.scale.setScalar(0.86);
    this.haunterSkullGroup.position.set(0, 0.14, 0);
    this.haunterGroup.add(this.haunterSkullGroup);

    const bodyMat = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      emissive: new THREE.Color(0x120324),
      emissiveIntensity: 0.45,
      roughness: 0.46,
      metalness: 0.05,
      clearcoat: 0.22,
      clearcoatRoughness: 0.42
    });
    this.haunterBodyMat = bodyMat;

    const lidMat = new THREE.MeshPhysicalMaterial({
      color: 0x321254,
      emissive: 0x10031f,
      emissiveIntensity: 0.35,
      roughness: 0.48,
      clearcoat: 0.18
    });

    // 1. 3D Glowing Eyeballs + Blink Lids inside carved sockets
    const eyeTex = this.createHaunterEyeTexture();
    const eyeMat = new THREE.MeshPhysicalMaterial({
      map: eyeTex,
      emissive: 0xdce6ff,
      emissiveMap: eyeTex,
      emissiveIntensity: 0.46,
      roughness: 0.12,
      clearcoat: 0.9,
      clearcoatRoughness: 0.06
    });
    this.haunterEyeMat = eyeMat;

    const leftEye = this.createHaunter3DEye(eyeMat, lidMat, -1);
    this.haunterLeftEyePivot = leftEye.pivot;
    this.haunterLeftLidPivot = leftEye.lidPivot;
    this.haunterSkullGroup.add(leftEye.socket);

    const rightEye = this.createHaunter3DEye(eyeMat, lidMat, 1);
    this.haunterRightEyePivot = rightEye.pivot;
    this.haunterRightLidPivot = rightEye.lidPivot;
    this.haunterSkullGroup.add(rightEye.socket);

    // 2. Floating 3D Claw Holders + Ghost Orb
    this.haunterLeftHand = new THREE.Group();
    this.haunterLeftHand.position.set(-0.82, -0.52, 0.56);
    this.haunterLeftHand.scale.setScalar(0.76);
    this.haunterGroup.add(this.haunterLeftHand);

    this.haunterRightHand = new THREE.Group();
    this.haunterRightHand.position.set(0.82, -0.52, 0.56);
    this.haunterRightHand.scale.setScalar(0.76);
    this.haunterGroup.add(this.haunterRightHand);

    this.haunterGhostOrbMat = new THREE.MeshPhysicalMaterial({
      color: 0xa855f7,
      emissive: 0x9333ea,
      emissiveIntensity: 1.5,
      roughness: 0.14,
      transparent: true,
      opacity: 0
    });
    this.haunterGhostOrb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 20), this.haunterGhostOrbMat);
    this.haunterGhostOrb.position.set(0, -0.56, 0.78);
    this.haunterGhostOrb.visible = false;
    this.haunterGroup.add(this.haunterGhostOrb);

    // 3. Soft Spectral Glow Aura Behind True 3D Silhouette
    const auraCanvas = document.createElement('canvas');
    auraCanvas.width = 256;
    auraCanvas.height = 256;
    const actx = auraCanvas.getContext('2d');
    const aGrad = actx.createRadialGradient(128, 128, 16, 128, 128, 124);
    aGrad.addColorStop(0, 'rgba(139, 92, 246, 0.42)');
    aGrad.addColorStop(0.5, 'rgba(127, 29, 29, 0.18)');
    aGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    actx.fillStyle = aGrad;
    actx.fillRect(0, 0, 256, 256);
    const auraTex = new THREE.CanvasTexture(auraCanvas);
    this.haunterAuraMat = new THREE.MeshBasicMaterial({
      map: auraTex,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.haunterAuraMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), this.haunterAuraMat);
    this.haunterAuraMesh.position.set(0, 0.02, -0.85);
    this.haunterGroup.add(this.haunterAuraMesh);

    // 4. Load True 3D Sculpted Mesh (assets/haunter-3d.bin)
    fetch('assets/haunter-3d.bin?v=20261208')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((buf) => {
        const view = new DataView(buf);
        const hvLen = view.getUint32(0, true);
        const hfLen = view.getUint32(4, true);
        const cvLen = view.getUint32(8, true);
        const cfLen = view.getUint32(12, true);

        const headData = this.decodeHaunterChunk(view, 16, hvLen, hfLen, false);
        const clawLeftData = this.decodeHaunterChunk(view, headData.nextOffset, cvLen, cfLen, false);
        const clawRightData = this.decodeHaunterChunk(view, headData.nextOffset, cvLen, cfLen, true);

        this.haunterHeadMesh = new THREE.Mesh(headData.geom, bodyMat);
        this.haunterSkullGroup.add(this.haunterHeadMesh);

        this.haunterLeftHand.add(new THREE.Mesh(clawLeftData.geom, bodyMat));
        this.haunterRightHand.add(new THREE.Mesh(clawRightData.geom, bodyMat));

        this.render3DFrame(performance.now());
      })
      .catch((err) => {
        console.warn('Failed to load 3D Haunter mesh:', err);
      });
  }

  /* ========================================================================
     3. CHARACTER SWITCHING & ACCESSIBLE UI SYNC
     ======================================================================== */
  setCharacter(characterId, options = {}) {
    const char = characterId === 'haunter' ? 'haunter' : 'jigglypuff';
    this.activeCharacter = char;
    localStorage.setItem('apex_mascot_character', char);

    if (this.jigglyGroup && this.haunterGroup) {
      this.jigglyGroup.visible = char === 'jigglypuff';
      this.haunterGroup.visible = char === 'haunter';
    }

    this.dock.classList.toggle('haunter-mode', char === 'haunter');
    this.updateThemeLighting();
    this.syncCharacterUI();

    if (!options.silent) {
      this.hopTime = performance.now();
      this.spawnNotes(3);
      this.showSpeech(char === 'haunter' ? 'Haunter has awakened... 👻' : 'Jigglypuff is back! ♪');
    }
  }

  toggleCharacter() {
    this.setCharacter(this.activeCharacter === 'jigglypuff' ? 'haunter' : 'jigglypuff');
  }

  syncCharacterUI() {
    const isHaunter = this.activeCharacter === 'haunter';

    if (this.switchBtn) {
      this.switchBtn.textContent = isHaunter ? '🎤' : '👻';
      this.switchBtn.setAttribute(
        'aria-label',
        isHaunter ? 'Switch mascot to Jigglypuff' : 'Switch mascot to Horror Haunter'
      );
      this.switchBtn.title = isHaunter ? 'Switch to Jigglypuff 🎤' : 'Switch to Horror Haunter 👻';
    }

    if (this.restoreBtn) {
      this.restoreBtn.textContent = isHaunter ? '👻' : '🎵';
      this.restoreBtn.setAttribute(
        'aria-label',
        isHaunter ? 'Show Haunter mascot' : 'Show Jigglypuff mascot'
      );
      this.restoreBtn.title = isHaunter ? 'Summon Haunter 👻' : 'Show Jigglypuff ♪';
    }

    document.querySelectorAll('.mascot-card-option').forEach((card) => {
      const cardId = card.getAttribute('data-mascot-id');
      const isActive = cardId === this.activeCharacter;
      card.classList.toggle('active', isActive);
      card.setAttribute('aria-pressed', String(isActive));
    });
  }

  /* ========================================================================
     4. EVENTS, DRAG, PHYSICS & SINGING/HORROR LOOP
     ======================================================================== */
  bindEvents() {
    window.addEventListener('pointermove', (e) => {
      this.pointerX = e.clientX;
      this.pointerY = e.clientY;
      this.lastPointerMoveAt = performance.now();
      this.idleGlance.activeUntil = 0;
    }, { passive: true });

    window.addEventListener('resize', () => {
      this.clampDragToViewport();
      this.resizeRenderer();
    }, { passive: true });

    document.addEventListener('visibilitychange', () => {
      this.isTabVisible = !document.hidden;
      if (this.isTabVisible && !this.isPaused && !this.isHidden) {
        this.startLoop();
      } else {
        this.stopLoop();
      }
    });

    this.themeObserver = new MutationObserver(() => this.updateThemeLighting());
    this.themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme']
    });

    if (this.motionQuery.addEventListener) {
      this.motionQuery.addEventListener('change', (e) => {
        this.isReducedMotion = e.matches;
        if (this.isReducedMotion) this.resetPose();
      });
    }

    if (this.switchBtn) {
      this.switchBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleCharacter();
      });
    }

    document.addEventListener('click', (e) => {
      const card = e.target.closest('.mascot-card-option');
      if (card) {
        const id = card.getAttribute('data-mascot-id');
        if (id) {
          if (this.isHidden) this.setHidden(false);
          this.setCharacter(id);
        }
      }
    });

    if (this.pauseBtn) {
      this.pauseBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.togglePause();
      });
    }

    if (this.hideBtn) {
      this.hideBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.setHidden(true);
      });
    }

    if (this.restoreBtn) {
      this.restoreBtn.addEventListener('click', () => this.setHidden(false));
    }

    window.addEventListener('apex:audio-state', (e) => {
      const playing = Boolean(e.detail && e.detail.isPlaying);
      this.setSingingState(playing, e.detail && e.detail.title);
    });

    const syncAnyAudioPlaying = () => {
      const anyPlaying = Array.from(document.querySelectorAll('audio')).some(
        (audioEl) => !audioEl.paused && !audioEl.ended && audioEl.readyState > 0
      );
      this.setSingingState(anyPlaying);
    };

    document.addEventListener('play', syncAnyAudioPlaying, true);
    document.addEventListener('pause', syncAnyAudioPlaying, true);
    document.addEventListener('ended', syncAnyAudioPlaying, true);

    this.bindDragAndInteract();
  }

  setSingingState(isSinging, trackTitle = '') {
    const wasSinging = this.isSinging;
    this.isSinging = Boolean(isSinging);
    this.dock.classList.toggle('singing', this.isSinging);

    if (this.isSinging && !wasSinging) {
      this.nextSingEyesAt = performance.now() + 2600;
      const shortTitle = trackTitle && trackTitle !== 'No Track Playing'
        ? trackTitle.slice(0, 18) + (trackTitle.length > 18 ? '…' : '')
        : '';
      if (this.activeCharacter === 'haunter') {
        this.showSpeech(shortTitle ? `Haunting beat: ${shortTitle} 👻` : 'Haunted chorus! 👻♪');
      } else {
        this.showSpeech(shortTitle ? `Singing: ${shortTitle} ♪` : 'Singing along! ♪');
      }
      this.spawnNotes(2);
    }
  }

  resizeRenderer() {
    if (!this.renderer || !this.stage) return;
    const size = this.stage.clientWidth || 146;
    this.renderer.setSize(size, size, false);
  }

  bindDragAndInteract() {
    let startX = 0;
    let startY = 0;
    let baseOffsetX = 0;
    let baseOffsetY = 0;

    this.stage.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      this.isDragging = true;
      this.dragMoved = false;
      startX = e.clientX;
      startY = e.clientY;
      baseOffsetX = this.dragOffset.x;
      baseOffsetY = this.dragOffset.y;
      this.stage.setPointerCapture(e.pointerId);
      this.dock.classList.add('dragging');
    });

    this.stage.addEventListener('pointermove', (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.hypot(dx, dy) > 5) {
        this.dragMoved = true;
      }
      if (this.dragMoved) {
        this.dragOffset.x = baseOffsetX + dx;
        this.dragOffset.y = baseOffsetY + dy;
        this.clampDragToViewport();
        this.applyDockPosition();
      }
    });

    const endDrag = () => {
      if (!this.isDragging) return;
      this.isDragging = false;
      this.dock.classList.remove('dragging');
      if (this.dragMoved) {
        this.savePosition();
      } else {
        this.triggerHappyReaction();
      }
    };

    this.stage.addEventListener('pointerup', endDrag);
    this.stage.addEventListener('pointercancel', endDrag);

    this.stage.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      this.dragOffset = { x: 0, y: 0 };
      this.applyDockPosition();
      this.savePosition();
      this.showSpeech('Back to dock! ♪');
    });

    this.stage.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this.triggerHappyReaction();
      }
    });
  }

  clampDragToViewport() {
    const rect = this.dock.getBoundingClientRect();
    const minLeft = 8;
    const maxLeft = Math.max(8, window.innerWidth - rect.width - 8);
    const minTop = 8;
    const maxTop = Math.max(8, window.innerHeight - rect.height - 8);

    if (rect.left < minLeft) this.dragOffset.x += (minLeft - rect.left);
    if (rect.left > maxLeft) this.dragOffset.x -= (rect.left - maxLeft);
    if (rect.top < minTop) this.dragOffset.y += (minTop - rect.top);
    if (rect.top > maxTop) this.dragOffset.y -= (rect.top - maxTop);
  }

  applyDockPosition() {
    this.dock.style.translate = `${this.dragOffset.x}px ${this.dragOffset.y}px`;
  }

  savePosition() {
    try {
      localStorage.setItem('apex_mascot_pos', JSON.stringify(this.dragOffset));
    } catch (_) {}
  }

  restorePosition() {
    try {
      const saved = JSON.parse(localStorage.getItem('apex_mascot_pos') || 'null');
      if (saved && typeof saved.x === 'number' && typeof saved.y === 'number') {
        this.dragOffset = saved;
        this.applyDockPosition();
        requestAnimationFrame(() => {
          this.clampDragToViewport();
          this.applyDockPosition();
        });
      }
    } catch (_) {}
  }

  togglePause() {
    this.isPaused = !this.isPaused;
    localStorage.setItem('apex_mascot_paused', String(this.isPaused));
    this.applyPauseState();
  }

  applyPauseState() {
    this.dock.classList.toggle('paused', this.isPaused);
    if (this.pauseBtn) {
      this.pauseBtn.textContent = this.isPaused ? '▶' : '⏸';
      this.pauseBtn.setAttribute('aria-label', this.isPaused ? 'Resume mascot animation' : 'Pause mascot animation');
      this.pauseBtn.title = this.isPaused ? 'Resume Motion' : 'Pause Motion';
    }
    if (this.isPaused) {
      this.resetPose();
      this.stopLoop();
    } else if (!this.isHidden && this.isTabVisible) {
      this.startLoop();
    }
  }

  setHidden(hidden) {
    this.isHidden = hidden;
    localStorage.setItem('apex_mascot_hidden', String(hidden));
    this.applyVisibilityState();
    if (hidden) {
      this.stopLoop();
    } else if (!this.isPaused && this.isTabVisible) {
      this.startLoop();
    }
  }

  applyVisibilityState() {
    this.dock.classList.toggle('hidden', this.isHidden);
    if (this.restoreBtn) {
      this.restoreBtn.classList.toggle('hidden', !this.isHidden);
    }
  }

  resetPose() {
    this.curHead = { rx: 0, ry: 0, rz: 0 };
    this.curEye = { rx: 0, ry: 0 };
    this.blinkProgress = 0;
    this.render3DFrame(performance.now());
  }

  updateIdleGlance(now) {
    if (now - this.lastPointerMoveAt < 2800 || this.isReducedMotion) return null;

    if (now > this.idleGlance.nextAt) {
      const a = (Math.random() - 0.5) * Math.PI * 1.4;
      const d = 0.45 + Math.random() * 0.45;
      this.idleGlance.ry = Math.cos(a) * 0.34 * d;
      this.idleGlance.rx = Math.sin(a) * 0.24 * d;
      this.idleGlance.activeUntil = now + 950 + Math.random() * 650;
      this.idleGlance.nextAt = now + 2600 + Math.random() * 2200;
    }

    return now < this.idleGlance.activeUntil ? this.idleGlance : null;
  }

  stepPhysics(now) {
    if (!this.headGroup) return;

    const rect = this.stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;

    const normX = Math.max(-1, Math.min(1, (this.pointerX - cx) / Math.max(240, window.innerWidth * 0.42)));
    const normY = Math.max(-1, Math.min(1, (this.pointerY - cy) / Math.max(200, window.innerHeight * 0.42)));

    const tiltScale = this.isReducedMotion ? 0.25 : 1;
    const targetHeadRy = normX * 0.46 * tiltScale;
    const targetHeadRx = normY * 0.34 * tiltScale;
    const targetHeadRz = -normX * 0.14 * tiltScale;

    const idleLook = this.updateIdleGlance(now);
    const targetEyeRy = idleLook ? idleLook.ry : normX * 0.34;
    const targetEyeRx = idleLook ? idleLook.rx : normY * 0.28;

    this.curHead.rx += (targetHeadRx - this.curHead.rx) * 0.11;
    this.curHead.ry += (targetHeadRy - this.curHead.ry) * 0.11;
    this.curHead.rz += (targetHeadRz - this.curHead.rz) * 0.11;

    this.curEye.rx += (targetEyeRx - this.curEye.rx) * 0.22;
    this.curEye.ry += (targetEyeRy - this.curEye.ry) * 0.22;

    this.render3DFrame(now);
  }

  render3DFrame(now) {
    if (!this.renderer || !this.scene || !this.camera || !this.headGroup) return;

    const t = now * 0.001;
    const isHaunter = this.activeCharacter === 'haunter';
    const targetSing = this.isSinging ? 1 : 0;
    this.singBlend += (targetSing - this.singBlend) * 0.10;

    let energy = { bass: 0, vocal: 0, overall: 0, active: false };
    if (this.isSinging && window.songsModule && typeof window.songsModule.getAudioEnergy === 'function') {
      energy = window.songsModule.getAudioEnergy();
    }

    const cadence = 0.45 + 0.35 * Math.sin(t * 7.8) + 0.2 * Math.cos(t * 12.4);
    const singDrive = energy.active
      ? Math.min(1, energy.vocal * 0.72 + energy.bass * 0.35 + cadence * 0.28)
      : cadence;

    let bobY = 0;
    let hopY = 0;
    let hopSpin = 0;
    let grooveRoll = 0;
    let grooveNod = 0;

    if (!this.isReducedMotion && !this.isPaused) {
      const idleBob = Math.sin(t * (isHaunter ? 1.85 : 2.1)) * (isHaunter ? 0.075 : 0.05);
      const singBounce = Math.abs(Math.sin(t * 5.2)) * (0.065 + energy.bass * 0.075);
      bobY = idleBob * (1 - this.singBlend) + singBounce * this.singBlend;
      grooveRoll = Math.sin(t * 2.6) * 0.14 * this.singBlend;
      grooveNod = Math.sin(t * 5.2) * 0.07 * this.singBlend;
    }

    if (this.hopTime >= 0) {
      const elapsed = (now - this.hopTime) / 700;
      if (elapsed >= 1) {
        this.hopTime = -1;
      } else {
        hopY = Math.sin(elapsed * Math.PI) * 0.36;
        hopSpin = Math.sin(elapsed * Math.PI * 2) * 0.22;
      }
    }

    this.rootGroup.position.y = bobY + hopY;
    this.headGroup.rotation.set(
      this.curHead.rx + grooveNod,
      this.curHead.ry + hopSpin,
      this.curHead.rz + grooveRoll
    );

    let isFeelingTheSong = false;
    if (this.isSinging && !this.isPaused && !this.isReducedMotion) {
      if (now > this.nextSingEyesAt) {
        this.singEyesClosedUntil = now + 950;
        this.nextSingEyesAt = now + 3800 + Math.random() * 3200;
      }
      isFeelingTheSong = now < this.singEyesClosedUntil;

      if (now - this.lastNoteSpawnAt > 780) {
        this.lastNoteSpawnAt = now;
        this.spawnNotes(1);
      }
    }

    if (isHaunter) {
      this.animateHaunterFrame(t, now, singDrive, energy, isFeelingTheSong);
    } else {
      this.animateJigglyFrame(t, singDrive, energy, isFeelingTheSong);
    }

    this.renderer.render(this.scene, this.camera);
  }

  animateJigglyFrame(t, singDrive, energy, isFeelingTheSong) {
    if (!this.isReducedMotion && !this.isPaused && this.leftEarGroup && this.rightEarGroup) {
      const earWiggle = Math.sin(t * (3.2 + this.singBlend * 4.5)) * (0.035 + this.singBlend * 0.065);
      this.leftEarGroup.rotation.z = 0.56 + earWiggle;
      this.rightEarGroup.rotation.z = -0.56 - earWiggle;
    }

    if (this.micArmGroup) {
      const restPos = { x: -0.90, y: -0.22, z: 0.30 };
      const singPos = { x: -0.49, y: -0.34, z: 0.72 };
      const b = this.singBlend;

      this.micArmGroup.position.set(
        restPos.x + (singPos.x - restPos.x) * b,
        restPos.y + (singPos.y - restPos.y) * b,
        restPos.z + (singPos.z - restPos.z) * b
      );

      const idleArmZ = (!this.isReducedMotion && !this.isPaused) ? Math.sin(t * 2.8) * 0.06 : 0;
      const singBeatZ = (!this.isReducedMotion && !this.isPaused) ? Math.sin(t * 6.5) * (0.08 + energy.bass * 0.08) : 0;
      const singBeatY = (!this.isReducedMotion && !this.isPaused) ? Math.cos(t * 3.2) * 0.07 : 0;

      this.micArmGroup.rotation.set(
        -0.16 * b,
        (0.44 + singBeatY) * b,
        idleArmZ * (1 - b) + (-0.18 + singBeatZ) * b
      );
    }

    if (this.micCapMat) {
      this.micCapMat.emissiveIntensity = this.singBlend * (0.28 + singDrive * 0.55);
    }

    if (this.smileMouthGroup && this.singMouthGroup) {
      const showSingMouth = this.singBlend > 0.14;
      this.smileMouthGroup.visible = !showSingMouth;
      this.singMouthGroup.visible = showSingMouth;

      if (showSingMouth) {
        const mouthOpen = Math.max(0.18, singDrive);
        const sx = (0.76 + mouthOpen * 0.38) * Math.min(1, this.singBlend * 1.3);
        const sy = (0.30 + mouthOpen * 0.92) * Math.min(1, this.singBlend * 1.3);
        this.singMouthGroup.scale.set(sx, sy, 1);
      }
    }

    if (this.leftEyePivot && this.rightEyePivot) {
      this.leftEyePivot.rotation.set(this.curEye.rx, this.curEye.ry, 0);
      this.rightEyePivot.rotation.set(this.curEye.rx, this.curEye.ry, 0);
    }

    if (this.leftLidPivot && this.rightLidPivot) {
      const openAngle = -Math.PI * 0.58;
      const closedAngle = (this.isHappy || isFeelingTheSong) ? Math.PI * 0.36 : Math.PI * 0.48;
      const targetBlink = (this.isBlinking || this.isHappy || isFeelingTheSong) ? 1 : 0;
      this.blinkProgress += (targetBlink - this.blinkProgress) * 0.42;
      const angle = openAngle + (closedAngle - openAngle) * this.blinkProgress;
      this.leftLidPivot.rotation.x = angle;
      this.rightLidPivot.rotation.x = angle;
    }
  }

  animateHaunterFrame(t, now, singDrive, energy, isFeelingTheSong) {
    // 1. Real 3D eyeball rotation inside carved triangular brow sockets
    if (this.haunterLeftEyePivot && this.haunterRightEyePivot) {
      this.haunterLeftEyePivot.rotation.set(this.curEye.rx, this.curEye.ry, 0);
      this.haunterRightEyePivot.rotation.set(this.curEye.rx, this.curEye.ry, 0);
    }

    // 2. Curved 3D eyelids snap down during blinks / creepy laughter
    if (this.haunterLeftLidPivot && this.haunterRightLidPivot) {
      const openAngle = -Math.PI * 0.56;
      const closedAngle = (this.isHappy || isFeelingTheSong) ? Math.PI * 0.34 : Math.PI * 0.44;
      const targetBlink = (this.isBlinking || this.isHappy || isFeelingTheSong) ? 1 : 0;
      this.blinkProgress += (targetBlink - this.blinkProgress) * 0.42;
      const angle = openAngle + (closedAngle - openAngle) * this.blinkProgress;
      this.haunterLeftLidPivot.rotation.x = angle;
      this.haunterRightLidPivot.rotation.x = angle;
    }

    // Subtle spectral pulse & horror laugh stretch on 3D skull
    if (this.haunterSkullGroup) {
      const laughBreath = this.isHappy ? Math.sin(t * 26) * 0.036 : 0;
      const singBreath = this.singBlend * singDrive * 0.042;
      const sy = 0.86 * (1 + laughBreath + singBreath);
      const sx = 0.86 * (1 - (laughBreath + singBreath) * 0.35);
      this.haunterSkullGroup.scale.set(sx, sy, 0.86);
    }

    if (this.haunterEyeMat) {
      this.haunterEyeMat.emissiveIntensity = 0.46 + (this.isHappy ? 0.38 : this.singBlend * singDrive * 0.32);
    }

    if (this.haunterAuraMesh && this.haunterAuraMat) {
      const auraPulse = 1 + Math.sin(t * 2.4) * 0.06 + this.singBlend * energy.bass * 0.14;
      this.haunterAuraMesh.scale.setScalar(auraPulse);
      this.haunterAuraMat.opacity = 0.44 + this.singBlend * 0.28 + (this.isHappy ? 0.24 : 0);
    }

    // 3. Hovering 3D 3-clawed ghost hands creep toward cursor & conjure spectral orb
    if (this.haunterLeftHand && this.haunterRightHand) {
      const creepX = (!this.isReducedMotion && !this.isPaused) ? Math.sin(t * 2.1) * 0.055 : 0;
      const creepYL = (!this.isReducedMotion && !this.isPaused) ? Math.sin(t * 2.4) * 0.08 : 0;
      const creepYR = (!this.isReducedMotion && !this.isPaused) ? Math.cos(t * 2.1 + 0.9) * 0.08 : 0;
      const lungeZ = this.isHappy ? 0.26 : (this.singBlend * 0.14);

      this.haunterLeftHand.position.set(
        -0.82 + this.singBlend * 0.32 + creepX,
        -0.52 + creepYL + this.singBlend * 0.05,
        0.56 + lungeZ
      );
      this.haunterRightHand.position.set(
        0.82 - this.singBlend * 0.32 - creepX,
        -0.52 + creepYR + this.singBlend * 0.05,
        0.56 + lungeZ
      );

      this.haunterLeftHand.rotation.set(
        this.curHead.rx * 0.45 + (this.isHappy ? -0.22 : 0),
        this.curHead.ry * 0.35 + this.singBlend * 0.36,
        Math.sin(t * 2.8) * 0.10
      );
      this.haunterRightHand.rotation.set(
        this.curHead.rx * 0.45 + (this.isHappy ? -0.22 : 0),
        this.curHead.ry * 0.35 - this.singBlend * 0.36,
        -Math.cos(t * 2.6) * 0.10
      );
    }

    // 4. Spectral Ghost Orb appears between claws when singing
    if (this.haunterGhostOrb && this.haunterGhostOrbMat) {
      this.haunterGhostOrb.visible = this.singBlend > 0.05;
      this.haunterGhostOrbMat.opacity = Math.min(0.88, this.singBlend * 0.9);
      this.haunterGhostOrbMat.emissiveIntensity = 1.0 + singDrive * 1.4;
      const orbScale = 0.62 + (singDrive + energy.bass) * 0.42;
      this.haunterGhostOrb.scale.setScalar(orbScale);
    }

    // 5. Subtle horror under-light pulse
    if (this.horrorUnderLight && !this.isPaused) {
      this.horrorUnderLight.intensity = 0.85 + Math.sin(t * 3.4) * 0.22 + this.singBlend * singDrive * 0.65;
    }
  }

  startLoop() {
    if (this.rafId || this.isPaused || this.isHidden || !this.isTabVisible) return;
    const tick = (now) => {
      if (this.isPaused || this.isHidden || !this.isTabVisible) {
        this.rafId = null;
        return;
      }
      this.stepPhysics(now);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stopLoop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  scheduleNextBlink() {
    clearTimeout(this.blinkTimer);
    const delay = 3000 + Math.random() * 3400;
    this.blinkTimer = setTimeout(() => {
      if (!this.isPaused && !this.isHidden && this.isTabVisible) {
        this.performBlink();
        if (Math.random() < 0.22) {
          setTimeout(() => this.performBlink(), 240);
        }
      }
      this.scheduleNextBlink();
    }, delay);
  }

  performBlink() {
    this.isBlinking = true;
    setTimeout(() => {
      this.isBlinking = false;
    }, 145);
  }

  triggerHappyReaction() {
    this.hopTime = performance.now();
    this.isHappy = true;
    clearTimeout(this.happyTimer);
    this.happyTimer = setTimeout(() => {
      this.isHappy = false;
    }, 850);

    this.spawnNotes(3);

    if (this.activeCharacter === 'haunter') {
      const line = this.haunterLines[Math.floor(Math.random() * this.haunterLines.length)];
      this.showSpeech(line);
      return;
    }

    const theme = document.documentElement.getAttribute('data-theme') || 'obsidian';
    const themeLines = {
      obsidian: ['Stealth puff~ ♪', 'Gotham focus! ♪'],
      gold: ['Sparkling puff! ⚡', 'High-voltage notes! ♫'],
      lavender: ['Sakura puff! 🌸', 'Pink power~ ♪']
    };
    const pool = [...this.jigglyLines, ...(themeLines[theme] || [])];
    const line = pool[Math.floor(Math.random() * pool.length)];
    this.showSpeech(line);
  }

  spawnNotes(count = 3) {
    if (!this.notesEl || this.isReducedMotion || this.isPaused) return;
    const symbols = this.activeCharacter === 'haunter'
      ? (this.isSinging ? ['👻', '♪', '✦', '♫'] : ['👻', '👁️', '✦', '🕯️'])
      : ['♪', '♫', '♬', '♩'];

    for (let idx = 0; idx < count; idx++) {
      const note = document.createElement('span');
      note.className = 'jiggly-note-particle';
      note.textContent = symbols[Math.floor(Math.random() * symbols.length)];
      const baseLeft = count === 1 ? (16 + Math.random() * 52) : (22 + idx * 24);
      note.style.left = `${baseLeft}%`;
      note.style.animationDelay = `${idx * 90}ms`;
      this.notesEl.appendChild(note);
      setTimeout(() => note.remove(), 1150);
    }
  }

  showSpeech(text) {
    if (!this.speechEl) return;
    this.speechEl.textContent = text;
    this.speechEl.classList.add('visible');
    clearTimeout(this.speechTimer);
    this.speechTimer = setTimeout(() => {
      this.speechEl.classList.remove('visible');
    }, 2400);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.apexMascot = new ApexMascot3D();
  window.jigglyMascot = window.apexMascot;
});
