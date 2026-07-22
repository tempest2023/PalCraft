import {Audio} from '@remotion/media';
import {
  AbsoluteFill,
  Composition,
  Easing,
  Img,
  Sequence,
  interpolate,
  interpolateColors,
  staticFile,
  useCurrentFrame,
} from 'remotion';

const clamp = {
  extrapolateLeft: 'clamp' as const,
  extrapolateRight: 'clamp' as const,
};

const palAssets = {
  lamball: staticFile('pals/lamball.png'),
  cattiva: staticFile('pals/cattiva.png'),
  pengullet: staticFile('pals/pengullet.png'),
  chillette: staticFile('pals/chillette.png'),
  dinossom: staticFile('pals/dinossom.png'),
  jetragon: staticFile('pals/jetragon.png'),
};

const particles = Array.from({length: 24}, (_, index) => ({
  angle: (index / 24) * Math.PI * 2,
  delay: index % 4,
  hue: index % 3,
}));

const stars = Array.from({length: 22}, (_, index) => ({
  x: (index * 173 + 71) % 1000,
  y: (index * 257 + 90) % 1080,
  size: 4 + (index % 4) * 3,
  phase: index * 0.7,
}));

const leafShapes = Array.from({length: 12}, (_, index) => ({
  x: 70 + ((index * 241) % 930),
  y: 300 + ((index * 173) % 1180),
  rotate: (index * 47) % 180,
  delay: index * 2,
}));

const MeadowBackground: React.FC = () => {
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill
      style={{
        overflow: 'hidden',
        background: interpolateColors(
          frame,
          [0, 95, 149],
          ['#9be2ff', '#65a9c9', '#111630'],
        ),
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: 0,
          opacity: interpolate(frame, [72, 122], [0, 1], clamp),
          background:
            'radial-gradient(circle at 50% 46%, rgba(117,226,255,0.48) 0%, rgba(107,90,219,0.2) 27%, rgba(8,10,31,0.94) 75%)',
        }}
      />
      {stars.map((star) => (
        <div
          key={`${star.x}-${star.y}`}
          style={{
            position: 'absolute',
            left: star.x,
            top: star.y,
            width: star.size,
            height: star.size,
            borderRadius: '50%',
            background: '#f5fdff',
            boxShadow: '0 0 20px rgba(176,238,255,0.95)',
            opacity:
              interpolate(frame, [82, 118], [0, 0.8], clamp) *
              (0.55 + Math.sin(frame * 0.12 + star.phase) * 0.35),
          }}
        />
      ))}
      <div
        style={{
          position: 'absolute',
          left: -180,
          top: 350,
          width: 700,
          height: 700,
          borderRadius: '50%',
          background: 'rgba(255,245,179,0.88)',
          filter: 'blur(3px)',
          opacity: interpolate(frame, [60, 106], [1, 0], clamp),
          scale: interpolate(frame, [0, 149], [1, 1.08], clamp),
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: -260,
          right: -180,
          bottom: 340,
          height: 770,
          borderRadius: '50% 48% 0 0',
          background: 'linear-gradient(155deg, #7fc965 0%, #3f8453 75%)',
          opacity: interpolate(frame, [78, 118], [1, 0], clamp),
          translate: `0 ${interpolate(frame, [0, 149], [0, 80], clamp)}px`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: -180,
          right: -180,
          bottom: -260,
          height: 950,
          borderRadius: '48% 52% 0 0',
          background:
            'radial-gradient(circle at 50% 0%, #b9eb77 0%, #69b957 43%, #286849 100%)',
          opacity: interpolate(frame, [82, 124], [1, 0], clamp),
        }}
      />
      {leafShapes.map((leaf) => (
        <div
          key={`${leaf.x}-${leaf.y}`}
          style={{
            position: 'absolute',
            left: leaf.x,
            top: leaf.y,
            width: 30,
            height: 54,
            borderRadius: '100% 0 100% 0',
            background: leaf.x % 2 ? '#d8f193' : '#76c75e',
            rotate: `${leaf.rotate + frame * 1.4}deg`,
            translate: `${Math.sin(frame * 0.08 + leaf.delay) * 20}px ${
              ((frame * 2 + leaf.delay * 18) % 900) - 120
            }px`,
            opacity: interpolate(frame, [72, 110], [0.68, 0], clamp),
            filter: 'drop-shadow(0 6px 7px rgba(33,88,57,0.18))',
          }}
        />
      ))}
      <div
        style={{
          position: 'absolute',
          left: 65,
          right: 65,
          top: 190,
          bottom: 150,
          borderRadius: 74,
          border: '10px solid rgba(238,255,227,0.38)',
          borderTopColor: 'transparent',
          boxShadow:
            'inset 0 -24px 40px rgba(31,85,58,0.24), 0 28px 70px rgba(21,53,46,0.18)',
          opacity: interpolate(frame, [80, 112], [1, 0], clamp),
        }}
      />
    </AbsoluteFill>
  );
};

const AimGuide: React.FC = () => {
  const frame = useCurrentFrame();

  return (
    <svg
      width="1080"
      height="1920"
      viewBox="0 0 1080 1920"
      style={{
        position: 'absolute',
        inset: 0,
        opacity: interpolate(frame, [0, 8, 28, 34], [0, 0.9, 0.9, 0], clamp),
      }}
    >
      <path
        d="M540 120 C530 330 470 610 410 1040"
        fill="none"
        stroke="rgba(255,255,255,0.82)"
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray="10 32"
        strokeDashoffset={-frame * 8}
      />
      <circle
        cx="410"
        cy="1080"
        r={interpolate(frame, [0, 22, 34], [26, 52, 72], clamp)}
        fill="none"
        stroke="rgba(255,244,168,0.75)"
        strokeWidth="9"
      />
    </svg>
  );
};

const SphereDrop: React.FC = () => {
  const frame = useCurrentFrame();

  return (
    <Img
      src={staticFile('spheres/basic.webp')}
      style={{
        position: 'absolute',
        left: 426,
        top: 0,
        width: 228,
        height: 228,
        objectFit: 'contain',
        translate: `0 ${interpolate(frame, [0, 20, 25], [-260, 280, 330], {
          ...clamp,
          easing: Easing.bezier(0.3, 0.05, 0.75, 1),
        })}px`,
        rotate: `${interpolate(frame, [0, 25], [-22, 54], clamp)}deg`,
        scale: interpolate(frame, [0, 4, 20, 27], [0.7, 1, 1, 1.8], clamp),
        opacity: interpolate(frame, [0, 21, 27], [1, 1, 0], clamp),
        filter:
          'drop-shadow(0 24px 24px rgba(20,53,64,0.34)) drop-shadow(0 0 18px rgba(255,236,152,0.45))',
      }}
    />
  );
};

const ReleaseBurst: React.FC = () => {
  const frame = useCurrentFrame();

  return (
    <div
      style={{
        position: 'absolute',
        left: 540,
        top: 420,
        width: 0,
        height: 0,
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: -120,
          top: -120,
          width: 240,
          height: 240,
          borderRadius: '50%',
          background: 'radial-gradient(circle, #ffffff 0%, #fff3a2 25%, transparent 72%)',
          scale: interpolate(frame, [0, 8], [0.2, 3], clamp),
          opacity: interpolate(frame, [0, 3, 12], [0, 1, 0], clamp),
        }}
      />
      {particles.slice(0, 12).map((particle, index) => {
        const distance = interpolate(frame, [particle.delay, 13], [30, 250], clamp);
        return (
          <div
            key={index}
            style={{
              position: 'absolute',
              left: Math.cos(particle.angle) * distance - 10,
              top: Math.sin(particle.angle) * distance - 10,
              width: 20,
              height: 20,
              borderRadius: '50%',
              background: particle.hue === 0 ? '#fff8bd' : '#bcf8e8',
              opacity: interpolate(frame, [0, 4, 13], [0, 1, 0], clamp),
              scale: interpolate(frame, [0, 13], [1.5, 0.2], clamp),
            }}
          />
        );
      })}
    </div>
  );
};

const Pal: React.FC<{
  src: string;
  width: number;
  left: number;
  top: number;
  rotate?: number;
  opacity?: number;
  scale?: number;
  glow?: string;
}> = ({src, width, left, top, rotate = 0, opacity = 1, scale = 1, glow}) => (
  <Img
    src={src}
    style={{
      position: 'absolute',
      left,
      top,
      width,
      height: width,
      objectFit: 'contain',
      rotate: `${rotate}deg`,
      scale,
      opacity,
      filter: glow ?? 'drop-shadow(0 28px 24px rgba(27,55,48,0.34))',
    }}
  />
);

const WaitingLamball: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <Pal
      src={palAssets.lamball}
      width={330}
      left={220}
      top={1130 + Math.sin(frame * 0.12) * 9}
      rotate={-5 + Math.sin(frame * 0.1) * 2}
      scale={interpolate(frame, [0, 7], [0.86, 1], clamp)}
      opacity={interpolate(frame, [48, 60], [1, 0], clamp)}
    />
  );
};

const FallingLamball: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <Pal
      src={palAssets.lamball}
      width={330}
      left={interpolate(frame, [0, 34], [405, 360], clamp)}
      top={interpolate(frame, [0, 24, 30, 36], [245, 1080, 1015, 1120], {
        ...clamp,
        easing: Easing.bezier(0.3, 0.05, 0.68, 1),
      })}
      rotate={interpolate(frame, [0, 24, 36], [12, -9, 4], clamp)}
      scale={interpolate(frame, [0, 5, 31, 39], [0.45, 1, 1, 0.2], clamp)}
      opacity={interpolate(frame, [0, 4, 34, 39], [0, 1, 1, 0], clamp)}
    />
  );
};

const MergeBurst: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <div style={{position: 'absolute', left: 450, top: 1270, width: 0, height: 0}}>
      <div
        style={{
          position: 'absolute',
          left: -240,
          top: -240,
          width: 480,
          height: 480,
          borderRadius: '50%',
          border: '24px solid rgba(255,249,182,0.9)',
          boxShadow: '0 0 85px #ffffff, inset 0 0 50px #99ffe0',
          scale: interpolate(frame, [0, 15], [0.15, 2.8], {
            ...clamp,
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          }),
          opacity: interpolate(frame, [0, 4, 15], [0, 1, 0], clamp),
        }}
      />
      {particles.map((particle, index) => {
        const distance = interpolate(frame, [particle.delay, 24], [20, 420], clamp);
        return (
          <div
            key={index}
            style={{
              position: 'absolute',
              left: Math.cos(particle.angle) * distance - 13,
              top: Math.sin(particle.angle) * distance - 13,
              width: particle.hue === 2 ? 18 : 28,
              height: particle.hue === 2 ? 42 : 28,
              borderRadius: particle.hue === 2 ? '100% 0 100% 0' : '50%',
              background:
                particle.hue === 0 ? '#fff59d' : particle.hue === 1 ? '#a6ffde' : '#65cb7a',
              rotate: `${(particle.angle * 180) / Math.PI + frame * 5}deg`,
              opacity: interpolate(frame, [0, 5, 24], [0, 1, 0], clamp),
              scale: interpolate(frame, [0, 24], [1.5, 0.35], clamp),
            }}
          />
        );
      })}
    </div>
  );
};

const NewCattiva: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <Pal
      src={palAssets.cattiva}
      width={380}
      left={260}
      top={1070 + Math.sin(frame * 0.18) * 8}
      rotate={Math.sin(frame * 0.13) * 3}
      opacity={interpolate(frame, [0, 5, 24, 33], [0, 1, 1, 0], clamp)}
      scale={interpolate(frame, [0, 8, 18, 34], [0.2, 1.12, 1, 1.7], {
        ...clamp,
        easing: Easing.bezier(0.16, 1, 0.3, 1),
      })}
      glow="drop-shadow(0 0 44px rgba(255,255,196,0.95)) drop-shadow(0 28px 24px rgba(27,55,48,0.34))"
    />
  );
};

const EvolutionRush: React.FC = () => {
  const frame = useCurrentFrame();
  const stages = [
    {src: palAssets.cattiva, from: 0, to: 12, width: 410},
    {src: palAssets.pengullet, from: 10, to: 24, width: 430},
    {src: palAssets.chillette, from: 22, to: 38, width: 500},
    {src: palAssets.dinossom, from: 36, to: 54, width: 590},
  ];

  return (
    <AbsoluteFill>
      <div
        style={{
          position: 'absolute',
          left: 140,
          top: 410,
          width: 800,
          height: 800,
          borderRadius: '50%',
          border: '6px solid rgba(171,248,255,0.55)',
          boxShadow:
            '0 0 80px rgba(134,231,255,0.72), inset 0 0 100px rgba(131,123,255,0.22)',
          rotate: `${frame * 2.4}deg`,
          scale: interpolate(frame, [0, 50], [0.3, 1.35], clamp),
          opacity: interpolate(frame, [0, 8, 48, 58], [0, 0.8, 0.8, 0], clamp),
        }}
      />
      {[0, 1, 2].map((ring) => (
        <div
          key={ring}
          style={{
            position: 'absolute',
            left: 540 - (300 + ring * 105),
            top: 810 - (300 + ring * 105),
            width: (300 + ring * 105) * 2,
            height: (300 + ring * 105) * 2,
            borderRadius: '50%',
            border: `${9 - ring * 2}px solid rgba(200,245,255,${0.4 - ring * 0.08})`,
            rotate: `${frame * (ring % 2 ? -3.8 : 3.2)}deg`,
            scale: interpolate(frame, [0, 55], [0.25, 1.15], clamp),
            opacity: interpolate(frame, [0, 7, 50, 58], [0, 1, 0.7, 0], clamp),
          }}
        />
      ))}
      {stages.map((stage, index) => {
        const local = frame - stage.from;
        return (
          <Img
            key={stage.src}
            src={stage.src}
            style={{
              position: 'absolute',
              left: 540 - stage.width / 2,
              top: 810 - stage.width / 2,
              width: stage.width,
              height: stage.width,
              objectFit: 'contain',
              opacity: interpolate(
                local,
                [0, 3, stage.to - stage.from - 4, stage.to - stage.from],
                [0, 1, 1, 0],
                clamp,
              ),
              scale: interpolate(local, [0, 5, stage.to - stage.from], [0.3, 1, 1.28], {
                ...clamp,
                easing: Easing.bezier(0.16, 1, 0.3, 1),
              }),
              rotate: `${interpolate(local, [0, stage.to - stage.from], [index % 2 ? -10 : 10, 0], clamp)}deg`,
              filter:
                'drop-shadow(0 0 46px rgba(255,255,255,0.9)) drop-shadow(0 30px 30px rgba(0,20,45,0.42))',
            }}
          />
        );
      })}
      {Array.from({length: 4}, (_, index) => (
        <div
          key={index}
          style={{
            position: 'absolute',
            left: 500,
            top: 770,
            width: 80,
            height: 80,
            borderRadius: 18,
            border: '7px solid rgba(255,255,255,0.82)',
            rotate: `${45 + frame * (index % 2 ? -4 : 4)}deg`,
            translate: `${Math.cos(frame * 0.08 + index * 1.57) * (220 + frame * 3)}px ${Math.sin(
              frame * 0.08 + index * 1.57,
            ) * (220 + frame * 3)}px`,
            opacity: interpolate(frame, [0, 7, 48, 57], [0, 0.8, 0.8, 0], clamp),
          }}
        />
      ))}
    </AbsoluteFill>
  );
};

const JetragonFinale: React.FC = () => {
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill>
      <div
        style={{
          position: 'absolute',
          left: 90,
          top: 260,
          width: 900,
          height: 900,
          borderRadius: '50%',
          background:
            'conic-gradient(from 0deg, transparent, rgba(61,233,255,0.62), transparent, rgba(255,78,184,0.58), transparent)',
          rotate: `${frame * 2.6}deg`,
          scale: interpolate(frame, [0, 15, 38], [0.3, 1.04, 1.18], {
            ...clamp,
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          }),
          opacity: interpolate(frame, [0, 5, 36], [0, 0.9, 0.42], clamp),
          filter: 'blur(16px)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: 170,
          top: 340,
          width: 740,
          height: 740,
          borderRadius: '50%',
          border: '16px solid rgba(193,247,255,0.8)',
          boxShadow:
            '0 0 90px rgba(92,224,255,0.9), inset 0 0 80px rgba(255,80,206,0.4)',
          scale: interpolate(frame, [0, 8, 36], [0.1, 1.1, 1.26], clamp),
          opacity: interpolate(frame, [0, 4, 31, 38], [0, 1, 0.72, 0], clamp),
        }}
      />
      <Img
        src={palAssets.jetragon}
        style={{
          position: 'absolute',
          left: 80,
          top: 350 + Math.sin(frame * 0.12) * 18,
          width: 920,
          height: 920,
          objectFit: 'contain',
          scale: interpolate(frame, [0, 9, 38], [0.16, 1.06, 1.12], {
            ...clamp,
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          }),
          rotate: `${interpolate(frame, [0, 11, 38], [-12, 1.5, 0], clamp)}deg`,
          opacity: interpolate(frame, [0, 4], [0, 1], clamp),
          filter:
            'drop-shadow(0 0 60px rgba(255,255,255,0.86)) drop-shadow(0 0 96px rgba(78,224,255,0.75)) drop-shadow(0 44px 34px rgba(0,0,0,0.52))',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: -100,
          right: -100,
          bottom: -260,
          height: 780,
          borderRadius: '50% 50% 0 0',
          background:
            'radial-gradient(ellipse at 50% 0%, rgba(156,245,255,0.9) 0%, rgba(52,98,166,0.72) 26%, rgba(11,16,48,0.98) 68%)',
          translate: `0 ${interpolate(frame, [0, 15], [210, 0], clamp)}px`,
          opacity: interpolate(frame, [0, 10], [0, 1], clamp),
        }}
      />
      {particles.map((particle, index) => {
        const orbit = 360 + (index % 5) * 50;
        return (
          <div
            key={index}
            style={{
              position: 'absolute',
              left: 540 + Math.cos(particle.angle + frame * 0.025) * orbit,
              top: 790 + Math.sin(particle.angle + frame * 0.025) * orbit,
              width: 12 + (index % 3) * 8,
              height: 12 + (index % 3) * 8,
              borderRadius: index % 2 ? '50%' : '4px',
              background: index % 2 ? '#8cecff' : '#ff7bd5',
              boxShadow: '0 0 28px currentColor',
              opacity: interpolate(frame, [0, 9, 38], [0, 0.95, 0.55], clamp),
              scale: interpolate(frame, [0, 15], [0, 1], clamp),
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

const PalCraftPromo: React.FC = () => {
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill style={{backgroundColor: '#111630'}}>
      <MeadowBackground />
      <AimGuide />
      <SphereDrop />
      <Sequence from={20} durationInFrames={16} name="Sphere release">
        <ReleaseBurst />
      </Sequence>
      <Sequence durationInFrames={62} name="Waiting Lamball">
        <WaitingLamball />
      </Sequence>
      <Sequence from={20} durationInFrames={40} name="Falling Lamball">
        <FallingLamball />
      </Sequence>
      <Sequence from={55} durationInFrames={26} name="Merge burst">
        <MergeBurst />
      </Sequence>
      <Sequence from={58} durationInFrames={35} name="Merged Cattiva">
        <NewCattiva />
      </Sequence>
      <Sequence from={78} durationInFrames={59} name="Evolution rush">
        <EvolutionRush />
      </Sequence>
      <Sequence from={112} durationInFrames={38} name="Jetragon finale">
        <JetragonFinale />
      </Sequence>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          background:
            'radial-gradient(ellipse at center, transparent 44%, rgba(3,20,28,0.2) 100%)',
          boxShadow: 'inset 0 0 120px rgba(4,22,32,0.18)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: '#ffffff',
          opacity: interpolate(frame, [54, 57, 61, 111, 114, 118], [0, 0.72, 0, 0, 0.8, 0], clamp),
          mixBlendMode: 'screen',
          pointerEvents: 'none',
        }}
      />
      <Audio
        src={staticFile('audio/music.mp3')}
        loop
        volume={(audioFrame) =>
          interpolate(audioFrame, [0, 10, 125, 149], [0, 0.2, 0.2, 0], clamp)
        }
      />
      <Sequence from={3} durationInFrames={45} name="Throw sound">
        <Audio src={staticFile('audio/throw.mp3')} volume={0.58} />
      </Sequence>
      <Sequence from={52} durationInFrames={60} name="Merge sound">
        <Audio src={staticFile('audio/merge.mp3')} volume={0.78} />
      </Sequence>
      <Sequence from={111} durationInFrames={39} name="Finale sound">
        <Audio src={staticFile('audio/complete.mp3')} volume={0.72} />
      </Sequence>
    </AbsoluteFill>
  );
};

export const MyComposition: React.FC = () => {
  return (
    <Composition
      id="PalCraftPromo"
      component={PalCraftPromo}
      durationInFrames={150}
      fps={30}
      width={1080}
      height={1920}
    />
  );
};
