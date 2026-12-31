import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CatmullRomCurve3, DoubleSide, Float32BufferAttribute, Group, Mesh, ShaderMaterial, PlaneGeometry, Vector3 } from "three";
import type { Journey } from "./journey-motion";

// Place the warp along the ring's local Z axis through the opening. Store
// the transported frame once. Only the feed distance changes on the CPU.
function drape() {
  const path = new CatmullRomCurve3([
    [-7, -4.4, -3], [-4.1, -2.9, -1.9], [-2.3, -1.37, -1.65],
    [-1.08, -.42, -1.19], [-.29, -.13, -.83], [0, -.08, 0],
    [.22, -.18, .77], [.94, -.28, 1.14], [1.78, .06, 1.04],
    [2.6, 1.04, .75], [3.74, 1.72, .62], [5, 1.67, .8], [7, .75, .4],
  ].map(p => new Vector3(...p)));
  const spans = 256, folds = 48;
  const frame = path.computeFrenetFrames(spans, false);
  const geo = new PlaneGeometry(1, 1, spans, folds);
  const axis = new Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3);
  for (let i = 0; i <= spans; i++) {
    const center = path.getPointAt(i / spans);
    for (let j = 0; j <= folds; j++) {
      const v = j * (spans + 1) + i;
      geo.attributes.position.setXYZ(v, center.x, center.y, center.z);
      const side = frame.normals[i], tangent = frame.tangents[i];
      geo.attributes.normal.setXYZ(v, side.x, side.y, side.z);
      axis.setXYZ(v, tangent.x, tangent.y, tangent.z);
    }
  }
  geo.setAttribute("axis", axis);
  return geo;
}

const vertexShader = /* glsl */ `
  attribute vec3 axis;
  uniform float feed;
  varying vec3 N, T, eye;
  varying vec2 cloth;
  varying float valley, throat;

  float fold(float x, float s, float flow) {
    float bend = sin(16.0*s + flow*.37);
    float pleat = x + .08*bend + .035*sin(29.0*s + x*5.0 - flow*.33);
    return .068*sin(pleat*9.4 + .7*cos(13.0*s))
         + .023*sin(pleat*18.6 + flow*.6)
         + .009*sin(x*31.0 + 2.0*bend)
         + .28*x*x*sin(21.0*s + flow)
         + .011*smoothstep(.45, .50, abs(x));
  }

  void main() {
    float s = uv.x, x = uv.y-.5;
    float lengthwise = s - feed;
    cloth = vec2(lengthwise, uv.y);
    float flow = 12.0*lengthwise;
    throat = 1.0 - smoothstep(.25, 1.52, length(position));
    float width = mix(1.18, .73, throat);
    float twist =  .24 + .52*sin(s*13.0 - feed*1.6) + .20*sin(s*22.0 + .8)
                      + .12*sin(flow*1.5);
    vec3 across = normalize(normal*cos(twist) + cross(axis, normal)*sin(twist));
    vec3 up = cross(axis, across);
    float h = fold(x, s, flow);
    float slope = (fold(x+.003, s, flow)-fold(x-.003, s, flow))/.006;
    vec3 p = position + width*(across*x + up*h);
    vec4 view = modelViewMatrix*vec4(p, 1.);
    eye = -view.xyz;
    T = normalMatrix*axis;
    N = normalMatrix*(up - slope*across);
    valley = h;
    gl_Position = projectionMatrix*view;
  }
`;

const fragmentShader = /* glsl */ `
  varying vec3 N, T, eye;
  varying vec2 cloth;
  varying float valley, throat;

  float strand(vec2 cell) {
    vec3 p = fract(cell.xyx * vec3(.1031,.1030,.0973));
    p += dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
  }

  // Elongated reflections from two strip lights, aligned with the weave.
  float lustre(vec3 light, vec3 v, vec3 n, vec3 t, float spread) {
    vec3 h = normalize(v + light);
    vec3 b = normalize(cross(n, t));
    vec2 tilt = vec2(dot(h,t)*2.3, dot(h,b)*spread);
    return exp(-dot(tilt,tilt))*max(0.,dot(n,h));
  }

  void main() {
    // Bias-cut ends travel continuously over the path, including in reverse.
    float hem = cloth.x + .023*(cloth.y-.5);
    if (abs(hem) > .4) discard;
    vec3 v = normalize(eye);
    vec3 n = normalize(N);
    if (dot(n,v)<0.) n = -n;
    vec3 t = normalize(T);
    vec3 key = normalize(vec3(-.42,.76,.63));
    vec3 rim = normalize(vec3(.67,-.27,.6));
    float edge = min(cloth.y, 1.-cloth.y);
    float ao = (1.0-.6*throat)*clamp(.88+valley*2.0,.58,1.);
    float diffuse = .25+.75*max(dot(n,key),0.);
    float grazing = pow(1.0-max(0.,dot(n,v)),2.8);
    float broad = lustre(key,v,n,t,2.25);
    float glint = lustre(key,v,n,t,6.0) + .46*lustre(rim,v,n,t,5.0);
    vec3 color = mix(vec3(.002,.009,.027),vec3(.012,.095,.147),diffuse);
    color += vec3(.04,.17,.24)*broad + vec3(.20,.34,.39)*glint;
    color += vec3(.19,.32,.39)*grazing;
    // A rolled selvedge and a single glint of champagne thread.
    float aa = max(fwidth(edge),.001);
    float thread = 1.-smoothstep(.001,.002+aa,abs(edge-.014));
    color *= .66+.34*smoothstep(.0,.018,edge);
    color = mix(color, vec3(.87,.57,.25)*(.27+glint+broad),thread*min(1.,.006/aa));
    vec2 yarn = cloth*vec2(540.,236.);
    float weave = (strand(floor(yarn))-.5)*.23;
    color *= 1. + weave*(1.-smoothstep(.75,2.5,fwidth(yarn.y)));
    float fibre = strand(gl_FragCoord.xy)-.5;
    gl_FragColor = vec4(color*ao*(1.+fibre*.065), 1.);
    #include <colorspace_fragment>
  }
`;

export function Silk({ motion, ring }: { motion: Journey; ring: Group }) {
  const ref = useRef<Mesh<PlaneGeometry, ShaderMaterial>>(null!);
  const geometry = useMemo(() => drape(), []);
  const uniforms = useMemo(() => ({ feed: { value: 0 } }), []);
  useFrame(() => {
    const phase = (motion.t - 1.008) / .199;
    const ribbon = ref.current;
    ribbon.visible = phase > 0 && phase < 1;
    if (!ribbon.visible) return;
    ribbon.position.copy(ring.position);
    ribbon.quaternion.copy(ring.quaternion);
    ribbon.scale.copy(ring.scale);
    ribbon.material.uniforms.feed.value = 1.8 * (phase + .055 * Math.sin(phase * Math.PI * 2)) - .4;
  });
  return (
    <mesh ref={ref} geometry={geometry} frustumCulled={false}>
      <shaderMaterial side={DoubleSide} uniforms={uniforms} vertexShader={vertexShader} fragmentShader={fragmentShader} />
    </mesh>
  );
}
