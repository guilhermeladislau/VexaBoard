import type { MetadataRoute } from 'next';
import { DEFAULT_BRAND } from '@/lib/brand/brand-config';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: DEFAULT_BRAND.productName,
    short_name: DEFAULT_BRAND.shortName,
    description:
      'VexaBoard — Portal open-source para criar e gerenciar salas de aula interativas com apoio de IA.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0f172a',
    theme_color: DEFAULT_BRAND.themeColor,
    icons: [
      {
        src: '/vexaboard-mark.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
      {
        src: '/vexaboard-mark.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };
}
