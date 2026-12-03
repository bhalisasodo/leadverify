/** @type {import('next').NextConfig} */
const isStaticExport = process.env.STATIC_EXPORT === 'true';

const nextConfig = {
  ...(isStaticExport
    ? {
        output: 'export',
        basePath: '/leadverify',
      }
    : {}),
  images: {
    unoptimized: isStaticExport,
  },
};

export default nextConfig;
