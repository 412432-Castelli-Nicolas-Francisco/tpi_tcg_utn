export const environment = {
  production: true,
  apiUrl: '/api',
  wsUrl: '/ws',
  // Modelos 3D servidos desde MinIO vía gateway nginx (/minio/<bucket>).
  modelsUrl: '/minio/codemon-models',
  useMocks: false,
  mockDelayMs: 0
};
