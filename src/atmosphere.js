import * as THREE from 'three';

export function createAtmosphere(renderer, scene, camera) {
  const skyGeo = new THREE.SphereGeometry(9100, 48, 28);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: { showMoon: { value: true } },
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `varying vec3 ray; void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader: `varying vec3 ray;
      uniform bool showMoon;
      float hsh(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
      float noise(vec2 p){vec2 u=fract(p),a=floor(p);u=u*u*(3.-2.*u);
        return mix(mix(hsh(a),hsh(a+vec2(1,0)),u.x),mix(hsh(a+vec2(0,1)),hsh(a+1.),u.x),u.y);}
      float fbm(vec2 p){return .52*noise(p)+.25*noise(2.06*p)+.14*noise(4.1*p)+.07*noise(9.*p)+.02*noise(18.1*p);}
      void main(){
        vec3 v=normalize(ray);float h=v.y;
        float west=smoothstep(-.25,1.,-v.x);
        vec3 c=mix(vec3(.048,.077,.157),vec3(.008,.021,.065),smoothstep(.04,.57,h));
        c+=mix(vec3(.045,.027,.027),vec3(.44,.091,.006),west)*exp(-abs(h-.005)*11.);
        float cloud=fbm(vec2(4.*v.z+v.x*5.,v.y*21.+4.7));
        c=mix(c,vec3(.029,.04,.082)+vec3(.15,.052,.046)*west*exp(-h*6.),smoothstep(.37,.78,cloud)*.67);
        float star=step(.9995,hsh(floor(v.xz*840.)))*smoothstep(.18,.6,h);c+=star*.06;
        // Waning crescent in the eastern sky. Two soft disc edges and a
        // small veil of scattered light keep the thin limb legible at low DPI.
        if(showMoon) {
          vec3 axis=normalize(vec3(1.,.582,.245));
          vec3 right=normalize(cross(axis,vec3(0.,1.,0.)));
          vec2 q=vec2(dot(v,right),dot(v,cross(right,axis)))/.0105;
          float r=length(q);
          float aa=clamp(fwidth(r)*.65,.018,.42);
          float disc=1.-smoothstep(1.-aa,1.+aa,r);
          float limb=smoothstep(1.02-aa,1.02+aa,length(q-vec2(.29,.24)));
          float haze=1.-.68*smoothstep(.38,.78,cloud);
          float strength=haze*step(.99,dot(v,axis));
          c+=strength*(vec3(.018,.023,.032)*exp(-r*r*.068)
                       +disc*(vec3(.012,.015,.019)+limb*vec3(.88,.82,.68)));
        }
        float a=atan(v.z,-v.x);
        for(int i=0;i<4;i++){
          float f=float(i);float profile=fbm(vec2(a*(5.+f*2.),27.4*f+3.1));
          profile+=.06*noise(vec2(a*171.,f))+.018*noise(vec2(a*575.,f));float ridge=(.068-.011*f)*profile+.017-.011*f;
          vec3 tint=mix(vec3(.15,.115,.16),vec3(.026,.032,.075),f/3.);
          c=mix(c,tint,1.-smoothstep(ridge-.0006,ridge+.0007,h));
        }
        gl_FragColor=vec4(c,1.);}`,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  // Sky artwork only. No moon in the planar pass or lighting environment.
  sky.onBeforeRender = (_renderer, _scene, view) => {
    skyMat.uniforms.showMoon.value = view === camera;
  };
  sky.frustumCulled = false;
  scene.add(sky);

  // A procedural equirectangular environment is convolved to a PMREM for wet timber, stone and tile.
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#243452');
  g.addColorStop(0.32, '#52647b');
  g.addColorStop(0.52, '#b67d68');
  g.addColorStop(0.66, '#e0a17b');
  g.addColorStop(0.76, '#66758a');
  g.addColorStop(1, '#26354e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 34; i++) {
    const x = (i * 137.37) % 1024,
      y = 15 + ((i * 71.23) % 190),
      r = 0.35 + (i % 4) * 0.15;
    ctx.fillStyle = `rgba(230,225,211,${0.12 + (i % 3) * 0.05})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const env = new THREE.CanvasTexture(c);
  env.mapping = THREE.EquirectangularReflectionMapping;
  env.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const target = pmrem.fromEquirectangular(env);
  scene.environment = target.texture;
  scene.environmentIntensity = 0.33;
  env.dispose();
  pmrem.dispose();

  scene.fog = new THREE.FogExp2(0x1d2b43, 0.0003);
  const hemi = new THREE.HemisphereLight(0x95b8f6, 0x2a2d40, 1.06);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffbb91, 0.46);
  key.position.set(-60, 90, 150);
  scene.add(key.target);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -33;
  key.shadow.camera.right = 33;
  key.shadow.camera.top = 33;
  key.shadow.camera.bottom = -33;
  key.shadow.normalBias = 0.045;
  key.shadow.bias = -0.00025;
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x7086bd, 0.52);
  fill.position.set(40, 55, -100);
  scene.add(fill);
  return { sky, key, hemi, fill, environment: target.texture, pmremTarget: target };
}

export function createPostPass(renderer) {
  const target = new THREE.WebGLRenderTarget(1, 1, {
    depthBuffer: true,
    stencilBuffer: false,
    format: THREE.RGBAFormat,
    type: THREE.HalfFloatType,
  });
  target.texture.colorSpace = THREE.LinearSRGBColorSpace;
  const gl = renderer.getContext();
  const supported = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES);
  const samples = Array.from(supported || []).some((n) => n >= 2) ? 2 : 0;
  target.samples = samples;
  const scene = new THREE.Scene(),
    camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: target.texture },
      uTime: { value: 0 },
      uResolution: { value: new THREE.Vector2(1, 1) },
      uExposure: { value: 1 },
    },
    vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position,1.0);}`,
    fragmentShader: `uniform sampler2D tDiffuse;uniform float uTime,uExposure;uniform vec2 uResolution;varying vec2 vUv;
      vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      void main(){vec2 p=vUv*2.-1.;float r2=dot(p,p);vec2 uv=.5+.5*p*(.984+.008*r2);vec3 col=texture2D(tDiffuse,uv).rgb;
      vec3 glow=vec3(0.);
      for(int i=0;i<12;i++){
        float a=float(i)*2.4;vec2 off=vec2(cos(a),sin(a))*(1.+float(i)*.84)/uResolution;
        glow+=max(texture2D(tDiffuse,uv+off).rgb-.6,vec3(0.));
      }
      col=aces((col+glow*.019)*uExposure);float vig=1.-smoothstep(.35,1.42,r2)*.37;float grain=(fract(sin(dot(gl_FragCoord.xy+uTime*37.,vec2(12.9898,78.233)))*43758.5453)-.5)*.0012;col=col*vig+grain;gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
      }`,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  scene.add(quad);
  return {
    target,
    scene,
    camera,
    material,
    samples,
    setSize(w, h) {
      target.setSize(w, h);
      material.uniforms.uResolution.value.set(w, h);
    },
    render(world, camera, time, exposure = 1) {
      material.uniforms.uTime.value = time;
      material.uniforms.uExposure.value = exposure;
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(world, camera);
      renderer.setRenderTarget(null);
      renderer.render(scene, this.camera);
    },
  };
}
