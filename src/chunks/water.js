import * as T from 'three';
import { aprons, getRouteSample, segmentSample } from '../worldPath.js';

// Geometry comes from the same ramps, treads and mitred landings as the stonework.
export function createPuddle(scene, roads, ground, pavers, dampWood) {
  const target = new T.WebGLRenderTarget(640, 360, { type: T.HalfFloatType });
  const mirror = new T.PerspectiveCamera(), project = new T.Matrix4();
  const plane = new T.Plane(), dir = new T.Vector3(), normal = plane.normal;
  const shower = { value: 1 }, clock = { value: 0 };
  const surface = `
    uniform float rain;
    float wetHash(vec2 p) { return fract(sin(dot(p,vec2(32.8,92.3)))*15345.); }
    float wetNoise(vec2 p) {
      vec2 f=fract(p); f=f*f*(3.-2.*f); vec2 a=floor(p);
      return mix(mix(wetHash(a),wetHash(a+vec2(1,0)),f.x),
                 mix(wetHash(a+vec2(0,1)),wetHash(a+1.),f.x),f.y);
    }
    // Signed distance from the gate along the covered approach.
    float shelter(vec2 p) {
      return smoothstep(378.,389.,p.x)*smoothstep(-2.,6.,dot(p-vec2(387.,391.),vec2(.504,.864)));
    }
    float waterMask(vec2 p) {
      float n=wetNoise(p*1.4)+.36*wetNoise(p*4.2)+.13*wetNoise(p*13.);
      return smoothstep(.69,.84,n-.06*(1.-rain)-.105*shelter(p));
    }`;
  // The planar image already contains the lanterns. Keep their diffuse pools,
  // but remove the duplicate pin-sized GGX lobe from the point-light loop.
  // The following directional lights and environment still supply wet sheen.
  const wetLights = T.ShaderChunk.lights_fragment_begin.replace(
    '#pragma unroll_loop_end',
    '#pragma unroll_loop_end\n  reflectedLight.directSpecular = vec3(0.0);',
  );
  for (const stone of [...pavers,dampWood]) stone.onBeforeCompile = shader => {
    shader.uniforms.rain = shower;
    shader.vertexShader = 'varying vec2 wetUV;\n' + shader.vertexShader.replace('#include <project_vertex>', `
      vec4 stonePos = vec4(transformed,1.);
      #ifdef USE_INSTANCING
        stonePos = instanceMatrix * stonePos;
      #endif
      wetUV = (modelMatrix * stonePos).xz;
      #include <project_vertex>
    `);
    shader.fragmentShader = surface + '\nvarying vec2 wetUV;\n' + shader.fragmentShader
      .replace('#include <lights_fragment_begin>', wetLights)
      .replace(
      '#include <roughnessmap_fragment>', `
      #include <roughnessmap_fragment>
      float pool = waterMask(wetUV);
      roughnessFactor = mix(.3-.065*rain,.048,pool)+.068*shelter(wetUV);
      diffuseColor.rgb *= mix(.88-.06*rain,.36,pool)+.11*shelter(wetUV);
    `);
  };

  const geo = new T.BufferGeometry();
  // The gallery boards run from x=447 to 481 and meet the open stage at z=433.
  roads.userData.waterFaces.push(447,115.6,424.5,447,115.6,433,481,115.6,433,
    447,115.6,424.5,481,115.6,433,481,115.6,424.5);
  geo.setAttribute('position', new T.Float32BufferAttribute(roads.userData.waterFaces,3));
  delete roads.userData.waterFaces;
  geo.computeVertexNormals();
  const mat = new T.ShaderMaterial({
    uniforms: {
      mirror: { value: target.texture }, project: { value: project },
      time: clock, rain: shower, localPlane: { value: new T.Vector4() },
    },
    transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    vertexShader: `
      uniform mat4 project;
      varying vec4 coord; varying vec3 roadPos; varying float fresnel;
      void main() {
        roadPos=position;
        coord=project*vec4(position,1.);
        fresnel=pow(1.-clamp(dot(normalize(cameraPosition-position),normal),0.,1.),3.);
        gl_Position=projectionMatrix*viewMatrix*vec4(position+normal*.006,1.);
      }`,
    fragmentShader: surface + `
      uniform sampler2D mirror;
      uniform float time;
      uniform vec4 localPlane;
      varying vec4 coord; varying vec3 roadPos; varying float fresnel;
      void main() {
        float h=abs(dot(localPlane,vec4(roadPos,1.)));
        if(coord.w<=0.) discard;
        vec2 p=roadPos.xz, cell=p*1.3;
        float t=fract(time*.78+wetHash(floor(cell)));
        vec2 d=fract(cell)-.5;
        float r=length(d)-t*.5;
        float cover=shelter(p);
        float ripple=(1.-cover)*sin(r*103.)*exp(-abs(r)*19.)*(1.-t)*rain;
        vec2 uv=coord.xy/coord.w*.5+.5+d*ripple*.032;
        uv+=vec2(.003,.007)*(wetNoise(p*18.)-.5);
        vec2 edge=min(uv,1.-uv);
        float fade=smoothstep(0.,.032,min(edge.x,edge.y))*(1.-smoothstep(.45,3.8,h));
        // Fade at the fixed timber edges, never at a viewer coordinate.
        float hall=smoothstep(447.,451.,p.x);
        float side=mix(429.5,433.,hall);
        fade*=(1.-.42*cover)*(1.-smoothstep(476.,481.,p.x));
        fade*=1.-smoothstep(side-2.4,side,p.y)*smoothstep(408.,414.,p.x);
        // Roll off overexposed texels under the eaves before the bloom pass.
        // Scale RGB together to preserve the paper lanterns' warm hue.
        vec3 reflected=texture2D(mirror,uv).rgb;
        float peak=max(reflected.r,max(reflected.g,reflected.b));
        float excess=max(peak-1.6,0.);
        reflected*=(1.6+excess/(1.+excess))/max(peak,1.6);
        gl_FragColor=vec4(reflected,fade*(.14+.67*waterMask(p))*(.54+.46*fresnel));
      }`,
  });
  const wet = new T.Mesh(geo,mat);
  roads.add(wet);
  const desired = new T.Vector3(), previousEye = new T.Vector3();
  // Below-floor structure otherwise occludes the virtual eye under the stage.
  // Exclude it only from the mirror pass, retaining the railings and upper hall.
  const floorParts = new Set(['deck','deck-board','keyaki','nuki','tie','gallery','hall-base','gallery-support']);
  const subfloor = [];
  scene.getObjectByName('Kiyomizu').traverse(o => {
    if (floorParts.has(o.name)) subfloor.push(o);
  });
  const basin = scene.getObjectByName('Kyoto-basin');
  const eyePlane = new T.Plane(), clip = new T.Vector4(), corner = new T.Vector4();
  let height = 0;

  // Oblique near plane in mirror view space. Reject everything below the
  // local slope, including foundations that aren't in the stage exclusion list.
  function clipBelowRoad() {
    eyePlane.copy(plane).applyMatrix4(mirror.matrixWorldInverse);
    const n = eyePlane.normal;
    clip.set(n.x, n.y, n.z, eyePlane.constant - 0.012);
    corner.set(Math.sign(n.x), Math.sign(n.y), 1, 1).applyMatrix4(mirror.projectionMatrixInverse);
    clip.multiplyScalar(2 / Math.max(0.001, clip.dot(corner)));
    const m = mirror.projectionMatrix.elements;
    m[2] = clip.x;
    m[6] = clip.y;
    m[10] = clip.z + 1;
    m[14] = clip.w;
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
  }

  return {
    update(renderer, camera, time, rain, light) {
      const dt = time-clock.value;
      shower.value = T.MathUtils.damp(shower.value, rain ? 1 : 0, 3, time-clock.value);
      clock.value = time;
      const { segment: s, t, x, y, z } = getRouteSample(camera.position.x,camera.position.z);
      wet.visible = !light;
      if (!wet.visible) return;

      const [a,b] = aprons(s), d = s.length*t, [u,v] = s.direction;
      // Average the tangent across landing edges. Follow the stair run continuously
      // while the actual overlay stays attached to each horizontal tread.
      const radius = Math.min(2.5,a,b);
      const sample = k => segmentSample(s,x+u*k,z+v*k).y;
      const rampWeight = T.MathUtils.smoothstep(d,0,radius)*T.MathUtils.smoothstep(s.length-d,0,radius);
      const grade = rampWeight*(sample(radius)-sample(-radius))/(2*radius);
      desired.set(-grade*u,1,-grade*v).normalize();
      const blend = 1-Math.exp(-Math.min(dt,.08)*12) *
        (1-T.MathUtils.smoothstep(previousEye.distanceTo(camera.position),3,10));
      normal.lerp(desired,blend).normalize();
      const tread = s.steps ? .5*(s.y1-s.y0)/s.steps : 0;
      height = T.MathUtils.lerp(height,y+tread*rampWeight,blend);
      previousEye.copy(camera.position);
      plane.constant = -normal.dot(dir.set(x,height,z));
      mat.uniforms.localPlane.value.set(normal.x,normal.y,normal.z,plane.constant);
      mirror.copy(camera);
      mirror.position.addScaledVector(normal,-2*plane.distanceToPoint(camera.position));
      camera.getWorldDirection(dir).reflect(normal);
      mirror.up.set(0,1,0).applyQuaternion(camera.quaternion).reflect(normal);
      mirror.lookAt(dir.add(mirror.position));
      mirror.updateMatrixWorld();
      clipBelowRoad();
      project.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
      // The terrain is hidden in this pass, so distant city lights lack occlusion.
      const basinVisible = basin.visible;
      basin.visible = false;
      roads.visible = ground.visible = false;
      const auto = renderer.shadowMap.autoUpdate;
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(target);
      for (const part of subfloor) part.visible = false;
      renderer.render(scene,mirror);
      for (const part of subfloor) part.visible = true;
      renderer.setRenderTarget(null);
      renderer.shadowMap.autoUpdate = auto;
      basin.visible = basinVisible;
      roads.visible = ground.visible = true;
    },
  };
}
