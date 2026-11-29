/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Native / fs-dependent packages must stay external to the server bundle.
  experimental: {
    serverComponentsExternalPackages: [
      "better-sqlite3",
      "pdf-parse",
      "pdfkit",
      "mammoth",
    ],
  },
};

export default nextConfig;
