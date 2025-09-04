import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Send, Search, Code2, Sparkles, Loader2, Copy } from 'lucide-react';
import { getApiUrl, API_CONFIG } from '../config/api';
import { MarkdownRenderer } from './MarkdownRenderer';

interface Message {
  id: string;
  type: 'user' | 'ai';
  content: string;
  timestamp: Date;
  sources?: Array<{ title: string; url: string; }>;
}

interface ApiResponse {
  success: boolean;
  data?: any;
  error?: any;
}

const SimpleCopilot: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [searchMode, setSearchMode] = useState<'ask' | 'search'>('ask');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = useCallback(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    if (messages.length > 0) {
      const timer = setTimeout(scrollToBottom, 100);
      return () => clearTimeout(timer);
    }
  }, [messages, scrollToBottom]);

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus();
    }
  }, []);

  const sendMessage = useCallback(async (query: string) => {
    if (!query.trim()) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      type: 'user',
      content: query,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue('');
    setIsLoading(true);

    try {
      // Use your actual API endpoints
      const endpoint = searchMode === 'search' 
        ? API_CONFIG.ENDPOINTS.RAG_SEARCH 
        : API_CONFIG.ENDPOINTS.ASK;

      // Make queries more specific to Algorand
      const algorandQuery = searchMode === 'ask' 
        ? `${query} (Focus on Algorand blockchain. Provide Algorand smart contract examples using PyTeal or Algorand SDK.)`
        : query;

      const requestBody = searchMode === 'search' 
        ? { query: algorandQuery, limit: 5, score_threshold: 0.7 }
        : { query: algorandQuery };

      const response = await fetch(getApiUrl(endpoint), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody)
      });

      const data: ApiResponse = await response.json();
      
      let aiContent = '';
      let sources: Array<{ title: string; url: string; }> = [];

      if (data.success && data.data) {
        if (searchMode === 'search' && Array.isArray(data.data)) {
          // Handle search results
          aiContent = `Found ${data.data.length} relevant results:\n\n`;
          data.data.forEach((result: any, index: number) => {
            const score = Math.round((result.score || 0) * 100);
            aiContent += `**${index + 1}. ${result.payload?.title || 'Result'}** (${score}% match)\n`;
            if (result.payload?.content) {
              aiContent += `${result.payload.content.substring(0, 300)}...\n\n`;
            }
            if (result.metadata?.source) {
              sources.push({
                title: result.payload?.title || `Result ${index + 1}`,
                url: result.metadata.source
              });
            }
          });
        } else {
          // Handle ask/chat response
          if (typeof data.data === 'string') {
            aiContent = data.data;
          } else if (data.data.summary) {
            aiContent = data.data.summary;
            // Extract sources from examples if available
            if (data.data.examples && Array.isArray(data.data.examples)) {
              sources = data.data.examples.map((example: any) => ({
                title: example.title || 'Code Example',
                url: example.source_file || '#'
              }));
            }
          }
        }
      } else {
        aiContent = 'Sorry, I encountered an error processing your request. Please try again.';
      }

      const aiMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: 'ai',
        content: aiContent,
        timestamp: new Date(),
        sources: sources.length > 0 ? sources : undefined,
      };

      setMessages(prev => [...prev, aiMessage]);
    } catch (error) {
      console.error('Error sending message:', error);
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: 'ai',
        content: 'Sorry, I couldn\'t connect to the server. Please check your connection and try again.',
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  }, [searchMode]);

  const handleSend = useCallback(() => {
    sendMessage(inputValue);
  }, [inputValue, sendMessage]);

  const handleKeyPress = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }, [handleSend]);

  const handleCopy = useCallback((text: string) => {
    navigator.clipboard.writeText(text);
  }, []);

  const quickQuestions = [
    "How do I migrate an ERC20 token to Algorand ASA?",
    "What are the key differences between Solidity and Algorand PyTeal?",
    "Show me examples of migrating a simple storage contract to Algorand",
    "How do I create an Algorand smart contract using PyTeal?",
    "What are the best practices for Solidity to Algorand migration?"
  ];

  return (
    <div className="w-full max-w-4xl mx-auto h-[80vh] flex flex-col bg-white border border-gray-200 rounded-xl overflow-hidden">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white p-6">
        <div className="flex items-center gap-3 mb-4">
          <Sparkles className="w-8 h-8" />
          <div>
            <h1 className="text-2xl font-bold">SOL2ALGO AI Assistant</h1>
            <p className="text-blue-100">Ask questions about Solidity to Algorand migration</p>
          </div>
        </div>
        
        {/* Mode Toggle */}
        <div className="flex gap-2">
          <button
            onClick={() => setSearchMode('ask')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
              searchMode === 'ask' 
                ? 'bg-white text-blue-600' 
                : 'bg-blue-500 hover:bg-blue-400 text-white'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            Ask AI
          </button>
          <button
            onClick={() => setSearchMode('search')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
              searchMode === 'search' 
                ? 'bg-white text-blue-600' 
                : 'bg-blue-500 hover:bg-blue-400 text-white'
            }`}
          >
            <Search className="w-4 h-4" />
            Search Knowledge
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 ? (
          <div className="text-center py-8">
            <div className="text-6xl mb-4">🤖</div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              {searchMode === 'ask' ? 'Ask me anything!' : 'Search the knowledge base'}
            </h3>
            <p className="text-gray-500 mb-6">
              {searchMode === 'ask' 
                ? 'I can help you with Solidity to Algorand migration questions'
                : 'Search through migration guides, code examples, and documentation'
              }
            </p>
            
            {/* Quick Questions */}
            <div className="space-y-2 max-w-md mx-auto">
              <p className="text-sm text-gray-600 font-medium">Try asking:</p>
              {quickQuestions.slice(0, 3).map((question, index) => (
                <button
                  key={index}
                  onClick={() => {
                    setInputValue(question);
                    setTimeout(() => handleSend(), 100);
                  }}
                  className="w-full p-2 text-sm text-left bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors border border-gray-200"
                >
                  {question}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((message) => (
            <div
              key={message.id}
              className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[80%] rounded-lg px-4 py-3 ${
                  message.type === 'user'
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-900'
                }`}
              >
                {message.type === 'user' ? (
                  <p className="text-sm">{message.content}</p>
                ) : (
                  <>
                    <div className="prose prose-sm max-w-none">
                      <MarkdownRenderer content={message.content} />
                    </div>
                    
                    {/* Sources */}
                    {message.sources && message.sources.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-gray-200">
                        <p className="text-xs font-medium text-gray-600 mb-2">Sources:</p>
                        <div className="space-y-1">
                          {message.sources.map((source, index) => (
                            <a
                              key={index}
                              href={source.url}
                              className="flex items-center gap-2 text-xs text-blue-600 hover:text-blue-800 p-1 -m-1 rounded"
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <span>{source.title}</span>
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                    
                    {/* Copy button */}
                    <button
                      onClick={() => handleCopy(message.content)}
                      className="mt-2 flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700 p-1 -m-1 rounded"
                    >
                      <Copy className="w-3 h-3" />
                      Copy
                    </button>
                  </>
                )}
              </div>
            </div>
          ))
        )}

        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-gray-100 rounded-lg px-4 py-3 max-w-[80%]">
              <div className="flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-gray-500" />
                <span className="text-sm text-gray-600">
                  {searchMode === 'ask' ? 'AI is thalgoing...' : 'Searching knowledge base...'}
                </span>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="border-t border-gray-200 p-4">
        <div className="flex gap-3">
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder={
              searchMode === 'ask' 
                ? "Ask about Solidity to Algorand migration..." 
                : "Search migration guides and examples..."
            }
            className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            disabled={isLoading}
          />
          <button
            onClick={handleSend}
            disabled={isLoading || !inputValue.trim()}
            className="px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white rounded-lg transition-colors flex items-center gap-2"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            {searchMode === 'ask' ? 'Ask' : 'Search'}
          </button>
        </div>
        
        <p className="text-xs text-gray-500 mt-2 text-center">
          {searchMode === 'ask' 
            ? 'AI-powered assistance for smart contract migration questions'
            : 'Search through migration guides, code examples, and documentation'
          }
        </p>
      </div>
    </div>
  );
};

export default SimpleCopilot;