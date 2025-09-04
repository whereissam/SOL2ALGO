// API Configuration
export const API_CONFIG = {
  BASE_URL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000',
  ENDPOINTS: {
    ASK: '/ask',
    HEALTH: '/health',
    RAG_SEARCH: '/rag/search',
    RAG_QUERY: '/rag/query',
    SEMANTIC_SEARCH: '/rag/search',
    CODE_GENERATION: '/ask/structured',
    TRAINING_PAIRS: '/training/contract-pairs',
    EMBED_CONTRACTS: '/training/embed-contracts',
  }
};

export const getApiUrl = (endpoint: string): string => {
  return `${API_CONFIG.BASE_URL}${endpoint}`;
};