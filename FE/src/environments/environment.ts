export const environment = {
  production: false,
  apiUrl: '/api',
  wsUrl: '/ws',
  // Base de los modelos 3D del mundo. En dev se sirven desde los assets locales
  // (FE/src/assets/models → copiados a la raíz); en prod desde MinIO.
  modelsUrl: 'models',
  useMocks: false,
  mockDelayMs: 0
};
