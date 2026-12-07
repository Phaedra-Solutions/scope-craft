import { ImageResponse } from 'next/og';

export const alt = 'ScopeCraft – Software Cost & Team Estimator';
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#082A1C',
          color: '#FFFFFF',
          padding: '64px 72px',
          fontFamily: 'sans-serif',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '16px',
            }}
          >
            <div
              style={{
                width: '52px',
                height: '52px',
                borderRadius: '14px',
                backgroundColor: '#CDFF8C',
                color: '#082A1C',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '28px',
                fontWeight: 800,
              }}
            >
              S
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: '28px', fontWeight: 700, letterSpacing: '-0.03em' }}>
                ScopeCraft
              </span>
              <span style={{ fontSize: '16px', color: '#94A3B8' }}>
                by Phaedra Solutions
              </span>
            </div>
          </div>

          <div
            style={{
              padding: '10px 20px',
              borderRadius: '12px',
              backgroundColor: '#0F3827',
              border: '1px solid #1E4F3A',
              color: '#CDFF8C',
              fontSize: '18px',
              fontWeight: 700,
            }}
          >
            Interactive SOW &amp; Budget Studio
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '960px' }}>
          <div
            style={{
              fontSize: '62px',
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: '-0.04em',
              color: '#FFFFFF',
            }}
          >
            Software Cost, Squad Velocity &amp; Architecture Estimator
          </div>
          <div
            style={{
              fontSize: '26px',
              lineHeight: 1.4,
              color: '#94A3B8',
            }}
          >
            Model development hours, right-size engineering teams, compare 5 regional rate benchmarks, and export executive SOW roadmaps.
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            gap: '20px',
            paddingTop: '28px',
            borderTop: '1px solid #1A4733',
          }}
        >
          {[
            { label: 'FEATURE CATALOG', value: '19 Core Modules' },
            { label: 'RATE INDEXES', value: '5 Global Regions' },
            { label: 'DELIVERY PLANNING', value: 'Gantt & SOW Export' },
          ].map((stat) => (
            <div
              key={stat.label}
              style={{
                display: 'flex',
                flexDirection: 'column',
                flex: 1,
                padding: '18px 22px',
                borderRadius: '14px',
                backgroundColor: '#0F3827',
                border: '1px solid #1E4F3A',
              }}
            >
              <span style={{ fontSize: '13px', fontWeight: 700, color: '#94A3B8', letterSpacing: '0.08em' }}>
                {stat.label}
              </span>
              <span style={{ fontSize: '24px', fontWeight: 700, color: '#CDFF8C', marginTop: '6px' }}>
                {stat.value}
              </span>
            </div>
          ))}
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
