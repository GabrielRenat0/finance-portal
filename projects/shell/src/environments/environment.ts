// Produção. No ng serve, o angular.json troca este arquivo pelo environment.development.ts.
export const environment = {
  /** Diz ao Native Federation onde está cada micro front-end. */
  federationManifest: 'federation.manifest.prod.json',
};
