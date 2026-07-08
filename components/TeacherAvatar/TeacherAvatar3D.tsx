// GLTFLoader needs TextDecoder; this installs a UTF-8 polyfill and no-ops if
// the runtime already provides one. Must run before the loader is used.
import '@bacons/text-decoder/install';

import { Canvas, useFrame, useLoader } from '@react-three/fiber/native';
import { useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Bone, Group, Mesh } from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';

import { sampleVisemeWeights } from '@/lib/avatar/lipSync';
import type { TeacherAvatarRendererProps } from '@/lib/avatar/types';
import { colors } from '@/lib/theme';

// Resolved by Metro (glb added to assetExts in metro.config.js); R3F native's
// loader polyfill turns the asset id into a local uri via expo-asset.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const TEACHER_MODEL = require('../../assets/avatar/teacher.glb');

/**
 * 3D GLB renderer for the teacher avatar (native only — web and any render
 * failure fall back to TeacherAvatar2D, wired in ./index.tsx).
 *
 * All animation happens inside useFrame with zero React state: viseme morphs
 * sampled from the speech feed's timeline against the live playback clock,
 * a blink timer, and per-state face/pose targets — every value is
 * exponentially smoothed toward its target each frame, which makes state
 * crossfades free and pop-less.
 */
export default function TeacherAvatar3D({
  state,
  emotion,
  speech,
  size = 110,
}: TeacherAvatarRendererProps) {
  return (
    <View style={[styles.frame, { width: size, height: size, borderRadius: size / 4 }]}>
      <Canvas
        // Idle is deliberately alive (breathing + blinking), so frames are
        // always needed while mounted; the real cost control is that this
        // Canvas only mounts on screens that show the teacher.
        frameloop="always"
        camera={{ position: [0, 1.62, 0.62], fov: 23 }}
        gl={{ alpha: true }}
        onCreated={({ gl, camera }) => {
          camera.lookAt(0, 1.62, 0);
          // expo-gl implements only UNPACK_FLIP_Y_WEBGL; three's texture
          // upload calls pixelStorei with parameters expo-gl doesn't support
          // and would throw/log — pass through only the supported one.
          const ctx = gl.getContext() as WebGLRenderingContext;
          const origPixelStorei = ctx.pixelStorei.bind(ctx);
          ctx.pixelStorei = (pname: number, param: number | boolean) => {
            if (pname === ctx.UNPACK_FLIP_Y_WEBGL) origPixelStorei(pname, param);
          };
        }}
      >
        <hemisphereLight args={['#ffffff', '#8a7a6a', 1.1]} />
        <directionalLight position={[1, 2, 2]} intensity={1.4} />
        <TeacherModel state={state} emotion={emotion} speech={speech} />
      </Canvas>
    </View>
  );
}

const BLINK_SECONDS = 0.12;

function TeacherModel({ state, speech }: Omit<TeacherAvatarRendererProps, 'size'>) {
  // useLoader's typing widens to a union when the input is a Metro asset id
  // (number) rather than a url string; the loader returns a single GLTF here.
  const gltf = useLoader(GLTFLoader, TEACHER_MODEL) as GLTF;

  const { morphMeshes, headBone, headBaseX, headBaseY, headBaseZ } = useMemo(() => {
    const meshes: Mesh[] = [];
    gltf.scene.traverse((obj) => {
      const mesh = obj as Mesh;
      if (mesh.isMesh && mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
        meshes.push(mesh);
      }
    });
    const bone = gltf.scene.getObjectByName('Head') as Bone | undefined;
    return {
      morphMeshes: meshes,
      headBone: bone ?? null,
      headBaseX: bone?.rotation.x ?? 0,
      headBaseY: bone?.rotation.y ?? 0,
      headBaseZ: bone?.rotation.z ?? 0,
    };
  }, [gltf]);

  const group = useRef<Group>(null);
  // Everything below lives in refs — useFrame must never touch React state.
  const clock = useRef(0);
  const blink = useRef({ nextAt: 1.5, until: 0 });
  const smoothed = useRef<Record<string, number>>({});
  const pose = useRef({ nod: 0, shake: 0, tilt: 0, lift: 0 });

  useFrame((_, dt) => {
    clock.current += dt;
    const t = clock.current;
    // Frame-rate-independent smoothing factor (~12/s convergence).
    const k = 1 - Math.exp(-12 * dt);

    // --- 1. Morph targets for this frame ---
    const targets: Record<string, number> = {};

    if (speech?.isSpeaking && speech.timeline) {
      const weights = sampleVisemeWeights(speech.timeline, speech.getTimeSeconds());
      for (const [viseme, weight] of Object.entries(weights)) {
        targets[`viseme_${viseme}`] = weight ?? 0;
      }
    }

    if (t >= blink.current.nextAt) {
      blink.current.until = t + BLINK_SECONDS;
      blink.current.nextAt = t + 2 + Math.random() * 3;
    }
    const blinkWeight = t < blink.current.until ? 1 : 0;
    targets.eyeBlinkLeft = blinkWeight;
    targets.eyeBlinkRight = blinkWeight;

    // Expression + pose targets per state (pose offsets are radians on the
    // Head bone; lift is a whole-body y offset for breathing/bounce).
    let nod = 0;
    let shake = 0;
    let tilt = 0;
    let lift = Math.sin(t * 1.3) * 0.004; // breathing, present in every state
    switch (state) {
      case 'listening':
        nod = 0.08; // attentive lean-in
        break;
      case 'thinking':
        tilt = 0.14;
        targets.browInnerUp = 0.7;
        break;
      case 'happy':
      case 'encouraging':
        targets.mouthSmileLeft = 0.7;
        targets.mouthSmileRight = 0.7;
        nod = Math.sin(t * 4) * 0.05; // warm nodding
        break;
      case 'celebrating':
        targets.mouthSmileLeft = 1;
        targets.mouthSmileRight = 1;
        lift += Math.abs(Math.sin(t * 5)) * 0.025; // bounce
        break;
      case 'error':
        targets.mouthFrownLeft = 0.35;
        targets.mouthFrownRight = 0.35;
        targets.browInnerUp = 0.5;
        shake = Math.sin(t * 5) * 0.05; // gentle "let's try again" shake
        break;
      case 'speaking':
        nod = Math.sin(t * 1.8) * 0.02; // subtle talking sway
        break;
      default: // idle
        shake = Math.sin(t * 0.6) * 0.03; // slow ambient head sway
    }

    // --- 2. Smooth every morph toward its target and apply to all meshes ---
    const dict = smoothed.current;
    for (const name of Object.keys(targets)) {
      if (dict[name] === undefined) dict[name] = 0;
    }
    for (const name of Object.keys(dict)) {
      const target = targets[name] ?? 0;
      const next = dict[name] + (target - dict[name]) * k;
      if (next < 0.001 && target === 0) {
        delete dict[name]; // settled shut — stop touching this morph
        for (const mesh of morphMeshes) {
          const idx = mesh.morphTargetDictionary![name];
          if (idx !== undefined) mesh.morphTargetInfluences![idx] = 0;
        }
        continue;
      }
      dict[name] = next;
      for (const mesh of morphMeshes) {
        const idx = mesh.morphTargetDictionary![name];
        if (idx !== undefined) mesh.morphTargetInfluences![idx] = next;
      }
    }

    // --- 3. Smooth the pose and apply (bone offsets + body lift) ---
    const p = pose.current;
    p.nod += (nod - p.nod) * k;
    p.shake += (shake - p.shake) * k;
    p.tilt += (tilt - p.tilt) * k;
    p.lift += (lift - p.lift) * k;
    if (headBone) {
      headBone.rotation.x = headBaseX + p.nod;
      headBone.rotation.y = headBaseY + p.shake;
      headBone.rotation.z = headBaseZ + p.tilt;
    }
    if (group.current) group.current.position.y = p.lift;
  });

  return (
    <group ref={group}>
      <primitive object={gltf.scene} />
    </group>
  );
}

const styles = StyleSheet.create({
  frame: {
    backgroundColor: colors.primarySoft,
    overflow: 'hidden',
  },
});
