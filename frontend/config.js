// Local config — copy from config.example.js if missing.
let lien = "http://campushost:8081/api/v1"
if (1) {
  lien = "http://192.168.43.198:8081/api/v1"
}
export const CONFIG = {
  API_BASE_URL: lien,
  DEFAULT_LANG: 'fr',
  DEFAULT_FILIERE: 'GI L2',
};
