import axios from 'axios';
import * as SecureStore from 'expo-secure-store';

import Constants from 'expo-constants';

// Automatically detect the development server's IP address
let baseHost = '127.0.0.1'; // fallback
if (Constants.expoConfig?.hostUri) {
  baseHost = Constants.expoConfig.hostUri.split(':')[0];
}

export const API_BASE_URL = `http://${baseHost}:8000`;
// export const API_BASE_URL = 'https://unshaken-vending-scone.ngrok-free.dev';



const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 120000,
  headers: {
    'Content-Type': 'application/json',
    'ngrok-skip-browser-warning': 'true',
  },
});

// Auto-attach JWT token on every request
api.interceptors.request.use(async (config) => {
  const token = await SecureStore.getItemAsync('symptrack_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Auth
export const authApi = {
  login: (email: string, password: string) =>
    api.post('/auth/login', { email, password }),
  register: (data: { name: string; email: string; password: string; role: 'patient' | 'doctor' }) =>
    api.post('/auth/register', data),
  me: () => api.get('/auth/me'),
};

// Symptoms (Patient)
export const symptomsApi = {
  submit: (description: string) =>
    api.post('/symptoms', { description }),
  getHistory: () =>
    api.get('/symptoms/history'),
};

// Prescriptions (Patient)
export const prescriptionsApi = {
  getMyPrescriptions: () =>
    api.get('/prescriptions'),
  getPdfUrl: (id: number) =>
    `${API_BASE_URL}/prescriptions/${id}/pdf`,
};

// Alerts
export const alertsApi = {
  getMyAlerts: () =>
    api.get('/alerts'),
  markRead: (alertId: number) =>
    api.put(`/alerts/${alertId}/read`),
};

// Doctor
export const doctorApi = {
  getPatients: () =>
    api.get('/doctor/patients'),
  getPatientDossier: (patientId: number) =>
    api.get(`/doctor/patients/${patientId}`),
  addPrescription: (patientId: number, data: { medication: string; dosage: string; instructions: string }) =>
    api.post(`/doctor/patients/${patientId}/prescriptions`, data),
  getCriticalAlerts: () =>
    api.get('/doctor/alerts'),
  getProfile: () =>
    api.get('/doctor/profile'),
  uploadStamp: async (imageUri: string) => {
    const formData = new FormData();
    const filename = imageUri.split('/').pop() || 'stamp.jpg';
    const match = /\.(\w+)$/.exec(filename);
    const type = match ? `image/${match[1]}` : 'image/jpeg';
    
    // @ts-ignore - React Native FormData accepts an object with uri, name, type
    formData.append('file', { uri: imageUri, name: filename, type });
    
    return api.post('/doctor/stamp', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};

export default api;
