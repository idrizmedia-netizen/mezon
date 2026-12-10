import { ImageResponse } from 'next/og';

export const runtime = 'edge';

const ALLOWED = [180, 192, 512];

export async function GET(req, { params }) {
  const size = ALLOWED.includes(Number(params.size)) ? Number(params.size) : 192;
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
        }}
      >
        <svg width={size * 0.62} height={size * 0.62} viewBox="0 0 64 64" fill="none">
          <path d="M15 46V21l17 17 17-17v25" stroke="#ffffff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="32" cy="14" r="4" fill="#fbbf24" />
        </svg>
      </div>
    ),
    { width: size, height: size }
  );
}
