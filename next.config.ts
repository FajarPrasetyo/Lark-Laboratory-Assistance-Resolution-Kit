import type { NextConfig } from 'next';

const config: NextConfig = {
    trailingSlash: true,
    basePath: process.env.NEXT_PUBLIC_BASE_PATH ?? '',
    serverExternalPackages: ['nodemailer'],
};
export default config;
