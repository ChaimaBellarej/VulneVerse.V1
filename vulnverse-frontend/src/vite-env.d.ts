/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the VulnVerse Spring Boot backend (GraphQL at /graphql, CSRF at /csrf). Default: http://localhost:8090 */
  readonly VITE_BACKEND_URL?: string;
}
