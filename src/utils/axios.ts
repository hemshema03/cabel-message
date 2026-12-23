import axios from 'axios';

// Same-origin requests retain the browser's existing session cookies.
const apiClient=axios.create({baseURL:''});
export default apiClient;
