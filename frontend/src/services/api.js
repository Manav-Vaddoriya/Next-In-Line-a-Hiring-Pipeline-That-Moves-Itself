import axios from 'axios';

// Singleton HTTP Client bounded specifically to the locally operating backend Node server
const http = axios.create({
  baseURL: 'http://localhost:3000', 
  timeout: 5000, 
  headers: {
    'Content-Type': 'application/json'
  }
});

/**
 * Enterprise Data Fetching Services Layer
 */
export const JobAPI = {
  getPipeline: async (jobId) => {
    const res = await http.get(`/jobs/${jobId}/pipeline`);
    return res.data;
  }
};

export const ApplicationAPI = {
  getStatus: async (applicationId) => {
    const res = await http.get(`/applications/${applicationId}/status`);
    return res.data;
  },
  getHistory: async (applicationId) => {
    const res = await http.get(`/applications/${applicationId}/history`);
    return res.data;
  }
};
