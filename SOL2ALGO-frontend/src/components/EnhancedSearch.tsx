import React, { useState, useCallback, useMemo } from 'react';
import { Search, Code2, Zap, BookOpen, Settings, ChevronDown, Loader2 } from 'lucide-react';
import { getApiUrl, API_CONFIG } from '../config/api';
import { MarkdownRenderer } from './MarkdownRenderer';

interface SearchResult {
  score: number;
  metadata: Record<string, any>;
  payload: Record<string, any>;
}

interface CodeExample {
  title: string;
  description?: string;
  code: string;
  source_file?: string;
  relevance_score: number;
}

interface StructuredResponse {
  query: string;
  summary: string;
  examples: CodeExample[];
  help_text: string;
}

type SearchMode = 'semantic' | 'rag' | 'code_gen' | 'debug';

interface SearchOptions {
  limit: number;
  score_threshold: number;
  include_code: boolean;
  mode: SearchMode;
}

const EnhancedSearch: React.FC = () => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [structuredResponse, setStructuredResponse] = useState<StructuredResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [options, setOptions] = useState<SearchOptions>({
    limit: 5,
    score_threshold: 0.7,
    include_code: true,
    mode: 'rag'
  });

  const searchModes = useMemo(() => [
    { value: 'semantic', label: 'Semantic Search', icon: Search, description: 'Find relevant documentation and examples' },
    { value: 'rag', label: 'Smart Query', icon: Zap, description: 'AI-powered answers with context' },
    { value: 'code_gen', label: 'Code Generation', icon: Code2, description: 'Generate migration code examples' },
    { value: 'debug', label: 'Debug Assistant', icon: Settings, description: 'Help debug migration issues' }
  ] as const, []);

  const handleSearch = useCallback(async () => {
    if (!query.trim()) return;

    setIsLoading(true);
    setResults([]);
    setStructuredResponse(null);

    try {
      if (options.mode === 'semantic') {
        // Semantic search
        const response = await fetch(getApiUrl(API_CONFIG.ENDPOINTS.SEMANTIC_SEARCH), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query,
            limit: options.limit,
            score_threshold: options.score_threshold
          })
        });

        const data = await response.json();
        if (data.success && data.data) {
          setResults(data.data);
        }
      } else if (options.mode === 'code_gen') {
        // Structured code generation
        const response = await fetch(getApiUrl(API_CONFIG.ENDPOINTS.CODE_GENERATION), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query })
        });

        const data = await response.json();
        if (data.success && data.data) {
          setStructuredResponse(data.data);
        }
      } else {
        // RAG query or debug mode
        const endpoint = options.mode === 'debug' 
          ? API_CONFIG.ENDPOINTS.RAG_QUERY 
          : API_CONFIG.ENDPOINTS.RAG_QUERY;
          
        const response = await fetch(getApiUrl(endpoint), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: options.mode === 'debug' 
              ? `Debug and troubleshoot: ${query}` 
              : query,
            limit: options.limit
          })
        });

        const data = await response.json();
        if (data.success && data.data) {
          // Handle string response for RAG queries
          setStructuredResponse({
            query,
            summary: data.data,
            examples: [],
            help_text: ''
          });
        }
      }
    } catch (error) {
      console.error('Search error:', error);
    } finally {
      setIsLoading(false);
    }
  }, [query, options]);

  const handleKeyPress = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSearch();
    }
  }, [handleSearch]);

  const currentMode = useMemo(() => 
    searchModes.find(mode => mode.value === options.mode) || searchModes[0], 
    [options.mode, searchModes]
  );

  return (
    <div className="w-full max-w-4xl mx-auto space-y-6">
      {/* Search Header */}
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold text-gray-900">Enhanced Search & Code Assistant</h2>
        <p className="text-gray-600">Search documentation, generate code, and get AI-powered migration assistance</p>
      </div>

      {/* Search Mode Selector */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        {searchModes.map((mode) => {
          const Icon = mode.icon;
          return (
            <button
              key={mode.value}
              onClick={() => setOptions(prev => ({ ...prev, mode: mode.value }))}
              className={`p-4 rounded-lg border-2 transition-all duration-200 ${
                options.mode === mode.value
                  ? 'border-blue-500 bg-blue-50 text-blue-700'
                  : 'border-gray-200 hover:border-gray-300 text-gray-700 hover:bg-gray-50'
              }`}
            >
              <Icon className="w-6 h-6 mx-auto mb-2" />
              <div className="text-sm font-medium">{mode.label}</div>
              <div className="text-xs text-gray-500 mt-1">{mode.description}</div>
            </button>
          );
        })}
      </div>

      {/* Search Input */}
      <div className="relative">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder={`Ask about ${currentMode.label.toLowerCase()}...`}
              className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
              disabled={isLoading}
            />
          </div>
          
          <button
            onClick={handleSearch}
            disabled={isLoading || !query.trim()}
            className="px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white rounded-lg transition-colors duration-200 flex items-center gap-2"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <currentMode.icon className="w-4 h-4" />
            )}
            Search
          </button>
          
          <button
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="px-4 py-3 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors duration-200"
            title="Advanced Options"
          >
            <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${showAdvanced ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {/* Advanced Options */}
        {showAdvanced && (
          <div className="absolute top-full left-0 right-0 mt-2 p-4 bg-white border border-gray-200 rounded-lg shadow-lg z-10">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Results Limit</label>
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={options.limit}
                  onChange={(e) => setOptions(prev => ({ ...prev, limit: parseInt(e.target.value) || 5 }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Score Threshold</label>
                <input
                  type="number"
                  min="0"
                  max="1"
                  step="0.1"
                  value={options.score_threshold}
                  onChange={(e) => setOptions(prev => ({ ...prev, score_threshold: parseFloat(e.target.value) || 0.7 }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              
              <div className="flex items-end">
                <label className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    checked={options.include_code}
                    onChange={(e) => setOptions(prev => ({ ...prev, include_code: e.target.checked }))}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-sm text-gray-700">Include Code Examples</span>
                </label>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Results */}
      {(results.length > 0 || structuredResponse) && (
        <div className="space-y-6">
          {/* Structured Response (for RAG and Code Generation) */}
          {structuredResponse && (
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-lg font-semibold text-gray-900">
                  <currentMode.icon className="w-5 h-5" />
                  {currentMode.label} Results
                </div>
                
                {structuredResponse.summary && (
                  <div className="prose prose-sm max-w-none">
                    <MarkdownRenderer content={structuredResponse.summary} />
                  </div>
                )}

                {structuredResponse.examples && structuredResponse.examples.length > 0 && (
                  <div className="space-y-4">
                    <h3 className="text-lg font-medium text-gray-900 flex items-center gap-2">
                      <Code2 className="w-5 h-5" />
                      Code Examples
                    </h3>
                    {structuredResponse.examples.map((example, index) => (
                      <div key={index} className="border border-gray-200 rounded-lg overflow-hidden">
                        <div className="bg-gray-50 px-4 py-2 border-b border-gray-200">
                          <div className="flex items-center justify-between">
                            <h4 className="font-medium text-gray-900">{example.title}</h4>
                            <span className="text-xs text-gray-500">
                              Relevance: {Math.round(example.relevance_score * 100)}%
                            </span>
                          </div>
                          {example.description && (
                            <p className="text-sm text-gray-600 mt-1">{example.description}</p>
                          )}
                        </div>
                        <div className="p-4">
                          <pre className="text-sm overflow-x-auto">
                            <code className="language-solidity">{example.code}</code>
                          </pre>
                        </div>
                        {example.source_file && (
                          <div className="bg-gray-50 px-4 py-2 text-xs text-gray-500">
                            Source: {example.source_file}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {structuredResponse.help_text && (
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <div className="flex items-start gap-2">
                      <BookOpen className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                      <div className="prose prose-sm max-w-none text-blue-800">
                        <MarkdownRenderer content={structuredResponse.help_text} />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Search Results (for Semantic Search) */}
          {results.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-lg font-semibold text-gray-900">
                <Search className="w-5 h-5" />
                Search Results ({results.length})
              </div>
              
              {results.map((result, index) => (
                <div key={index} className="bg-white border border-gray-200 rounded-lg p-4">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <h3 className="font-medium text-gray-900">
                        {result.payload?.title || `Result ${index + 1}`}
                      </h3>
                      {result.metadata?.source && (
                        <p className="text-sm text-gray-500">Source: {result.metadata.source}</p>
                      )}
                    </div>
                    <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded-full">
                      {Math.round(result.score * 100)}% match
                    </span>
                  </div>
                  
                  {result.payload?.content && (
                    <div className="prose prose-sm max-w-none text-gray-700">
                      <MarkdownRenderer content={result.payload.content.substring(0, 500) + '...'} />
                    </div>
                  )}
                  
                  {result.payload?.code && options.include_code && (
                    <div className="mt-3 border border-gray-200 rounded-md overflow-hidden">
                      <div className="bg-gray-50 px-3 py-2 text-xs text-gray-600">Code Example</div>
                      <pre className="p-3 text-sm overflow-x-auto">
                        <code>{result.payload.code}</code>
                      </pre>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Empty State */}
      {!isLoading && !results.length && !structuredResponse && query && (
        <div className="text-center py-12">
          <Search className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No Results Found</h3>
          <p className="text-gray-500">Try adjusting your search terms or changing the search mode.</p>
        </div>
      )}
    </div>
  );
};

export default EnhancedSearch;