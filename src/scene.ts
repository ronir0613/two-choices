import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const mat = (color: string, roughness = 0.86, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const dark = mat('#292b2a'), charcoal = mat('#181a19'), black = mat('#101211'), tableMat = mat('#292a28', .55);

export class RoomScene {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(78, innerWidth / innerHeight, .05, 70);
  private readonly layoutCamera = new THREE.OrthographicCamera(-4.8, 4.8, 4.8, -4.8, .1, 30);
  private debugLayout = false;
  private renderer: THREE.WebGLRenderer;
  private readonly gltf = new GLTFLoader();
  private readonly mintAssets = new Map<string, Promise<THREE.Group>>();
  private readonly characterLoader = new GLTFLoader();
  private yaw = 0; private pitch = -.2; private pointer = false; private targetYaw = 0; private targetPitch = -.2;

  constructor(container: HTMLElement) {
    this.scene.background = new THREE.Color('#111312'); this.scene.fog = new THREE.Fog('#111312', 10, 24);
    // Seated eye point beyond the player's chair. Keep the near seat empty so
    // the chair cannot occlude the table or appear in the first-person view.
    this.camera.position.set(0, 1.28, 3.42);
    const view = new URLSearchParams(location.search).get('view');
    this.yaw = this.targetYaw = view === 'left' ? -.58 : view === 'right' ? .58 : view === 'opposite' ? Math.PI : 0;
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.x = -.2;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.32;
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
    const shape = new THREE.Shape(); const r = 1.4;
    for (let i = 0; i < 6; i++) { const a = Math.PI / 3 * i + Math.PI / 6; const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? shape.lineTo(x, y) : shape.moveTo(x, y); } shape.closePath();
    // ExtrudeGeometry starts in XY with depth along +Z. Rotating -90° around
    // X maps its face into XZ and its extrusion depth into +Y (upward).
    const geo = new THREE.ExtrudeGeometry(shape, { depth: .1, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: .018, bevelThickness: .012 });
    geo.rotateX(-Math.PI / 2);
    const top = new THREE.Mesh(geo, tableMat); top.position.y = .65; top.castShadow = true; top.receiveShadow = true; this.scene.add(top);
    const bounds = new THREE.Box3().setFromObject(top);
    console.info('[scene] tabletop world bounds', bounds.min.toArray(), bounds.max.toArray());
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(.38, .48, .55, 6), dark); pedestal.position.y = .36; pedestal.castShadow = true; this.scene.add(pedestal);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(.66, .72, .1, 6), charcoal); foot.position.y = .05; foot.castShadow = true; this.scene.add(foot);
    // A fine inset line follows the tabletop perimeter.
    const edge = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({length:6}, (_, i) => { const a=Math.PI/3*i+Math.PI/6; return new THREE.Vector3(Math.cos(a)*1.39,.756,Math.sin(a)*1.39); })), new THREE.LineBasicMaterial({ color:'#555754' })); this.scene.add(edge);
  }

  private buildSeats() {
    // Six positions on one ring. The near vertex is reserved for the player;
    // every other chair and figure faces inward through the same radial rule.
    const seatRadius = 2.12;
    const positions = Array.from({ length: 6 }, (_, i) => {
      const a = Math.PI / 2 + i * Math.PI / 3;
      const x = Math.cos(a) * seatRadius, z = Math.sin(a) * seatRadius;
      return { x, z, rot: Math.atan2(-x, -z), a };
    });
    if (new URLSearchParams(location.search).has('debug')) {
      positions.forEach((p,i)=>{const marker=new THREE.Mesh(new THREE.SphereGeometry(.09,10,8),new THREE.MeshBasicMaterial({color:i===0?'#e8eae4':'#9da19a'}));marker.position.set(p.x,.08,p.z);this.scene.add(marker);});
      const cameraMarker=new THREE.Mesh(new THREE.SphereGeometry(.12,12,8),new THREE.MeshBasicMaterial({color:'#e4cba0'}));cameraMarker.position.copy(this.camera.position);this.scene.add(cameraMarker);
      const direction=new THREE.ArrowHelper(new THREE.Vector3(0,0,-1),this.camera.position,1.2,0xe4cba0,.22,.12);this.scene.add(direction);
    }
    positions.forEach((p, i) => {
      if (i !== 0) this.addMintAsset('dining-chair.glb', p.x, 0, p.z, .92, p.rot, .12);
      if (i !== 0) this.addRenderpeople(p.x, p.z, p.rot, i);
    });
    // Six compact, evenly spaced settings with small portions. The center stays
    // open; each repeated GLB shares its cached source geometry and materials.
    const entries = positions.map((p,i)=>({p, i}));
    entries.forEach(({p,i}) => {
      const radial = Math.hypot(p.x,p.z), tx = -p.z/radial, tz = p.x/radial;
      const cx = p.x/radial*.94, cz = p.z/radial*.94;
      const plateX = cx, plateZ = cz;
      const bottleX = cx-tx*.27, bottleZ = cz-tz*.27;
      const glassX = cx+tx*.29, glassZ = cz+tz*.29;
      this.addMintAsset('water-bottle.glb',bottleX,.756,bottleZ,.22,p.rot,.08);
      this.addMintAsset('dinner-plate.glb',plateX,.756,plateZ,.33,p.rot,.08);
      const snack = i%2 ? 'chocolate-chip-cookie.glb' : 'red-apple.glb';
      this.addMintAsset(snack,plateX,.78,plateZ,.11,p.rot,.58);
      if (snack === 'chocolate-chip-cookie.glb') {
        this.addMintAsset(snack,plateX+.055*tx,.78,plateZ+.055*tz,.085,p.rot,.58);
      }
      this.addMintAsset('drinking-glass.glb',glassX,.756,glassZ,.14,p.rot,.1);
    });
  }

  private addMintAsset(file:string,x:number,y:number,z:number,size:number,rotation=0,saturation=.12) {
    let pending=this.mintAssets.get(file);
    if(!pending) {
      pending=new Promise<THREE.Group>((resolve,reject)=>{
        this.gltf.load(`/assets/mint/${file}`,gltf=>{
          const model=gltf.scene;model.updateMatrixWorld(true);
          const bounds=new THREE.Box3().setFromObject(model),dimensions=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
          model.position.set(-center.x,-bounds.min.y,-center.z);
          model.traverse(object=>{
            if(!(object instanceof THREE.Mesh))return;
            object.castShadow=true;object.receiveShadow=true;
            const original=Array.isArray(object.material)?object.material:[object.material];
            const toned=original.map(source=>{
              const material=source.clone();
              material.onBeforeCompile=(shader:THREE.WebGLProgramParametersWithUniforms)=>{
                shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>\nfloat sceneLuma=dot(diffuseColor.rgb,vec3(0.2126,0.7152,0.0722));\ndiffuseColor.rgb=mix(vec3(sceneLuma),diffuseColor.rgb,${saturation.toFixed(2)});`);
              };
              material.customProgramCacheKey=()=>`mint-saturation-${saturation.toFixed(2)}`;
              material.needsUpdate=true;
              return material;
            });
            object.material=Array.isArray(object.material)?toned:toned[0]!;
          });
          const normalized=new THREE.Group();normalized.add(model);normalized.userData.dimensions=dimensions;resolve(normalized);
        },undefined,reject);
      });
      this.mintAssets.set(file,pending);
    }
    pending.then(asset=>{
      const instance=asset.clone(true),dimensions=asset.userData.dimensions as THREE.Vector3;
      instance.scale.setScalar(size/Math.max(dimensions.x,dimensions.y,dimensions.z));
      instance.position.set(x,y,z);instance.rotation.y=rotation;this.scene.add(instance);
    }).catch(error=>console.warn(`Could not load Mint scene model ${file}`,error));
  }

  private addRenderpeople(x:number,z:number,rotation:number,index:number) {
    const ids=['claudia','eric','carla','claudia','eric'];
    const id=ids[index-1]!;
    this.characterLoader.load(`/assets/characters/renderpeople/${id}.glb`,gltf=>{
      const person=SkeletonUtils.clone(gltf.scene);
      person.name=`npc-${index}-${id}`;
      const bounds=new THREE.Box3().setFromObject(person), size=bounds.getSize(new THREE.Vector3());
      const height=size.y || 1.7;
      person.scale.setScalar(1.66/height);
      person.position.set(x,0,z); person.rotation.y=rotation;
      person.traverse(o=>{if(o instanceof THREE.Mesh){o.castShadow=true;o.receiveShadow=true;
        const materials=Array.isArray(o.material)?o.material:[o.material];
        const grayscale=materials.map(m=>{const clone=m.clone(); clone.color.setRGB(.82,.82,.82);
          clone.onBeforeCompile=(shader:THREE.WebGLProgramParametersWithUniforms)=>{shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>\nfloat humanLum=dot(diffuseColor.rgb,vec3(0.2126,0.7152,0.0722)); diffuseColor.rgb=mix(vec3(humanLum),diffuseColor.rgb,0.0);`);};
          clone.customProgramCacheKey=()=>`renderpeople-gray`;clone.needsUpdate=true;return clone;});
        o.material=Array.isArray(o.material)?grayscale:grayscale[0]!;
      }});
      person.userData.participantId=`npc-${index}`;person.userData.characterId=id;
      this.scene.add(person);
    },undefined,error=>console.error(`Renderpeople load failed (${id})`,error));
  }

  private buildLighting() {
    this.scene.add(new THREE.HemisphereLight('#e8e9e5','#454743',2.35));
    this.scene.add(new THREE.AmbientLight('#c7c9c4',.68));
    const key=new THREE.SpotLight('#f2f3ef',230,14,Math.PI/3,.62,1.5);key.position.set(0,3.55,0);key.target.position.set(0,.65,0);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.bias=-.0002;this.scene.add(key,key.target);
    this.addMintAsset('pendant-light.glb',0,2.8,0,.62,0,.1);
  }

  private bindInput() {
    window.addEventListener('resize',()=>{this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix();this.renderer.setSize(innerWidth,innerHeight);this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));});
    document.addEventListener('pointerlockchange',()=>{this.pointer=document.pointerLockElement===this.renderer.domElement;document.dispatchEvent(new CustomEvent('pointer-state',{detail:this.pointer}));});
    document.addEventListener('mousemove',(e)=>{if(!this.pointer)return;this.targetYaw-=e.movementX*.0017;this.targetPitch-=e.movementY*.0015;this.targetYaw=THREE.MathUtils.clamp(this.targetYaw,-Math.PI*.92,Math.PI*.92);this.targetPitch=THREE.MathUtils.clamp(this.targetPitch,-.38,.36);});
    // Developer-only scene inspection: append ?debug=1 and press D to toggle.
    if (new URLSearchParams(location.search).has('debug')) {
      const axes = new THREE.AxesHelper(2); axes.visible = true; this.scene.add(axes);
      const grid = new THREE.GridHelper(12, 24, '#777a74', '#414440'); grid.position.y = .005; grid.visible = false; this.scene.add(grid);
      const helper = new THREE.CameraHelper(this.camera); helper.visible = true; this.scene.add(helper);
      this.layoutCamera.position.set(0, 9, 0); this.layoutCamera.up.set(0, 0, -1); this.layoutCamera.lookAt(0, 0, 0);
      document.addEventListener('keydown', e => { if (e.key.toLowerCase() === 'd') { this.debugLayout = !this.debugLayout; axes.visible = grid.visible = helper.visible = !this.debugLayout; } });
    }
  }
  requestPointer(){this.renderer.domElement.requestPointerLock();}
  exitPointer(){if(document.pointerLockElement)document.exitPointerLock();}
  private render=()=>{requestAnimationFrame(this.render);this.yaw+=(this.targetYaw-this.yaw)*.08;this.pitch+=(this.targetPitch-this.pitch)*.08;this.camera.rotation.order='YXZ';this.camera.rotation.set(this.pitch,this.yaw,0);this.renderer.render(this.scene,this.debugLayout?this.layoutCamera:this.camera);};
}
