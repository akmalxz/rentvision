const fromEnv = import.meta.env.VITE_API_URL;
const API_URL = (fromEnv || `${window.location.protocol}//${window.location.hostname}:8000`)
  .replace(/\/+$/, '');

export default { API_URL };