/* eslint-disable react/no-unknown-property */
import { Component, Suspense, useEffect, useRef, useState } from 'react';
import { Canvas, extend, useFrame } from '@react-three/fiber';
import { useGLTF, useTexture, RoundedBox } from '@react-three/drei';
import {
  BallCollider,
  CuboidCollider,
  Physics,
  RigidBody,
  useRopeJoint,
  useSphericalJoint,
} from '@react-three/rapier';
import { MeshLineGeometry, MeshLineMaterial } from 'meshline';
import * as THREE from 'three';

import cardGLB from './assets/card.glb';
import lanyardPNG from './assets/lanyard.png';
import cardPhotoPNG from './assets/card-photo.png';

import './Lanyard.css';

extend({ MeshLineGeometry, MeshLineMaterial });

/* ────────────────────────────────────────────────────────────
   错误边界：捕获 3D 场景内部崩溃，记到 window.__lanyard_error，
   方便在浏览器 Console 里直接 copy(window.__lanyard_error) 查看。
──────────────────────────────────────────────────────────── */
class CanvasErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error, info) {
    if (typeof window !== 'undefined') {
      window.__lanyard_error = { message: String(error?.message || error), stack: error?.stack, info };
      console.error('[Lanyard] runtime error:', error, info);
    }
  }
  render() {
    if (this.state.hasError) return this.props.fallback || null;
    return this.props.children;
  }
}

/* ────────────────────────────────────────────────────────────
   GLTF 工牌：原版 React Bits 实现，从 card.glb 取 card/clip/clamp
──────────────────────────────────────────────────────────── */
/* ────────────────────────────────────────────────────────────
   把人像合成到一张与 card.glb UV 对齐的画布上。
   GLB 里 card 正面 UV 范围实测 U∈[0,1]，V∈[0, 0.757]（flipY=false）。
   做法：用 canvas 绘制，照片"contain"进正面框，其余区域填深色背景，
   这样 UV 采样再怎么裁也不会露出拉伸边缘，人像始终完整可见。
──────────────────────────────────────────────────────────── */
function useCardPhotoTexture() {
  const [tex, setTex] = useState(null);

  useEffect(() => {
    let canceled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = cardPhotoPNG;
    img.onload = () => {
      if (canceled) return;

      // 画布分辨率：提到 2048 让正面可见区 (~1022×1546) 获得接近源图原生分辨率的清晰度
      const CANVAS_W = 2048;
      const CANVAS_H = 2048;
      const canvas = document.createElement('canvas');
      canvas.width = CANVAS_W;
      canvas.height = CANVAS_H;
      const ctx = canvas.getContext('2d');
      // 开启高质量重采样（缩放阶段用双三次），避免锯齿
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      // 背景色：白色工牌（与证件照风格一致）
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // card 正面 UV 在贴图空间占据的矩形（flipY=false → V 原点在上）
      // 实测：正面仅占贴图左半段 U∈[0, 0.499]、上部 V∈[0, 0.755]；右半段是背面
      const UV_U0 = 0;
      const UV_U1 = 0.499;
      const UV_V0 = 0;
      const UV_V1 = 0.755;
      const frameX = UV_U0 * CANVAS_W;
      const frameY = UV_V0 * CANVAS_H;
      const frameW = (UV_U1 - UV_U0) * CANVAS_W;
      const frameH = (UV_V1 - UV_V0) * CANVAS_H;

      // 正面框再给一圈内边距，让人像不顶到卡片边沿（更像真实工牌排版）
      const pad = Math.round(frameW * 0.06);
      const boxX = frameX + pad;
      const boxY = frameY + pad;
      const boxW = frameW - pad * 2;
      const boxH = frameH - pad * 2;

      // "contain" 计算：保持原图比例，塞进 box 内，四周留背景色
      const imgRatio = img.naturalWidth / img.naturalHeight;
      const boxRatio = boxW / boxH;
      let drawW, drawH;
      if (imgRatio > boxRatio) {
        drawW = boxW;
        drawH = boxW / imgRatio;
      } else {
        drawH = boxH;
        drawW = boxH * imgRatio;
      }
      const drawX = boxX + (boxW - drawW) / 2;
      const drawY = boxY + (boxH - drawH) / 2;
      ctx.drawImage(img, drawX, drawY, drawW, drawH);

      const t = new THREE.CanvasTexture(canvas);
      t.colorSpace = THREE.SRGBColorSpace;
      t.flipY = false;                    // 与 GLB UV 约定一致
      t.anisotropy = 16;
      t.generateMipmaps = true;           // 远距/小角度采样不糊
      t.minFilter = THREE.LinearMipMapLinearFilter;
      t.magFilter = THREE.LinearFilter;
      t.needsUpdate = true;
      setTex(t);
    };
    return () => {
      canceled = true;
    };
  }, []);

  return tex;
}

function CardMeshesGLTF({ isMobile }) {
  const { nodes, materials } = useGLTF(cardGLB);
  const photoTex = useCardPhotoTexture();

  if (!nodes?.card?.geometry) {
    throw new Error('card.glb missing nodes.card.geometry');
  }
  return (
    <>
      <mesh geometry={nodes.card.geometry}>
        <meshPhysicalMaterial
          map={photoTex || materials.base?.map}
          map-anisotropy={16}
          clearcoat={0}
          clearcoatRoughness={0.2}
          roughness={0.65}
          metalness={0.0}
        />
      </mesh>
      {nodes.clip?.geometry && (
        <mesh
          geometry={nodes.clip.geometry}
          material={materials.metal}
          material-roughness={0.7}
          material-metalness={0.15}
        />
      )}
      {nodes.clamp?.geometry && (
        <mesh
          geometry={nodes.clamp.geometry}
          material={materials.metal}
          material-roughness={0.7}
          material-metalness={0.15}
        />
      )}
    </>
  );
}

/* ────────────────────────────────────────────────────────────
   备用工牌：GLTF 加载失败时降级（圆角卡片 + 两个金属按钮）
──────────────────────────────────────────────────────────── */
function CardMeshesFallback({ isMobile }) {
  return (
    <>
      <RoundedBox args={[0.72, 1.02, 0.045]} radius={0.06} smoothness={4} castShadow receiveShadow>
        <meshPhysicalMaterial
          color="#1c1c24"
          roughness={0.35}
          metalness={0.75}
          clearcoat={isMobile ? 0.2 : 0.85}
          clearcoatRoughness={0.18}
          reflectivity={0.5}
        />
      </RoundedBox>
      <mesh position={[-0.28, 0.52, 0.03]}>
        <boxGeometry args={[0.22, 0.12, 0.04]} />
        <meshPhysicalMaterial color="#9aa3b8" metalness={0.9} roughness={0.28} />
      </mesh>
      <mesh position={[0.28, 0.52, 0.03]}>
        <boxGeometry args={[0.18, 0.1, 0.04]} />
        <meshPhysicalMaterial color="#9aa3b8" metalness={0.9} roughness={0.28} />
      </mesh>
    </>
  );
}

function Band({ maxSpeed = 50, minSpeed = 0, isMobile = false }) {
  const band = useRef();
  const fixed = useRef();
  const j1 = useRef();
  const j2 = useRef();
  const j3 = useRef();
  const card = useRef();

  const vec = new THREE.Vector3();
  const ang = new THREE.Vector3();
  const rot = new THREE.Vector3();
  const dir = new THREE.Vector3();

  const segmentProps = {
    type: 'dynamic',
    canSleep: true,
    colliders: false,
    angularDamping: 4,
    linearDamping: 4,
  };

  const texture = useTexture(lanyardPNG);

  const [curve] = useState(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(),
        new THREE.Vector3(),
        new THREE.Vector3(),
        new THREE.Vector3(),
      ])
  );
  const [dragged, drag] = useState(false);
  const [hovered, hover] = useState(false);

  useRopeJoint(fixed, j1, [[0, 0, 0], [0, 0, 0], 1]);
  useRopeJoint(j1, j2, [[0, 0, 0], [0, 0, 0], 1]);
  useRopeJoint(j2, j3, [[0, 0, 0], [0, 0, 0], 1]);
  useSphericalJoint(j3, card, [
    [0, 0, 0],
    [0, 1.5, 0],
  ]);

  useEffect(() => {
    if (hovered) {
      document.body.style.cursor = dragged ? 'grabbing' : 'grab';
      return () => {
        document.body.style.cursor = 'auto';
      };
    }
  }, [hovered, dragged]);

  // 监听全局 'lanyard:replay' 事件：把工牌"重置"回初始位置（相对 group [0,4,0]）
  // 物理引擎随后会重新让它在重力下下落 + 摆动，等于把进场动画再播一次
  useEffect(() => {
    const replay = () => {
      if (!card.current || !j1.current || !j2.current || !j3.current) return;
      // 与初始 <RigidBody position> 对齐：j1=(0.5,0,0), j2=(1,0,0), j3=(1.5,0,0), card=(2,0,0)
      // group 平移 [0,4,0]，所以世界坐标要再加 4 到 y
      const reset = (ref, x, y, z) => {
        ref.current.setTranslation({ x, y: y + 4, z }, true);
        ref.current.setLinvel({ x: 0, y: 0, z: 0 }, true);
        ref.current.setAngvel({ x: 0, y: 0, z: 0 }, true);
        // setNextKinematicTranslation 仅对 kinematic 有效；用 setTranslation 通用
        ref.current.wakeUp();
      };
      reset(j1, 0.5, 0, 0);
      reset(j2, 1, 0, 0);
      reset(j3, 1.5, 0, 0);
      // 给 card 一点初始水平偏移，制造和首次入场一致的甩动手感
      reset(card, 2, 0, 0);
    };
    window.addEventListener('lanyard:replay', replay);
    return () => window.removeEventListener('lanyard:replay', replay);
  }, []);

  useFrame((state, delta) => {
    if (dragged && card.current) {
      vec.set(state.pointer.x, state.pointer.y, 0.5).unproject(state.camera);
      dir.copy(vec).sub(state.camera.position).normalize();
      vec.add(dir.multiplyScalar(state.camera.position.length()));
      [card, j1, j2, j3, fixed].forEach((ref) => ref.current?.wakeUp());
      card.current.setNextKinematicTranslation({
        x: vec.x - dragged.x,
        y: vec.y - dragged.y,
        z: vec.z - dragged.z,
      });
    }

    // hover 且非拖拽时：持续施加一个左右摇摆的小脉冲，让工牌"自己动"
    // 用 sin 驱动 x 方向 + cos 驱动 z 方向，形成椭圆式轻微摆动；幅度很小，避免甩飞
    if (hovered && !dragged && card.current) {
      const t = state.clock.elapsedTime;
      card.current.wakeUp();
      card.current.applyImpulse(
        {
          x: Math.sin(t * 3.0) * 0.025,
          y: 0,
          z: Math.cos(t * 2.2) * 0.015,
        },
        true
      );
    }

    if (
      !fixed.current ||
      !j1.current ||
      !j2.current ||
      !j3.current ||
      !card.current ||
      !band.current?.geometry?.setPoints
    ) {
      return;
    }

    [j1, j2].forEach((ref) => {
      if (!ref.current.lerped)
        ref.current.lerped = new THREE.Vector3().copy(ref.current.translation());
      const clampedDistance = Math.max(
        0.1,
        Math.min(1, ref.current.lerped.distanceTo(ref.current.translation()))
      );
      ref.current.lerped.lerp(
        ref.current.translation(),
        delta * (minSpeed + clampedDistance * (maxSpeed - minSpeed))
      );
    });

    curve.points[0].copy(j3.current.translation());
    curve.points[1].copy(j2.current.lerped);
    curve.points[2].copy(j1.current.lerped);
    curve.points[3].copy(fixed.current.translation());
    band.current.geometry.setPoints(curve.getPoints(isMobile ? 16 : 32));

    ang.copy(card.current.angvel());
    rot.copy(card.current.rotation());
    card.current.setAngvel({ x: ang.x, y: ang.y - rot.y * 0.25, z: ang.z });
  });

  curve.curveType = 'chordal';
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;

  return (
    <>
      <group position={[0, 4, 0]}>
        <RigidBody ref={fixed} {...segmentProps} type="fixed" />
        <RigidBody position={[0.5, 0, 0]} ref={j1} {...segmentProps}>
          <BallCollider args={[0.1]} />
        </RigidBody>
        <RigidBody position={[1, 0, 0]} ref={j2} {...segmentProps}>
          <BallCollider args={[0.1]} />
        </RigidBody>
        <RigidBody position={[1.5, 0, 0]} ref={j3} {...segmentProps}>
          <BallCollider args={[0.1]} />
        </RigidBody>
        <RigidBody
          position={[2, 0, 0]}
          ref={card}
          {...segmentProps}
          type={dragged ? 'kinematicPosition' : 'dynamic'}
        >
          <CuboidCollider args={[0.8, 1.125, 0.01]} />
          <group
            scale={2.25}
            position={[0, -1.2, -0.05]}
            onPointerOver={() => hover(true)}
            onPointerOut={() => hover(false)}
            onPointerUp={(e) => {
              e.target.releasePointerCapture(e.pointerId);
              drag(false);
            }}
            onPointerDown={(e) => {
              e.target.setPointerCapture(e.pointerId);
              drag(new THREE.Vector3().copy(e.point).sub(vec.copy(card.current.translation())));
            }}
          >
            <CanvasErrorBoundary fallback={<CardMeshesFallback isMobile={isMobile} />}>
              <Suspense fallback={<CardMeshesFallback isMobile={isMobile} />}>
                <CardMeshesGLTF isMobile={isMobile} />
              </Suspense>
            </CanvasErrorBoundary>
          </group>
        </RigidBody>
      </group>
      <mesh ref={band}>
        <meshLineGeometry />
        <meshLineMaterial
          color="white"
          depthTest={false}
          resolution={isMobile ? [1000, 2000] : [1000, 1000]}
          useMap
          map={texture}
          repeat={[-4, 1]}
          lineWidth={1}
        />
      </mesh>
    </>
  );
}

export default function Lanyard({
  position = [0, 0, 14],
  gravity = [0, -40, 0],
  fov = 22,
  transparent = true,
}) {
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 768
  );

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return (
    <div className="about-lanyard-root">
      <CanvasErrorBoundary
        fallback={
          <div className="about-lanyard-loading">
            Lanyard failed — open Console, type copy(window.__lanyard_error)
          </div>
        }
      >
        <Canvas
          frameloop="always"
          camera={{ position, fov, near: 0.08, far: 80 }}
          dpr={[1, isMobile ? 1.5 : 2]}
          gl={{ alpha: transparent, antialias: true, powerPreference: 'high-performance' }}
          onCreated={({ gl }) => gl.setClearColor(new THREE.Color(0x000000), transparent ? 0 : 1)}
        >
          {/* 只保留一盏环境光，保证模型不是纯黑；不使用 Environment / Lightformer / 方向光 */}
          <ambientLight intensity={1.5} />
          <Suspense fallback={null}>
            <Physics gravity={gravity} timeStep={isMobile ? 1 / 30 : 1 / 60}>
              <Band isMobile={isMobile} />
            </Physics>
          </Suspense>
        </Canvas>
      </CanvasErrorBoundary>
    </div>
  );
}
