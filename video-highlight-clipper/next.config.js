/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: ["ffmpeg-static", "@ffprobe-installer/ffprobe"],
  },
};

module.exports = nextConfig;
