import axios from 'axios';

// Create axios instance with default config
const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8000',
  withCredentials: true,
  timeout: 30000, // Default timeout: 30 seconds
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
});

// Track in-flight requests to prevent duplicates
const inFlightRequests = new Map();

// Request interceptor for adding common headers and endpoint-specific timeouts
api.interceptors.request.use(
  (config) => {
    // Get token from localStorage
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // ========== NEW: ENDPOINT-SPECIFIC TIMEOUT HANDLING ==========
    // Set different timeouts based on the endpoint
    if (config.url?.includes('/esg/generate-detailed-report') ||
      config.url?.includes('/esg/process')) {
      config.timeout = 180000; // 3 minutes for ESG report generation
      console.log(`[API] Setting extended timeout (3 min) for ESG endpoint: ${config.url}`);
    } else if (config.url?.includes('/files/upload')) {
      config.timeout = 120000; // 2 minutes for file uploads
      console.log(`[API] Setting extended timeout (2 min) for file upload: ${config.url}`);
    } else if (config.url?.includes('/esg/update')) {
      config.timeout = 60000; // 1 minute for ESG updates
    }
    // ========== END NEW TIMEOUT HANDLING ==========

    // Check if this is a duplicate request (keeping your existing logic)
    const requestKey = `${config.method}-${config.url}-${JSON.stringify(config.params)}`;
    if (inFlightRequests.has(requestKey)) {
      // Cancel this request if it's a duplicate
      return Promise.reject(new Error('Duplicate request cancelled'));
    }

    // Add to in-flight requests
    inFlightRequests.set(requestKey, true);

    return config;
  },
  (error) => {
    console.error('Request error:', error);
    return Promise.reject(error);
  }
);

// Response interceptor for handling common errors
api.interceptors.response.use(
  (response) => {
    // Remove from in-flight requests
    const requestKey = `${response.config.method}-${response.config.url}-${JSON.stringify(response.config.params)}`;
    inFlightRequests.delete(requestKey);
    return response;
  },
  async (error) => {
    // Remove from in-flight requests
    if (error.config) {
      const requestKey = `${error.config.method}-${error.config.url}-${JSON.stringify(error.config.params)}`;
      inFlightRequests.delete(requestKey);
    }

    const originalRequest = error.config;

    // If the error is due to network issues and we haven't retried yet,
    // and it's not our self-generated 'Duplicate request cancelled' error.
    if (error.message !== 'Duplicate request cancelled' && originalRequest && !error.response && !originalRequest._retry) {
      originalRequest._retry = true;
      // Wait for 1 second before retrying
      await new Promise(resolve => setTimeout(resolve, 1000));
      // Retry the request
      return api(originalRequest);
    }

    // ========== ENHANCED: TIMEOUT ERROR HANDLING ==========
    if (error.code === 'ECONNABORTED') {
      console.error('Request timeout for:', error.config?.url);

      // Different error messages based on the endpoint
      if (error.config?.url?.includes('/esg/')) {
        return Promise.reject(new Error('ESG report generation is taking longer than expected. This may indicate a complex document or high server load. Please try again or contact support if this persists.'));
      } else if (error.config?.url?.includes('/files/upload')) {
        return Promise.reject(new Error('File upload timeout. Please try uploading a smaller file or check your connection.'));
      } else {
        return Promise.reject(new Error('Request timeout. Please try again.'));
      }
    }

    // Handle 504 Gateway Timeout specifically
    if (error.response?.status === 504) {
      if (error.config?.url?.includes('/esg/')) {
        return Promise.reject(new Error('ESG report generation timeout. The server is taking longer than expected to process your document. Please try again.'));
      } else {
        return Promise.reject(new Error('Server timeout. The operation is taking longer than expected. Please try again.'));
      }
    }
    // ========== END ENHANCED TIMEOUT HANDLING ==========

    if (!error.response) {
      // Network error
      console.error('Network error:', error);
      // Check if backend is running
      if (error.message.includes('ECONNREFUSED')) {
        return Promise.reject(new Error('Cannot connect to the server. Please make sure the backend is running.'));
      }
      return Promise.reject(new Error('Network error. Please check your connection.'));
    }

    // Handle 401 Unauthorized
    if (error.response.status === 401) {
      // Clear token
      localStorage.removeItem('token');
      
      // Only redirect to login if it's not already a login request
      if (!error.config?.url?.includes('/auth/login')) {
        window.location.href = '/login';
        return Promise.reject(new Error('Session expired. Please log in again.'));
      }
      
      // For login requests, just reject with the error message
      return Promise.reject(new Error('Invalid credentials'));
    }

    // Handle 404 Not Found
    if (error.response.status === 404) {
      console.error('API endpoint not found:', error.config.url);
      return Promise.reject(new Error('The requested resource was not found. Please check the API endpoint.'));
    }

    // ========== ENHANCED: ADDITIONAL ERROR HANDLING ==========
    // Handle 413 Payload Too Large (for file uploads)
    if (error.response.status === 413) {
      return Promise.reject(new Error('File is too large. Please try uploading a smaller file.'));
    }

    // Handle 429 Too Many Requests
    if (error.response.status === 429) {
      return Promise.reject(new Error('Too many requests. Please wait a moment and try again.'));
    }

    // Handle 500 Internal Server Error
    if (error.response.status === 500) {
      if (error.config?.url?.includes('/esg/')) {
        return Promise.reject(new Error('ESG processing error on the server. Please try again or contact support if this persists.'));
      } else {
        return Promise.reject(new Error('Server error occurred. Please try again later.'));
      }
    }

    // Handle 503 Service Unavailable
    if (error.response.status === 503) {
      return Promise.reject(new Error('Service temporarily unavailable. Please try again in a few minutes.'));
    }
    // ========== END ENHANCED ERROR HANDLING ==========

    // Handle other errors
    const errorMessage = error.response.data?.detail || error.message || 'An error occurred';
    console.error('API error:', errorMessage);
    return Promise.reject(new Error(errorMessage));
  }
);

// ========== NEW: UTILITY FUNCTIONS FOR SPECIFIC OPERATIONS ==========
// Export specific API functions with predefined timeouts for critical operations
export const esgApi = {
  // ESG report generation with extra long timeout
  generateReport: (payload: any) => {
    return api.post('/api/v1/esg/generate-detailed-report', payload, {
      timeout: 300000, // 5 minutes for complex reports
    });
  },

  // ESG processing with long timeout
  processDocument: (payload: any) => {
    return api.post('/api/v1/esg/process', payload, {
      timeout: 240000, // 4 minutes for document processing
    });
  },

  // Quick status check with short timeout
  checkReportStatus: (payload: any) => {
    return api.post('/api/v1/esg/generate-detailed-report', payload, {
      timeout: 30000, // 30 seconds for status checks
    });
  }
};

export const fileApi = {
  // File upload with long timeout
  uploadFiles: (formData: FormData, email: string) => {
    return api.post(`/api/v1/files/upload?email=${email}`, formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
      timeout: 180000, // 3 minutes for file uploads
    });
  }
};
// ========== END UTILITY FUNCTIONS ==========

export default api;