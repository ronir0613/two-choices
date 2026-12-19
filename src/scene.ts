import * as THREE from 'three';

const mat = (color: string, roughness = 0.86, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const dark = mat('#292b2a'), charcoal = mat('#181a19'), black = mat('#101211'), cloth = mat('#4a4c4b'), skin = mat('#858583'), tableMat = mat('#292a28', .55), steel = mat('#5e605e', .45, .62);
const chairSeatGeo = new THREE.BoxGeometry(.86,.16,.82), chairBackGeo = new THREE.BoxGeometry(.86,.83,.13), chairLegGeo = new THREE.BoxGeometry(.09,.5,.09), chairRailGeo = new THREE.BoxGeometry(.72,.075,.075);
const torsoGeo = new THREE.CapsuleGeometry(.31,.54,4,8), neckGeo = new THREE.CylinderGeometry(.105,.12,.2,10), headGeo = new THREE.SphereGeometry(.235,18,14), hairGeo = new THREE.SphereGeometry(.24,14,8,0,Math.PI*2,0,Math.PI*.48), eyeGeo = new THREE.SphereGeometry(.018,8,6);
const sleeveGeo = new THREE.CapsuleGeometry(.105,.42,3,7), armGeo = new THREE.CapsuleGeometry(.075,.36,3,7), legGeo = new THREE.CapsuleGeometry(.12,.55,3,7);
const bottleGeo = new THREE.CylinderGeometry(.065,.08,.47,12), capGeo = new THREE.CylinderGeometry(.04,.04,.055,10), plateGeo = new THREE.CylinderGeometry(.22,.22,.025,24), snackGeo = new THREE.SphereGeometry(.085,12,8), cupGeo = new THREE.CylinderGeometry(.07,.055,.15,12);
const bottleMat = new THREE.MeshPhysicalMaterial({ color:'#536b6b', roughness:.22, metalness:.12, transparent:true, opacity:.78 });
const capMat = mat('#84928c',.4), plateMat = mat('#a3a39e'), snackMats = [mat('#777d65'),mat('#82725b')], cupMat = mat('#777976'), eyesMat = mat('#282a29');

export class RoomScene {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, .05, 70);
  private renderer: THREE.WebGLRenderer;
  private yaw = 0; private pitch = 0; private pointer = false; private targetYaw = 0; private targetPitch = 0;

  constructor(container: HTMLElement) {
    this.scene.background = new THREE.Color('#111312'); this.scene.fog = new THREE.Fog('#111312', 10, 24);
    // The player's eye point is just behind the near edge; a slight downward
    // pitch keeps the tabletop in view without hiding the far-side guests.
    this.camera.position.set(0, 1.2, 4.45);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.x = -0.11;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.13;
    container.appendChild(this.renderer.domElement);
    this.buildRoom(); this.buildTable(); this.buildSeats(); this.buildLighting(); this.bindInput(); this.render();
  }

  private buildRoom() {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 14), mat('#202221')); floor.rotation.x = -Math.PI / 2; floor.position.y = -.03; floor.receiveShadow = true; this.scene.add(floor);
    const wallMat = mat('#292b2a');
    const back = new THREE.Mesh(new THREE.BoxGeometry(14, 4, .18), wallMat); back.position.set(0, 2, -5.6); this.scene.add(back);
    const front = new THREE.Mesh(new THREE.BoxGeometry(14, 4, .18), wallMat); front.position.set(0, 2, 5.6); this.scene.add(front);
    for (const x of [-6.9, 6.9]) { const side = new THREE.Mesh(new THREE.BoxGeometry(.18, 4, 11.2), wallMat); side.position.set(x, 2, 0); this.scene.add(side); }
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(14, 11.2), mat('#323432')); ceiling.rotation.x = Math.PI / 2; ceiling.position.set(0, 4, 0); this.scene.add(ceiling);
    // Broad, shallow acoustic panels soften the otherwise empty walls.
    for (let x = -5.5; x <= 5.5; x += 1.1) { const panel = new THREE.Mesh(new THREE.BoxGeometry(.82, 2.15, .055), x % 2 ? dark : charcoal); panel.position.set(x, 2.05, -5.49); this.scene.add(panel); }
    for (let z = -4.2; z <= 4.2; z += 1.1) for (const x of [-6.79, 6.79]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.055, 2.2, .82), dark); p.position.set(x, 2.03, z); this.scene.add(p); }
    const base = new THREE.Mesh(new THREE.BoxGeometry(14, .16, 11.2), black); base.position.set(0, -.16, 0); this.scene.add(base);
  }

  private buildTable() {
    const shape = new THREE.Shape(); const r = 1.68;
    for (let i = 0; i < 6; i++) { const a = Math.PI / 3 * i + Math.PI / 6; const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? shape.lineTo(x, y) : shape.moveTo(x, y); } shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: .16, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: .045, bevelThickness: .035 }); geo.rotateX(-Math.PI / 2);
    const top = new THREE.Mesh(geo, tableMat); top.position.y = .77; top.castShadow = true; top.receiveShadow = true; this.scene.add(top);
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(.48, .67, .68, 6), dark); pedestal.position.y = .38; pedestal.castShadow = true; this.scene.add(pedestal);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(.78, .82, .1, 6), charcoal); foot.position.y = .06; foot.castShadow = true; this.scene.add(foot);
    // A fine inset line follows the tabletop perimeter.
    const edge = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({length:6}, (_, i) => { const a=Math.PI/3*i+Math.PI/6; return new THREE.Vector3(Math.cos(a)*1.62,.91,Math.sin(a)*1.62); })), new THREE.LineBasicMaterial({ color:'#555754' })); this.scene.add(edge);
  }

  private buildSeats() {
    // Shared handcrafted seated silhouette; the player's place remains empty.
    const positions = [
      { x: 0, z: -2.18, rot: Math.PI }, { x: 2.04, z: -1.14, rot: 2.1 }, { x: 2.04, z: 1.14, rot: 2.95 },
      { x: 0, z: 2.18, rot: 0 }, { x: -2.04, z: 1.14, rot: -2.95 }, { x: -2.04, z: -1.14, rot: -2.1 }
    ];
    positions.forEach((p, i) => { this.makeChair(p.x, p.z, p.rot); if (i !== 3) this.makePerson(p.x, p.z, p.rot, i); });
    // Tabletop details: muted glass-blue bottles, paper cups, snack plates and food.
    const entries = positions.map((p,i)=>({x:p.x*.73,z:p.z*.73,rot:p.rot,i}));
    entries.forEach(({x,z,rot,i}) => {
      const group = new THREE.Group(); group.position.set(x,.91,z); group.rotation.y = rot; this.scene.add(group);
      const bottle = new THREE.Mesh(bottleGeo, bottleMat); bottle.position.set(-.25,.24,0); bottle.castShadow=true; group.add(bottle);
      const cap = new THREE.Mesh(capGeo, capMat); cap.position.set(-.25,.5,0); group.add(cap);
      const plate = new THREE.Mesh(plateGeo, plateMat); plate.position.set(.23,.04,-.03); group.add(plate);
      const snack = new THREE.Mesh(snackGeo, snackMats[i%2]!); snack.scale.set(1,.55,1.35); snack.position.set(.2,.095,-.03); group.add(snack);
      const cup = new THREE.Mesh(cupGeo, cupMat); cup.position.set(.48,.08,.04); group.add(cup);
    });
  }

  private makeChair(x:number,z:number,rotation:number) {
    const g = new THREE.Group(); g.position.set(x,0,z); g.rotation.y=rotation; this.scene.add(g);
    const seat=new THREE.Mesh(chairSeatGeo,dark); seat.position.set(0,.52,.62); seat.castShadow=true; g.add(seat);
    const back=new THREE.Mesh(chairBackGeo,cloth); back.position.set(0,.99,1.02); back.castShadow=true; g.add(back);
    for(const dx of [-.34,.34]) { const leg=new THREE.Mesh(chairLegGeo,steel); leg.position.set(dx,.26,.34); g.add(leg); const rear=new THREE.Mesh(chairLegGeo,steel); rear.position.set(dx,.26,.9);g.add(rear); }
    const rail=new THREE.Mesh(chairRailGeo,steel); rail.position.set(0,.58,1.08);g.add(rail);
  }

  private makePerson(x:number,z:number,rotation:number,index:number) {
    const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rotation;this.scene.add(g);
    const variation=[.96,1.02,1,.94,1.04][index] ?? 1;
    const torso=new THREE.Mesh(torsoGeo,index%2?charcoal:cloth);torso.scale.set(1,variation, .78);torso.position.set(0,1.18,.56);torso.castShadow=true;g.add(torso);
    const neck=new THREE.Mesh(neckGeo,skin);neck.position.set(0,1.65,.55);g.add(neck);
    const head=new THREE.Mesh(headGeo,skin);head.scale.set(.82,1.12,.82);head.position.set(0,1.91,.55);head.castShadow=true;g.add(head);
    const hair=new THREE.Mesh(hairGeo,index%2?charcoal:dark);hair.scale.set(.85,.8,.85);hair.position.set(0,2.04,.55);g.add(hair);
    for(const ex of [-.075,.075]){const eye=new THREE.Mesh(eyeGeo,eyesMat);eye.position.set(ex,1.94,.744);g.add(eye);}
    for(const dx of [-.23,.23]){const sleeve=new THREE.Mesh(sleeveGeo,cloth);sleeve.rotation.z=dx<0?-.18:.18;sleeve.position.set(dx,1.12,.55);g.add(sleeve);const arm=new THREE.Mesh(armGeo,skin);arm.rotation.z=dx<0?-.18:.18;arm.position.set(dx*1.2,.95,.25);g.add(arm);}
    // legs tucked under the table
    for(const dx of [-.16,.16]){const leg=new THREE.Mesh(legGeo,dark);leg.rotation.x=Math.PI/2;leg.position.set(dx,.42,.04);g.add(leg);}
  }

  private buildLighting() {
    this.scene.add(new THREE.HemisphereLight('#d8d9d6','#171918',1.25));
    const key=new THREE.SpotLight('#f2f3ef',150,12,Math.PI/4,.58,1.5);key.position.set(0,3.55,0);key.target.position.set(0,.65,0);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.bias=-.0002;this.scene.add(key,key.target);
    const emissive=new THREE.Mesh(new THREE.CylinderGeometry(.18,.27,.12,18),new THREE.MeshBasicMaterial({color:'#e1e3dc'}));emissive.position.set(0,3.28,0);this.scene.add(emissive);
    const cord=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,.34,8),steel);cord.position.set(0,3.55,0);this.scene.add(cord);
    const rim=new THREE.Mesh(new THREE.CylinderGeometry(.31,.34,.1,20,1,true),mat('#373937',.5,.4));rim.position.set(0,3.22,0);this.scene.add(rim);
  }

  private bindInput() {
    window.addEventListener('resize',()=>{this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix();this.renderer.setSize(innerWidth,innerHeight);this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));});
    document.addEventListener('pointerlockchange',()=>{this.pointer=document.pointerLockElement===this.renderer.domElement;document.dispatchEvent(new CustomEvent('pointer-state',{detail:this.pointer}));});
    document.addEventListener('mousemove',(e)=>{if(!this.pointer)return;this.targetYaw-=e.movementX*.0017;this.targetPitch-=e.movementY*.0015;this.targetYaw=THREE.MathUtils.clamp(this.targetYaw,-Math.PI*.92,Math.PI*.92);this.targetPitch=THREE.MathUtils.clamp(this.targetPitch,-.38,.36);});
    // Developer-only scene inspection: append ?debug=1 and press D to toggle.
    if (new URLSearchParams(location.search).has('debug')) {
      const axes = new THREE.AxesHelper(2); axes.visible = false; this.scene.add(axes);
      const grid = new THREE.GridHelper(12, 24, '#777a74', '#414440'); grid.position.y = .005; grid.visible = false; this.scene.add(grid);
      const helper = new THREE.CameraHelper(this.camera); helper.visible = false; this.scene.add(helper);
      document.addEventListener('keydown', e => { if (e.key.toLowerCase() === 'd') { axes.visible = grid.visible = helper.visible = !axes.visible; } });
    }
  }
  requestPointer(){this.renderer.domElement.requestPointerLock();}
  exitPointer(){if(document.pointerLockElement)document.exitPointerLock();}
  private render=()=>{requestAnimationFrame(this.render);this.yaw+=(this.targetYaw-this.yaw)*.08;this.pitch+=(this.targetPitch-this.pitch)*.08;this.camera.rotation.order='YXZ';this.camera.rotation.set(this.pitch,this.yaw,0);this.renderer.render(this.scene,this.camera);};
}
